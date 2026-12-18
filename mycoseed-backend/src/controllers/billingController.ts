import { Response } from 'express'
import { supabase } from '../services/supabase'
import { AuthRequest } from '../middleware/auth'
import {
  BillingError,
  getOrCreateCurrentBill,
  getOwnedBill,
  listBills,
  addBillItem,
  removeBillItem,
  cancelBill,
  type CartItemType,
} from '../services/billing/bills'
import { checkoutBill } from '../services/billing/checkout'
import { checkBillItems } from '../services/billing/validity'
import { holdBill } from '../services/billing/reservations'
import { requestRefund } from '../services/billing/refunds'
import { advanceFulfillment, type FulfillmentStatus } from '../services/billing/fulfillment'
import { createPaymentLink } from '../services/billing/semiLink'
import { verifyPaymentSplit } from '../services/billing/verifyPaymentSplit'
import { checkRateLimit, VERIFY_RATE_LIMIT, VERIFY_RATE_WINDOW_MS } from '../services/billing/rateLimit'
import { beginIdempotent, completeIdempotent, abortIdempotent } from '../services/billing/idempotency'

// ===============================================================
// 账单 / 支付单 API（PRD §15、§4 安全基线）
//
// 归属校验：账单仅买家本人；支付单买家或收款方本人。
// checkout / refund / retry 支持 Idempotency-Key（§4）。
// verify 限流（§4）。
// ===============================================================

function errorStatus(code: string): number {
  if (code === 'forbidden') return 403
  if (code.endsWith('not_found')) return 404
  return 400
}

function handleError(res: Response, error: unknown): void {
  if (error instanceof BillingError) {
    res.status(errorStatus(error.code)).json({ error: error.message, code: error.code })
    return
  }
  console.error('[billing] error:', error)
  res.status(500).json({ error: (error as Error)?.message || '服务器内部错误' })
}

function unauthorized(res: Response): void {
  res.status(401).json({ error: '未授权' })
}

interface HandlerResult {
  status: number
  body: unknown
}

/** 幂等包装：带 Idempotency-Key 时加锁 + 回放；不带时直通 */
async function runIdempotent(
  req: AuthRequest,
  res: Response,
  endpoint: string,
  handler: () => Promise<HandlerResult>
): Promise<void> {
  const user = req.user
  if (!user) return unauthorized(res)

  const key = String(req.headers['idempotency-key'] ?? '').trim()
  if (!key) {
    try {
      const { status, body } = await handler()
      res.status(status).json(body)
    } catch (error) {
      handleError(res, error)
    }
    return
  }

  try {
    const begin = await beginIdempotent(user.id, endpoint, key)
    if (!begin.ok) {
      if (begin.conflict) {
        res.status(409).json({ error: '相同请求正在处理中', code: 'idempotency_in_progress' })
        return
      }
      res.status(200).json(begin.replay ?? {})
      return
    }

    try {
      const { status, body } = await handler()
      if (status < 400) await completeIdempotent(user.id, endpoint, key, body)
      else await abortIdempotent(user.id, endpoint, key)
      res.status(status).json(body)
    } catch (error) {
      await abortIdempotent(user.id, endpoint, key)
      handleError(res, error)
    }
  } catch (error) {
    handleError(res, error)
  }
}

const BILL_ITEM_COLUMNS =
  'id, item_type, ref_id, variant_id, title_snapshot, ' +
  'unit_price_text:unit_price::text, quantity, amount_text:amount::text, ' +
  'validity, status, fulfillment_status, seller_id, payment_order_id, snapshot, created_at'

const ORDER_COLUMNS =
  'id, bill_id, buyer_id, payee_user_id, payee_address, scope, bearer, chain_id, token_address, decimals, ' +
  'amount_text:amount::text, fee_snapshot, status, expires_at, created_at'

const SPLIT_COLUMNS =
  'id, payment_order_id, role, to_address, amount_text:amount::text, chain_id, token_address, decimals, ' +
  'status, tx_hash, sender_address, is_payer_match, confirmations, ' +
  'paid_text:paid_amount_wei::text, remaining_text:remaining_amount_wei::text, confirmed_at'

interface SplitRow {
  id: string
  payment_order_id: string
  role: string
  to_address: string
  amount_text: string
  chain_id: number
  token_address: string
  decimals: number
  status: string
  tx_hash: string | null
}

interface OrderRow {
  id: string
  bill_id: string
  buyer_id: string
  payee_user_id: string | null
  payee_address: string
  scope: string
  chain_id: number
  token_address: string
  decimals: number
  amount_text: string
  status: string
}

/** 账单详情：条目 + 支付单 + splits */
async function loadBillDetail(billId: string): Promise<{
  items: unknown[]
  orders: unknown[]
  splits: unknown[]
}> {
  const { data: items } = await supabase
    .from('bill_items')
    .select(BILL_ITEM_COLUMNS)
    .eq('bill_id', billId)
    .order('created_at', { ascending: true })

  const { data: orders } = await supabase
    .from('payment_orders')
    .select(ORDER_COLUMNS)
    .eq('bill_id', billId)
    .order('created_at', { ascending: true })

  const orderRows = (orders ?? []) as unknown as Array<{ id: string }>
  const orderIds = orderRows.map((o) => String(o.id))
  let splits: unknown[] = []
  if (orderIds.length > 0) {
    const { data } = await supabase
      .from('payment_splits')
      .select(SPLIT_COLUMNS)
      .in('payment_order_id', orderIds)
      .order('created_at', { ascending: true })
    splits = data ?? []
  }

  return { items: items ?? [], orders: orderRows, splits }
}

/** 为支付单的待付 split 生成 SEMI 固定金额链接（§11.1） */
async function buildOrderLinks(order: OrderRow, splits: SplitRow[]) {
  const links: Array<{ splitId: string; url: string; state: string; amountDisplay: string }> = []
  for (const split of splits) {
    if (!['created', 'awaiting', 'detected'].includes(String(split.status))) continue
    const link = await createPaymentLink({
      billId: order.bill_id,
      orderId: order.id,
      splitId: split.id,
      chainId: Number(split.chain_id ?? order.chain_id),
      tokenAddress: split.token_address ?? order.token_address,
      toAddress: split.to_address,
      amountWei: String(split.amount_text ?? '0'),
      decimals: Number(split.decimals ?? order.decimals),
    })
    links.push({ splitId: split.id, url: link.url, state: link.state, amountDisplay: link.amountDisplay })
  }
  return links
}

async function loadOrderSplits(orderId: string): Promise<SplitRow[]> {
  const { data } = await supabase
    .from('payment_splits')
    .select(SPLIT_COLUMNS)
    .eq('payment_order_id', orderId)
    .order('created_at', { ascending: true })
  return (data ?? []) as unknown as SplitRow[]
}

async function loadOrder(orderId: string): Promise<OrderRow | null> {
  const { data } = await supabase.from('payment_orders').select(ORDER_COLUMNS).eq('id', orderId).maybeSingle()
  return (data as unknown as OrderRow) ?? null
}

// ---------------------------------------------------------------
// 账单 / 购物车
// ---------------------------------------------------------------

export const getCurrentBill = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user
    if (!user) return unauthorized(res)

    const communityId = String(req.query.communityId ?? '').trim()
    if (!communityId) {
      res.status(400).json({ error: '缺少 communityId' })
      return
    }

    const bill = await getOrCreateCurrentBill(communityId, user.id)
    // 展示处校验（§13.2）：刷新车内条目有效性，供前端置灰 + 原因展示
    if (bill.status === 'open') await checkBillItems(bill.id)
    const detail = await loadBillDetail(bill.id)
    res.json({ bill, ...detail })
  } catch (error) {
    handleError(res, error)
  }
}

export const listMyBills = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user
    if (!user) return unauthorized(res)

    const communityId = req.query.communityId ? String(req.query.communityId) : undefined
    const limit = Math.min(Math.max(Number(req.query.limit ?? 20) || 20, 1), 100)
    const offset = Math.max(Number(req.query.offset ?? 0) || 0, 0)

    const bills = await listBills(user.id, { communityId, limit, offset })
    res.json({ bills })
  } catch (error) {
    handleError(res, error)
  }
}

export const getBill = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user
    if (!user) return unauthorized(res)

    const bill = await getOwnedBill(String(req.params.id), user.id)
    if (bill.status === 'open') await checkBillItems(bill.id)
    const detail = await loadBillDetail(bill.id)
    res.json({ bill, ...detail })
  } catch (error) {
    handleError(res, error)
  }
}

export const addItem = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user
    if (!user) return unauthorized(res)

    const { itemType, refId, variantId, quantity } = (req.body ?? {}) as {
      itemType?: string
      refId?: string
      variantId?: string
      quantity?: number
    }

    if (itemType !== 'marketplace_listing' && itemType !== 'event_registration') {
      res.status(400).json({ error: 'itemType 非法' })
      return
    }
    if (!refId) {
      res.status(400).json({ error: '缺少 refId' })
      return
    }

    const result = await addBillItem(String(req.params.id), user.id, {
      itemType: itemType as CartItemType,
      refId,
      variantId,
      quantity,
    })
    res.json(result)
  } catch (error) {
    handleError(res, error)
  }
}

export const removeItem = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user
    if (!user) return unauthorized(res)

    const total = await removeBillItem(String(req.params.id), String(req.params.itemId), user.id)
    res.json({ ok: true, total })
  } catch (error) {
    handleError(res, error)
  }
}

export const cancel = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user
    if (!user) return unauthorized(res)

    await cancelBill(String(req.params.id), user.id)
    res.json({ ok: true })
  } catch (error) {
    handleError(res, error)
  }
}

export const checkout = async (req: AuthRequest, res: Response): Promise<void> => {
  const user = req.user
  if (!user) return unauthorized(res)
  const billId = String(req.params.id)

  await runIdempotent(req, res, `POST /api/bills/${billId}/checkout`, async () => {
    await getOwnedBill(billId, user.id) // 归属校验

    const direct = (req.body ?? {}).direct === true
    const result = await checkoutBill(billId, { direct, actorId: user.id })

    if (!result.ok) {
      return {
        status: 400,
        body: { error: result.reason, code: result.reason, invalidItems: result.invalidItems },
      }
    }

    const orders = await Promise.all(
      result.orders.map(async (order) => {
        const splits = await loadOrderSplits(order.orderId)
        const row = await loadOrder(order.orderId)
        const paymentLinks = row ? await buildOrderLinks(row, splits) : []
        return { ...order, paymentLinks }
      })
    )

    return {
      status: 200,
      body: {
        ok: true,
        billId,
        immediate: result.immediate,
        expiresAt: result.expiresAt,
        orders,
        invalidItems: result.invalidItems,
      },
    }
  })
}

export const hold = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user
    if (!user) return unauthorized(res)

    const bill = await getOwnedBill(String(req.params.id), user.id)
    const result = await holdBill(bill.id)
    const detail = await loadBillDetail(bill.id)
    res.json({ ...result, ...detail })
  } catch (error) {
    handleError(res, error)
  }
}

export const refundRequest = async (req: AuthRequest, res: Response): Promise<void> => {
  const user = req.user
  if (!user) return unauthorized(res)
  const billId = String(req.params.id)

  await runIdempotent(req, res, `POST /api/bills/${billId}/refund-request`, async () => {
    const body = (req.body ?? {}) as { orderId?: string; reason?: string; evidence?: Record<string, unknown> }
    const result = await requestRefund(billId, user.id, {
      orderId: body.orderId,
      reason: body.reason,
      evidence: body.evidence,
    })
    return { status: result.ok ? 200 : 400, body: result }
  })
}

export const updateFulfillment = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user
    if (!user) return unauthorized(res)

    const billId = String(req.params.id)
    const itemId = String(req.params.itemId)
    const next = String((req.body ?? {}).status ?? '') as FulfillmentStatus

    if (!['pending_shipment', 'shipped', 'completed'].includes(next)) {
      res.status(400).json({ error: 'status 非法' })
      return
    }

    // 防跨账单篡改：条目必须属于该账单
    const { data: item } = await supabase
      .from('bill_items')
      .select('id, bill_id')
      .eq('id', itemId)
      .maybeSingle()
    if (!item || String(item.bill_id) !== billId) {
      res.status(404).json({ error: '条目不存在', code: 'item_not_found' })
      return
    }

    const result = await advanceFulfillment(itemId, user.id, next)
    res.status(result.ok ? 200 : 400).json(result)
  } catch (error) {
    handleError(res, error)
  }
}

// ---------------------------------------------------------------
// 支付单
// ---------------------------------------------------------------

/** 支付单归属：买家或收款方本人（§4） */
async function loadOwnedOrder(orderId: string, userId: string): Promise<OrderRow | null> {
  const order = await loadOrder(orderId)
  if (!order) return null
  if (String(order.buyer_id) !== userId && String(order.payee_user_id) !== userId) return null
  return order
}

export const getPaymentOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user
    if (!user) return unauthorized(res)

    const order = await loadOwnedOrder(String(req.params.id), user.id)
    if (!order) {
      res.status(404).json({ error: '支付单不存在', code: 'order_not_found' })
      return
    }

    const splits = await loadOrderSplits(order.id)
    const { data: items } = await supabase
      .from('bill_items')
      .select(BILL_ITEM_COLUMNS)
      .eq('payment_order_id', order.id)

    res.json({ order, splits, items: items ?? [] })
  } catch (error) {
    handleError(res, error)
  }
}

export const verifyPaymentOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user
    if (!user) return unauthorized(res)

    const orderId = String(req.params.id)
    const order = await loadOwnedOrder(orderId, user.id)
    if (!order) {
      res.status(404).json({ error: '支付单不存在', code: 'order_not_found' })
      return
    }

    // 限流：防伪造回跳打爆链查询（§4）
    const limited = checkRateLimit(`verify:${user.id}:${orderId}`, VERIFY_RATE_LIMIT, VERIFY_RATE_WINDOW_MS)
    if (!limited.allowed) {
      res.setHeader('Retry-After', String(Math.ceil(limited.retryAfterMs / 1000)))
      res.status(429).json({ error: '验证过于频繁，请稍后再试', code: 'rate_limited' })
      return
    }

    const splits = await loadOrderSplits(orderId)
    const txHash = (req.body ?? {}).txHash as string | undefined
    const results = []
    for (const split of splits) {
      if (['confirmed', 'reorged', 'cancelled', 'expired'].includes(String(split.status))) {
        results.push({ splitId: split.id, status: split.status, changed: false })
        continue
      }
      try {
        results.push(await verifyPaymentSplit(split.id, { txHash }))
      } catch (error) {
        console.error('[verifyPaymentOrder] split error:', error)
        results.push({ splitId: split.id, status: split.status, changed: false, reason: 'verify_error' })
      }
    }

    const fresh = await loadOrder(orderId)
    res.json({ order: fresh, results })
  } catch (error) {
    handleError(res, error)
  }
}

export const retryPaymentOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  const user = req.user
  if (!user) return unauthorized(res)
  const orderId = String(req.params.id)

  await runIdempotent(req, res, `POST /api/payment-orders/${orderId}/retry`, async () => {
    const order = await loadOrder(orderId)
    if (!order || String(order.buyer_id) !== user.id) {
      return { status: 404, body: { error: '支付单不存在', code: 'order_not_found' } }
    }
    if (['confirmed', 'cancelled', 'expired', 'refunded'].includes(String(order.status))) {
      return { status: 400, body: { error: '该支付单已终结，无法继续付款', code: 'order_not_retryable' } }
    }

    const splits = await loadOrderSplits(orderId)
    const paymentLinks = await buildOrderLinks(order, splits)
    if (paymentLinks.length === 0) {
      return { status: 400, body: { error: '没有待付的链上转账单元', code: 'no_payable_split' } }
    }

    return { status: 200, body: { ok: true, orderId, paymentLinks } }
  })
}
