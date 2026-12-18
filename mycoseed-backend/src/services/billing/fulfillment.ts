import { supabase } from '../supabase'
import { logPaymentEvent } from './events'
import { BillingError } from './bills'

// ===============================================================
// 商城履约（PRD §12.8、§9 bill_items.fulfillment_status）
//
// 状态机：null → pending_shipment → shipped → completed（仅商城条目）
//   卖家：pending_shipment → shipped → completed
//   买家：shipped → completed（确认收货）
// 前置：条目已结算且支付单已确认（已收款）。
// ===============================================================

export type FulfillmentStatus = 'pending_shipment' | 'shipped' | 'completed'

export interface FulfillmentResult {
  ok: boolean
  reason?: string
  status: FulfillmentStatus | null
}

/** 允许的推进关系（键 'none' 表示当前无履约状态） */
const NEXT_ALLOWED: Record<string, FulfillmentStatus[]> = {
  none: ['pending_shipment'],
  pending_shipment: ['shipped'],
  shipped: ['completed'],
}

interface FulfillmentItemRow {
  id: string
  bill_id: string
  item_type: string
  seller_id: string | null
  status: string
  fulfillment_status: string | null
  payment_order_id: string | null
}

export async function advanceFulfillment(
  billItemId: string,
  actorId: string,
  next: FulfillmentStatus
): Promise<FulfillmentResult> {
  const { data: itemData } = await supabase
    .from('bill_items')
    .select('id, bill_id, item_type, seller_id, status, fulfillment_status, payment_order_id')
    .eq('id', billItemId)
    .maybeSingle()

  if (!itemData) throw new BillingError('item_not_found', '条目不存在')
  const item = itemData as unknown as FulfillmentItemRow

  if (item.item_type !== 'marketplace_listing') {
    return { ok: false, reason: 'not_marketplace_item', status: null }
  }
  if (item.status !== 'checked_out' || !item.payment_order_id) {
    return { ok: false, reason: 'item_not_paid', status: null }
  }

  const { data: order } = await supabase
    .from('payment_orders')
    .select('id, buyer_id, status')
    .eq('id', item.payment_order_id)
    .maybeSingle()

  if (!order) return { ok: false, reason: 'order_not_found', status: null }
  if (!['confirmed', 'partially_confirmed'].includes(String(order.status))) {
    return { ok: false, reason: 'order_not_confirmed', status: item.fulfillment_status as FulfillmentStatus | null }
  }

  const isSeller = Boolean(item.seller_id) && String(item.seller_id) === actorId
  const isBuyer = String(order.buyer_id) === actorId

  // pending_shipment / shipped 仅卖家；completed 卖家或买家（确认收货）均可
  if (next !== 'completed' && !isSeller) return { ok: false, reason: 'forbidden', status: null }
  if (next === 'completed' && !isSeller && !isBuyer) return { ok: false, reason: 'forbidden', status: null }

  const current = item.fulfillment_status ? String(item.fulfillment_status) : 'none'
  if (!(NEXT_ALLOWED[current] ?? []).includes(next)) {
    return {
      ok: false,
      reason: 'invalid_transition',
      status: (item.fulfillment_status as FulfillmentStatus | null) ?? null,
    }
  }

  // compare-and-swap：状态未变才写入，防并发重复推进
  let update = supabase.from('bill_items').update({ fulfillment_status: next }).eq('id', billItemId)
  update = item.fulfillment_status
    ? update.eq('fulfillment_status', item.fulfillment_status)
    : update.is('fulfillment_status', null)

  const { data: updated, error } = await update.select('id')
  if (error) {
    console.error('[advanceFulfillment] update error:', error)
    return { ok: false, reason: 'update_failed', status: item.fulfillment_status as FulfillmentStatus | null }
  }
  if (!updated || updated.length === 0) {
    return { ok: false, reason: 'state_changed', status: null }
  }

  await logPaymentEvent({
    entityType: 'bill_item',
    entityId: billItemId,
    eventType: `fulfillment_${next}`,
    fromStatus: item.fulfillment_status,
    toStatus: next,
    actorType: 'user',
    actorId,
    payload: { billId: item.bill_id, orderId: item.payment_order_id, role: isSeller ? 'seller' : 'buyer' },
  })

  return { ok: true, status: next }
}
