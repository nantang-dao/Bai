import { supabase } from '../supabase'
import { checkBillItems, type ItemValidityResult } from './validity'
import {
  loadFeeRates,
  computeFees,
  buildFeeSnapshot,
  type FeeScope,
  type FeeBearer,
  type FeeSnapshot,
} from './fees'
import { reserveItem, releaseItem, reservationExpiry } from './reservations'
import { logPaymentEvent } from './events'

// ===============================================================
// 结算分组引擎（PRD §13.1 主路径、§5.1 三层结构、§16.8 分组正确性）
//
// Bill ─1:n→ PaymentOrder ─1:n→ PaymentSplit ─→ 链上 tx
// 分组键：(payee_user_id, payee_address, chain_id, token_address, scope, bearer)
// 不同链/代币/类目/承担方向不可合并；同组合并；重复结算幂等（复用活跃支付单）。
//
// 双模式（§5.2）：
//   direct       → 1 笔 split role=payout（买家 → 卖家），费率恒 0
//   escrow_split → 1 笔 split role=escrow_in（付款方 → 合约），合约内部分账（P7）
// ===============================================================

export type PaymentMode = 'direct' | 'escrow_split'

/** 活跃支付单状态（与 035 的 uq_payment_orders_active_group 部分唯一索引一致） */
const ACTIVE_ORDER_STATUSES = ['created', 'awaiting', 'confirming', 'partially_confirmed']

export interface CheckoutOptions {
  /** 立即付款（PRD §15 `checkout?direct=true`）：走同一引擎，调用方取首单直跳 SEMI */
  direct?: boolean
  actorId?: string | null
}

export interface CheckoutSplit {
  id: string
  role: 'escrow_in' | 'payout'
  toAddress: string
  amount: string
}

export interface CheckoutOrder {
  orderId: string
  scope: FeeScope
  bearer: FeeBearer
  payeeUserId: string | null
  payeeAddress: string
  chainId: number
  tokenAddress: string
  decimals: number
  /** 付款方应付（payee_bears = 标价合计；payer_gross_up = 标价 + 费用） */
  amount: string
  feeSnapshot: FeeSnapshot
  itemIds: string[]
  splits: CheckoutSplit[]
  /** true 表示复用了既有活跃支付单（幂等重试） */
  reused: boolean
}

export interface CheckoutInvalidItem {
  itemId: string
  title: string
  validity: string
  reason: string | null
}

export interface CheckoutResult {
  ok: boolean
  reason?: string
  billId: string
  orders: CheckoutOrder[]
  invalidItems: CheckoutInvalidItem[]
  expiresAt: string | null
  /** 是否「立即付款」调用（调用方据此直跳 SEMI 固定金额页） */
  immediate: boolean
}

interface BillRow {
  id: string
  community_id: string
  buyer_id: string
  payment_mode_snapshot: string
  chain_id: number
  token_address: string
  decimals: number
  status: string
  expires_at: string | null
}

interface CommunityRow {
  id: string
  payment_mode: string
  billing_enabled: boolean
  super_admin_id: string | null
}

interface PayeeInfo {
  payeeUserId: string | null
  payeeAddress: string
  communityIsPayee: boolean
  scope: FeeScope
  bearer: FeeBearer
}

function fail(billId: string, reason: string, invalidItems: CheckoutInvalidItem[] = []): CheckoutResult {
  return { ok: false, reason, billId, orders: [], invalidItems, expiresAt: null, immediate: false }
}

async function loadBill(billId: string): Promise<BillRow | null> {
  const { data, error } = await supabase
    .from('bills')
    .select('id, community_id, buyer_id, payment_mode_snapshot, chain_id, token_address, decimals, status, expires_at')
    .eq('id', billId)
    .maybeSingle()
  if (error || !data) return null
  return data as unknown as BillRow
}

/** 批量取收款方钱包地址：优先 user_wallet_bindings（§11.3），回落 users.evm_chain_address */
async function loadWalletAddresses(userIds: string[], chainId: number): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  const ids = [...new Set(userIds.filter(Boolean))]
  if (ids.length === 0) return map

  const { data: bindings } = await supabase
    .from('user_wallet_bindings')
    .select('user_id, payer_address')
    .in('user_id', ids)
    .eq('chain_id', chainId)

  for (const b of bindings ?? []) {
    const uid = String(b.user_id)
    if (!map.has(uid)) map.set(uid, String(b.payer_address))
  }

  const missing = ids.filter((id) => !map.has(id))
  if (missing.length > 0) {
    const { data: users } = await supabase
      .from('users')
      .select('id, evm_chain_address')
      .in('id', missing)
    for (const u of users ?? []) {
      if (u.evm_chain_address) map.set(String(u.id), String(u.evm_chain_address))
    }
  }

  return map
}

/**
 * 解析收款方（PRD §6.1 活动特殊规则、§16.8 分组键）。
 * 活动「社区即收款方」的判定：活动创建者 = 社区总管理员（此时社区费强制为 0）。
 */
function resolvePayee(
  result: ItemValidityResult,
  ctx: { communitySuperAdminId: string | null; wallets: Map<string, string> }
): PayeeInfo | null {
  const { item, source } = result

  if (item.item_type === 'marketplace_listing') {
    const sellerId = item.seller_id ?? source.listing?.seller_id ?? null
    if (!sellerId) return null
    return {
      payeeUserId: sellerId,
      payeeAddress: ctx.wallets.get(sellerId) ?? '',
      communityIsPayee: false,
      scope: 'marketplace',
      bearer: 'payee_bears',
    }
  }

  if (item.item_type === 'event_registration') {
    const event = source.event
    if (!event) return null
    const explicit = (event.payment_address ?? '').trim()
    return {
      payeeUserId: event.creator_id,
      payeeAddress: explicit || (ctx.wallets.get(event.creator_id) ?? ''),
      communityIsPayee: ctx.communitySuperAdminId === event.creator_id,
      scope: 'event',
      bearer: 'payee_bears',
    }
  }

  if (item.item_type === 'task_escrow') {
    // 任务赏金（PRD §6.1）：payer_gross_up —— 领取人净得标价，发布者应付上浮覆盖费用。
    // escrow_split 下资金先进合约，收款地址是合约地址，与 payeeAddress 无关。
    const task = source.task
    if (!task) return null
    return {
      payeeUserId: task.creator_id,
      payeeAddress: '',
      communityIsPayee: false,
      scope: 'task',
      bearer: 'payer_gross_up',
    }
  }

  return null
}

function groupKeyOf(p: PayeeInfo, bill: BillRow): string {
  return [
    p.payeeUserId ?? '-',
    p.payeeAddress.toLowerCase(),
    bill.chain_id,
    bill.token_address.toLowerCase(),
    p.scope,
    p.bearer,
  ].join('|')
}

/** 找同组的活跃支付单（幂等结算依据，与 035 部分唯一索引一致） */
async function findActiveOrder(
  billId: string,
  p: PayeeInfo,
  bill: BillRow
): Promise<{ id: string } | null> {
  let query = supabase
    .from('payment_orders')
    .select('id')
    .eq('bill_id', billId)
    .eq('scope', p.scope)
    .eq('bearer', p.bearer)
    .eq('chain_id', bill.chain_id)
    .eq('token_address', bill.token_address)
    .eq('payee_address', p.payeeAddress)
    .in('status', ACTIVE_ORDER_STATUSES)

  query = p.payeeUserId ? query.eq('payee_user_id', p.payeeUserId) : query.is('payee_user_id', null)

  const { data, error } = await query.maybeSingle()
  if (error) return null
  return data ? { id: String(data.id) } : null
}

/** 取（或新建）支付单的链上转账单元 */
async function ensureSplit(
  orderId: string,
  role: CheckoutSplit['role'],
  toAddress: string,
  amount: string,
  bill: BillRow
): Promise<CheckoutSplit | null> {
  const { data: existing } = await supabase
    .from('payment_splits')
    .select('id, to_address, role')
    .eq('payment_order_id', orderId)
    .eq('role', role)
    .in('status', ['created', 'awaiting'])
    .maybeSingle()

  if (existing) {
    const { error } = await supabase
      .from('payment_splits')
      .update({ to_address: toAddress, amount, chain_id: bill.chain_id, token_address: bill.token_address, decimals: bill.decimals })
      .eq('id', existing.id)
      .in('status', ['created', 'awaiting'])
    if (error) console.error('[ensureSplit] update error:', error)
    return { id: String(existing.id), role, toAddress, amount }
  }

  const { data, error } = await supabase
    .from('payment_splits')
    .insert({
      payment_order_id: orderId,
      role,
      to_address: toAddress,
      amount,
      chain_id: bill.chain_id,
      token_address: bill.token_address,
      decimals: bill.decimals,
      status: 'awaiting',
    })
    .select('id')
    .single()

  if (error || !data) {
    console.error('[ensureSplit] insert error:', error)
    return null
  }
  return { id: String(data.id), role, toAddress, amount }
}

/**
 * 结算（PRD §13.1）。幂等：重复调用复用既有活跃支付单与 split。
 *
 * @returns ok=false 时 reason 为：bill_not_found / bill_not_checkoutable /
 *          billing_disabled / no_items / all_items_invalid / token_not_configured /
 *          payee_wallet_missing / insufficient_stock / escrow_contract_not_configured
 */
export async function checkoutBill(billId: string, opts: CheckoutOptions = {}): Promise<CheckoutResult> {
  const bill = await loadBill(billId)
  if (!bill) return fail(billId, 'bill_not_found')
  if (!['open', 'checkout'].includes(bill.status)) return fail(billId, 'bill_not_checkoutable')
  if (!bill.token_address) return fail(billId, 'token_not_configured')

  const { data: communityData } = await supabase
    .from('communities')
    .select('id, payment_mode, billing_enabled, super_admin_id')
    .eq('id', bill.community_id)
    .maybeSingle()

  const community = communityData as unknown as CommunityRow | null
  if (!community?.billing_enabled) return fail(billId, 'billing_disabled')

  const mode: PaymentMode =
    bill.status === 'checkout'
      ? (bill.payment_mode_snapshot as PaymentMode)
      : (community.payment_mode as PaymentMode)

  const escrowAddress = (process.env.BILLING_ESCROW_CONTRACT_ADDRESS ?? '').trim()
  if (mode === 'escrow_split' && !escrowAddress) {
    // 合约未配置（P7 落地前结构预留，不允许生成托管 split）
    return fail(billId, 'escrow_contract_not_configured')
  }

  // ---------- ① 校验有效性（PRD §13.1 ①） ----------
  const validity = await checkBillItems(billId)
  const invalidItems: CheckoutInvalidItem[] = validity.invalid.map((r) => ({
    itemId: r.item.id,
    title: r.item.title_snapshot,
    validity: r.validity,
    reason: r.reason,
  }))

  const payable = validity.results.filter((r) => r.validity === 'valid')
  if (payable.length === 0) {
    return fail(billId, validity.results.length === 0 ? 'no_items' : 'all_items_invalid', invalidItems)
  }

  // ---------- ② 解析收款方并分组（PRD §13.1 ②） ----------
  // 任务赏金必须走 escrow_split（PRD §14：任务不进入 direct 迁移，资金流是托管式）
  if (mode !== 'escrow_split' && payable.some((r) => r.item.item_type === 'task_escrow')) {
    return fail(billId, 'task_requires_escrow_mode', invalidItems)
  }

  const payeeUserIds = payable
    .map((r) => {
      if (r.item.item_type === 'marketplace_listing') {
        return r.item.seller_id ?? r.source.listing?.seller_id ?? ''
      }
      if (r.item.item_type === 'event_registration') return r.source.event?.creator_id ?? ''
      if (r.item.item_type === 'task_escrow') return r.source.task?.creator_id ?? ''
      return ''
    })
    .filter(Boolean)

  const wallets = await loadWalletAddresses(payeeUserIds, bill.chain_id)
  const groups = new Map<string, { payee: PayeeInfo; results: ItemValidityResult[] }>()

  for (const r of payable) {
    // 赏金只能由发布者本人入金（PRD §4：不支持第三方代付）
    if (r.item.item_type === 'task_escrow' && r.source.task?.creator_id !== bill.buyer_id) {
      return fail(billId, 'task_escrow_not_publisher', invalidItems)
    }

    const payee = resolvePayee(r, { communitySuperAdminId: community.super_admin_id, wallets })
    if (!payee) return fail(billId, 'payee_unresolved', invalidItems)
    if (mode === 'direct' && !payee.payeeAddress) {
      // direct 是点对点直付，没有收款地址就无法付款（PRD §16.8）
      return fail(billId, 'payee_wallet_missing', invalidItems)
    }
    const key = groupKeyOf(payee, bill)
    const group = groups.get(key) ?? { payee, results: [] }
    group.results.push(r)
    groups.set(key, group)
  }

  // ---------- ③ 原子预占（PRD §13.1 ④，失败则整体回滚） ----------
  const expiresAt = bill.expires_at ?? reservationExpiry()
  const reservedItemIds: string[] = []

  for (const r of payable) {
    const item = r.item
    if (item.item_type === 'task_escrow') continue

    const reserved = await reserveItem(item.id, item.item_type, item.variant_id, item.quantity, expiresAt)
    if (!reserved.ok) {
      for (const id of reservedItemIds) await releaseItem(id)
      const soldOut: CheckoutInvalidItem = {
        itemId: item.id,
        title: item.title_snapshot,
        validity: 'invalid_sold',
        reason: reserved.reason ?? 'reserve_failed',
      }
      return fail(billId, reserved.reason === 'insufficient_stock' ? 'insufficient_stock' : 'reserve_failed', [
        ...invalidItems,
        soldOut,
      ])
    }
    reservedItemIds.push(item.id)
  }

  // ---------- ④ 建/复用支付单 + splits + 费率快照（PRD §6.3） ----------
  const orders: CheckoutOrder[] = []

  for (const { payee, results } of groups.values()) {
    const existing = await findActiveOrder(billId, payee, bill)
    let orderId = ''
    let reused = false
    let net = results.reduce((sum, r) => sum + BigInt(r.item.amount), 0n)
    const itemIds = results.map((r) => r.item.id)

    if (existing) {
      // 复用活跃支付单：已挂在该单上的条目一并计入，
      // 否则 amount 只算新条目、与实际挂单条目不一致（PRD §18.18 对平）
      orderId = existing.id
      reused = true
      const { data: attached } = await supabase
        .from('bill_items')
        .select('id, amount_text:amount::text')
        .eq('payment_order_id', orderId)
        .eq('status', 'checked_out')
      for (const row of attached ?? []) {
        const a = row as unknown as { id: string; amount_text: string }
        if (itemIds.includes(a.id)) continue
        itemIds.push(a.id)
        net += BigInt(String(a.amount_text ?? '0'))
      }
    }

    const rates = await loadFeeRates(bill.community_id, payee.scope, {
      communityIsPayee: payee.communityIsPayee,
    })
    // direct 模式费率恒 0（PRD §5.3）
    const effectiveRates = mode === 'direct' ? { ...rates, platformBps: 0, communityBps: 0 } : rates
    const breakdown = computeFees(net, payee.bearer, effectiveRates)
    const feeSnapshot = buildFeeSnapshot(payee.scope, payee.bearer, effectiveRates, breakdown)
    const amount = breakdown.gross.toString()

    if (reused) {
      const { error } = await supabase
        .from('payment_orders')
        .update({
          payee_address: payee.payeeAddress,
          amount,
          fee_snapshot: feeSnapshot,
          expires_at: expiresAt,
        })
        .eq('id', orderId)
        .in('status', ACTIVE_ORDER_STATUSES)
      if (error) console.error('[checkoutBill] update order error:', error)
    } else {
      const { data, error } = await supabase
        .from('payment_orders')
        .insert({
          bill_id: billId,
          buyer_id: bill.buyer_id,
          payee_user_id: payee.payeeUserId,
          payee_address: payee.payeeAddress,
          scope: payee.scope,
          bearer: payee.bearer,
          chain_id: bill.chain_id,
          token_address: bill.token_address,
          decimals: bill.decimals,
          amount,
          fee_snapshot: feeSnapshot,
          status: 'awaiting',
          expires_at: expiresAt,
        })
        .select('id')
        .single()

      if (error || !data) {
        // 并发下撞活跃分组唯一索引：回查复用
        const again = await findActiveOrder(billId, payee, bill)
        if (!again) {
          for (const id of reservedItemIds) await releaseItem(id)
          return fail(billId, 'order_create_failed', invalidItems)
        }
        orderId = again.id
        reused = true
      } else {
        orderId = String(data.id)
      }
    }

    const role: CheckoutSplit['role'] = mode === 'direct' ? 'payout' : 'escrow_in'
    const toAddress = mode === 'direct' ? payee.payeeAddress : escrowAddress
    const split = await ensureSplit(orderId, role, toAddress, amount, bill)
    if (!split) {
      for (const id of reservedItemIds) await releaseItem(id)
      return fail(billId, 'split_create_failed', invalidItems)
    }

    // 条目挂到支付单并出车
    const { error: itemError } = await supabase
      .from('bill_items')
      .update({ status: 'checked_out', payment_order_id: orderId })
      .in('id', itemIds)
      .eq('status', 'active')
    if (itemError) console.error('[checkoutBill] update bill_items error:', itemError)

    if (!reused) {
      await logPaymentEvent({
        entityType: 'payment_order',
        entityId: orderId,
        eventType: 'created',
        toStatus: 'awaiting',
        actorType: opts.actorId ? 'user' : 'system',
        actorId: opts.actorId ?? null,
        payload: {
          billId,
          mode,
          scope: payee.scope,
          bearer: payee.bearer,
          amount,
          feeSnapshot,
          itemIds,
        },
      })
    }

    orders.push({
      orderId,
      scope: payee.scope,
      bearer: payee.bearer,
      payeeUserId: payee.payeeUserId,
      payeeAddress: payee.payeeAddress,
      chainId: bill.chain_id,
      tokenAddress: bill.token_address,
      decimals: bill.decimals,
      amount,
      feeSnapshot,
      itemIds,
      splits: [split],
      reused,
    })
  }

  // ---------- ⑤ 账单落结算态 ----------
  const total = orders.reduce((sum, o) => sum + BigInt(o.amount), 0n)
  const { error: billError } = await supabase
    .from('bills')
    .update({
      status: 'checkout',
      payment_mode_snapshot: mode,
      total_amount: total.toString(),
      expires_at: expiresAt,
    })
    .eq('id', billId)
    .in('status', ['open', 'checkout'])

  if (billError) console.error('[checkoutBill] update bill error:', billError)

  await logPaymentEvent({
    entityType: 'bill',
    entityId: billId,
    eventType: 'checkout',
    fromStatus: bill.status,
    toStatus: 'checkout',
    actorType: opts.actorId ? 'user' : 'system',
    actorId: opts.actorId ?? null,
    payload: { mode, orders: orders.map((o) => o.orderId), total: total.toString(), expiresAt },
  })

  return {
    ok: true,
    billId,
    orders,
    invalidItems,
    expiresAt,
    immediate: opts.direct === true,
  }
}
