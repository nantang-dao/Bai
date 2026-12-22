import { supabase } from '../supabase'
import { releaseItem } from './reservations'
import { logPaymentEvent } from './events'

// ===============================================================
// 账单 / 购物车（PRD §5.1 三层结构、§13.1 主路径 1-2、§15 API）
//
// 按 (买家, 社区) 建车（§16.6）；加购不预占（§7.2），可长期挂单。
// ===============================================================

export class BillingError extends Error {
  constructor(public code: string, message?: string) {
    super(message ?? code)
    this.name = 'BillingError'
  }
}

export interface BillRow {
  id: string
  community_id: string
  buyer_id: string
  payment_mode_snapshot: string
  chain_id: number
  token_address: string
  decimals: number
  status: string
  total_amount: string
  currency: string
  expires_at: string | null
  created_at: string
}

const BILL_COLUMNS =
  'id, community_id, buyer_id, payment_mode_snapshot, chain_id, token_address, decimals, status, ' +
  'total_amount_text:total_amount::text, currency, expires_at, created_at'

export type CartItemType = 'marketplace_listing' | 'event_registration'

export interface AddItemInput {
  itemType: CartItemType
  /** marketplace_listing → listing_id；event_registration → occurrence_id（场次级，§7.4） */
  refId: string
  /** 缺省时：商城取该商品的默认规格，活动取该场次的默认票种 */
  variantId?: string
  quantity?: number
}

/** 社区收款代币配置（P6 起商品/活动在创建时按此换算最小单位价格） */
export async function loadCommunityTokenSettings(communityId: string): Promise<{
  chain_id: number
  token_address: string
  decimals: number
} | null> {
  const { data } = await supabase
    .from('community_token_settings')
    .select('chain_id, token_address, decimals')
    .eq('community_id', communityId)
    .maybeSingle()
  if (!data) return null
  return {
    chain_id: Number(data.chain_id),
    token_address: String(data.token_address),
    decimals: Number(data.decimals),
  }
}

/** 社区必须开启账单系统（灰度/回滚开关，PRD §5.2） */
async function assertBillingEnabled(communityId: string): Promise<void> {
  const { data } = await supabase
    .from('communities')
    .select('billing_enabled')
    .eq('id', communityId)
    .maybeSingle()
  if (!data) throw new BillingError('community_not_found', '社区不存在')
  if (!data.billing_enabled) throw new BillingError('billing_disabled', '该社区未开启账单系统')
}

/** 当前购物车（没有则新建）。按 (买家, 社区) 唯一 */
export async function getOrCreateCurrentBill(communityId: string, buyerId: string): Promise<BillRow> {
  await assertBillingEnabled(communityId)

  const { data: existing } = await supabase
    .from('bills')
    .select(BILL_COLUMNS)
    .eq('community_id', communityId)
    .eq('buyer_id', buyerId)
    .in('status', ['open', 'checkout'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (existing) return existing as unknown as BillRow

  const token = await loadCommunityTokenSettings(communityId)
  if (!token) throw new BillingError('token_not_configured', '社区尚未配置收款代币')

  const { data: created, error } = await supabase
    .from('bills')
    .insert({
      community_id: communityId,
      buyer_id: buyerId,
      chain_id: token.chain_id,
      token_address: token.token_address,
      decimals: token.decimals,
      status: 'open',
      total_amount: '0',
    })
    .select(BILL_COLUMNS)
    .single()

  if (error || !created) throw new BillingError('bill_create_failed', '创建账单失败')
  return created as unknown as BillRow
}

/** 取账单并校验归属（PRD §4 API 安全基线：账单仅买家本人） */
export async function getOwnedBill(billId: string, buyerId: string): Promise<BillRow> {
  const { data } = await supabase
    .from('bills')
    .select(BILL_COLUMNS)
    .eq('id', billId)
    .maybeSingle()
  if (!data) throw new BillingError('bill_not_found', '账单不存在')
  const row = data as unknown as BillRow
  if (String(row.buyer_id) !== buyerId) throw new BillingError('forbidden', '无权访问该账单')
  return row
}

export async function listBills(
  buyerId: string,
  opts: { communityId?: string; limit?: number; offset?: number } = {}
): Promise<BillRow[]> {
  let query = supabase
    .from('bills')
    .select(BILL_COLUMNS)
    .eq('buyer_id', buyerId)
    .order('created_at', { ascending: false })
    .range(opts.offset ?? 0, (opts.offset ?? 0) + (opts.limit ?? 20) - 1)

  if (opts.communityId) query = query.eq('community_id', opts.communityId)

  const { data } = await query
  return (data ?? []) as unknown as BillRow[]
}

/** 重算账单总额（仅统计车内条目） */
export async function recalcBillTotal(billId: string): Promise<string> {
  const { data } = await supabase
    .from('bill_items')
    .select('amount_text:amount::text')
    .eq('bill_id', billId)
    .eq('status', 'active')

  const total = (data ?? []).reduce(
    (sum, row) => sum + BigInt(String((row as unknown as { amount_text: string }).amount_text ?? '0')),
    0n
  )
  await supabase.from('bills').update({ total_amount: total.toString() }).eq('id', billId)
  return total.toString()
}

interface ResolvedItem {
  title: string
  unitPrice: string
  sellerId: string | null
  refId: string
  variantId: string
}

/** 解析加购目标 → 标题/单价/收款方快照（PRD §13.1 1-2） */
async function resolveCartItem(bill: BillRow, input: AddItemInput): Promise<ResolvedItem> {
  if (input.itemType === 'marketplace_listing') {
    const { data: listing } = await supabase
      .from('community_marketplace_listings')
      .select('id, title, status, seller_id, community_id')
      .eq('id', input.refId)
      .maybeSingle()

    if (!listing) throw new BillingError('listing_not_found', '商品不存在')
    if (String(listing.community_id) !== bill.community_id) {
      throw new BillingError('community_mismatch', '商品不属于该社区')
    }
    if (listing.status !== 'active') throw new BillingError('listing_not_available', '商品不可购买')

    let variantId = input.variantId
    let variantQuery = supabase
      .from('listing_variants')
      .select('id, name, price_text:price::text, is_default')
      .eq('listing_id', input.refId)

    if (variantId) variantQuery = variantQuery.eq('id', variantId)
    else variantQuery = variantQuery.eq('is_default', true)

    const { data: variant } = await variantQuery.maybeSingle()
    if (!variant) throw new BillingError('variant_not_found', '规格不存在')
    variantId = String(variant.id)

    const variantName = String(variant.name ?? '').trim()
    return {
      title: variantName ? `${listing.title} - ${variantName}` : String(listing.title),
      unitPrice: String((variant as unknown as { price_text: string }).price_text ?? '0'),
      sellerId: listing.seller_id ? String(listing.seller_id) : null,
      refId: String(listing.id),
      variantId,
    }
  }

  // event_registration：ref_id = occurrence_id（场次级，名额独立，§7.4）
  const { data: occurrence } = await supabase
    .from('community_event_occurrences')
    .select('id, event_id')
    .eq('id', input.refId)
    .maybeSingle()
  if (!occurrence) throw new BillingError('occurrence_not_found', '活动场次不存在')

  const { data: event } = await supabase
    .from('community_events')
    .select('id, title, community_id')
    .eq('id', occurrence.event_id)
    .maybeSingle()
  if (!event) throw new BillingError('event_not_found', '活动不存在')
  if (String(event.community_id) !== bill.community_id) {
    throw new BillingError('community_mismatch', '活动不属于该社区')
  }

  let ticketQuery = supabase
    .from('event_ticket_types')
    .select('id, name, price_text:price::text')
    .eq('occurrence_id', input.refId)

  if (input.variantId) ticketQuery = ticketQuery.eq('id', input.variantId)

  const { data: ticket } = await ticketQuery.order('created_at', { ascending: true }).limit(1).maybeSingle()
  if (!ticket) throw new BillingError('ticket_type_not_found', '票种不存在')

  const ticketName = String(ticket.name ?? '').trim()
  return {
    title: ticketName ? `${event.title} - ${ticketName}` : String(event.title),
    unitPrice: String((ticket as unknown as { price_text: string }).price_text ?? '0'),
    sellerId: null,
    refId: String(occurrence.id),
    variantId: String(ticket.id),
  }
}

/** 加购 / 改数量（同一条目重复加购则覆盖数量，PRD §9 UNIQUE(bill_id,item_type,ref_id,variant_id)） */
export async function addBillItem(
  billId: string,
  buyerId: string,
  input: AddItemInput
): Promise<{ itemId: string; total: string }> {
  const bill = await getOwnedBill(billId, buyerId)
  if (bill.status !== 'open') {
    throw new BillingError('bill_not_open', '账单已结算，请先挂回购物车')
  }

  const quantity = Math.max(1, Math.trunc(input.quantity ?? 1))
  const resolved = await resolveCartItem(bill, input)
  const amount = (BigInt(resolved.unitPrice) * BigInt(quantity)).toString()

  const { data: existing } = await supabase
    .from('bill_items')
    .select('id, status')
    .eq('bill_id', billId)
    .eq('item_type', input.itemType)
    .eq('ref_id', resolved.refId)
    .eq('variant_id', resolved.variantId)
    .maybeSingle()

  if (existing && existing.status === 'cancelled') {
    const { error } = await supabase
      .from('bill_items')
      .update({
        status: 'active',
        quantity,
        amount,
        unit_price: resolved.unitPrice,
        title_snapshot: resolved.title,
        seller_id: resolved.sellerId,
        validity: 'valid',
      })
      .eq('id', existing.id)
    if (error) throw new BillingError('item_add_failed', '加入购物车失败')
    const total = await recalcBillTotal(billId)
    return { itemId: String(existing.id), total }
  }

  if (existing) {
    const { error } = await supabase
      .from('bill_items')
      .update({ quantity, amount })
      .eq('id', existing.id)
      .eq('status', 'active')
    if (error) throw new BillingError('item_add_failed', '更新数量失败')
    const total = await recalcBillTotal(billId)
    return { itemId: String(existing.id), total }
  }

  const { data: created, error } = await supabase
    .from('bill_items')
    .insert({
      bill_id: billId,
      item_type: input.itemType,
      ref_id: resolved.refId,
      variant_id: resolved.variantId,
      community_id: bill.community_id,
      seller_id: resolved.sellerId,
      title_snapshot: resolved.title,
      unit_price: resolved.unitPrice,
      quantity,
      amount,
      validity: 'valid',
      status: 'active',
    })
    .select('id')
    .single()

  if (error || !created) throw new BillingError('item_add_failed', '加入购物车失败')
  const total = await recalcBillTotal(billId)
  return { itemId: String(created.id), total }
}

/** 移出购物车（仅车内条目；已结算条目需先挂车，PRD §12.1） */
export async function removeBillItem(billId: string, itemId: string, buyerId: string): Promise<string> {
  await getOwnedBill(billId, buyerId)

  const { data: item } = await supabase
    .from('bill_items')
    .select('id, status')
    .eq('id', itemId)
    .eq('bill_id', billId)
    .maybeSingle()

  if (!item) throw new BillingError('item_not_found', '条目不存在')
  if (item.status !== 'active') throw new BillingError('item_not_removable', '该条目不在购物车内')

  const { error } = await supabase.from('bill_items').delete().eq('id', itemId)
  if (error) throw new BillingError('item_remove_failed', '移除失败')

  return recalcBillTotal(billId)
}

/** 取消账单（已付款只能走退款，PRD §16.1） */
export async function cancelBill(billId: string, buyerId: string): Promise<void> {
  const bill = await getOwnedBill(billId, buyerId)
  if (['cancelled', 'refunded'].includes(bill.status)) return

  const { data: paidOrders } = await supabase
    .from('payment_orders')
    .select('id')
    .eq('bill_id', billId)
    .in('status', ['confirming', 'partially_confirmed', 'confirmed'])

  if ((paidOrders ?? []).length > 0) {
    throw new BillingError('bill_has_paid_order', '账单已有付款，请走退款流程')
  }

  const { data: items } = await supabase.from('bill_items').select('id').eq('bill_id', billId)
  for (const item of items ?? []) await releaseItem(String(item.id))

  const { data: orders } = await supabase
    .from('payment_orders')
    .select('id')
    .eq('bill_id', billId)
    .in('status', ['created', 'awaiting'])

  const orderIds = (orders ?? []).map((o) => String(o.id))
  if (orderIds.length > 0) {
    await supabase
      .from('payment_splits')
      .update({ status: 'cancelled' })
      .in('payment_order_id', orderIds)
      .in('status', ['created', 'awaiting'])
    await supabase.from('payment_orders').update({ status: 'cancelled' }).in('id', orderIds)
  }

  await supabase.from('bill_items').update({ status: 'cancelled' }).eq('bill_id', billId).eq('status', 'active')
  await supabase
    .from('bills')
    .update({ status: 'cancelled', total_amount: '0', expires_at: null })
    .eq('id', billId)

  await logPaymentEvent({
    entityType: 'bill',
    entityId: billId,
    eventType: 'cancelled',
    fromStatus: bill.status,
    toStatus: 'cancelled',
    actorType: 'user',
    actorId: buyerId,
  })
}
