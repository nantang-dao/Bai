import { supabase } from '../supabase'
import { chainNameOf } from './chain'
import { ZERO_UUID } from './constants'
import { confirmItem } from './reservations'
import { accrueFeesForOrder } from './fees'

// ===============================================================
// confirmed 之后的不可逆副作用（PRD §10.7）
// 只在 split 由「非 confirmed」跃迁到 confirmed 时执行一次
// ===============================================================

/**
 * 库存/名额：预占转已售（reserved_count--、sold_count++）。
 * 走 038 的原子函数（PRD §7.2），避免读改写竞态导致计数错乱。
 */
async function confirmReservations(billItemId: string): Promise<void> {
  const result = await confirmItem(billItemId)
  if (!result.ok) {
    console.error('[confirmReservations] confirm_reservation failed:', billItemId, result.reason)
  }
}

/**
 * 商城：确认收款后自动下架（PRD §7.2「可售归零 → 可售项 sold」）。
 * 逐个规格重算可售量 = stock − reserved_count − sold_count；
 * 任一规格不限量（stock IS NULL）则不视为售罄。
 * 同时补记 buyer_id，供买家评价流程使用。
 */
async function markListingSoldOut(listingId: string, buyerId: string | null): Promise<void> {
  const { data: variants } = await supabase
    .from('listing_variants')
    .select('stock, reserved_count, sold_count')
    .eq('listing_id', listingId)

  if (!variants?.length) return

  let sellable = 0
  for (const v of variants) {
    if (v.stock == null) return // 不限量 → 永不下架
    sellable += Number(v.stock) - Number(v.reserved_count ?? 0) - Number(v.sold_count ?? 0)
  }
  if (sellable > 0) return

  const patch: Record<string, unknown> = { status: 'sold', sold_at: new Date().toISOString() }
  if (buyerId) patch.buyer_id = buyerId

  const { error } = await supabase
    .from('community_marketplace_listings')
    .update(patch)
    .eq('id', listingId)
    .in('status', ['active', 'locked'])
  if (error) console.error('[markListingSoldOut] update error:', error)
}

/**
 * 活动：确认收款后自动生成报名凭证（PRD §13.1 第 8 步、§14 移除手工确认）。
 * 报名凭证的付款态由链上对账写入，不再靠人工/交易累加判断。
 */
async function markParticipationPaid(
  billItemId: string,
  occurrenceId: string,
  variantId: string,
  buyerId: string | null
): Promise<void> {
  if (!buyerId) return

  // 票种 → 旧子选项（P6 迁移映射，PRD §7.4）
  let optionId: string | null = null
  if (variantId && variantId !== ZERO_UUID) {
    const { data: ticket } = await supabase
      .from('event_ticket_types')
      .select('source_option_id')
      .eq('id', variantId)
      .maybeSingle()
    optionId = ticket?.source_option_id ? String(ticket.source_option_id) : null
  }

  const { error } = await supabase.from('community_event_participations').upsert(
    {
      occurrence_id: occurrenceId,
      user_id: buyerId,
      option_id: optionId,
      status: 'registered',
      payment_status: 'paid',
      paid_at: new Date().toISOString(),
      bill_item_id: billItemId,
    },
    { onConflict: 'occurrence_id,user_id' }
  )
  if (error) console.error('[markParticipationPaid] upsert error:', error)
}

/**
 * 任务赏金入金确认（PRD §5.4、§14）：托管状态 none → funded。
 * ref_id = task_info.id（托管单元），同时记下入金支付单与托管总额，
 * 供验收通过后的放款 / 剩余退回计算（escrow.ts）。
 */
async function fundTaskEscrow(taskId: string, orderId: string, amount: string): Promise<void> {
  const { error } = await supabase
    .from('task_info')
    .update({
      escrow_status: 'funded',
      escrow_funded_at: new Date().toISOString(),
      escrow_amount: amount,
      escrow_payment_order_id: orderId,
    })
    .eq('id', taskId)
    .eq('escrow_status', 'none')
  if (error) console.error('[fundTaskEscrow] update error:', error)
}

/**
 * 副作用分发（PRD §13.1 第 8 步）：
 * - 库存/名额：预占转已售
 * - 商城：售罄自动下架
 * - 活动：自动生成报名凭证（付款态 = paid）
 * - 任务：质押托管（P7）
 * - escrow_split 且费率 > 0：写费用计提凭证
 */
export async function applyConfirmedSideEffects(orderId: string): Promise<void> {
  const { data: order } = await supabase
    .from('payment_orders')
    .select('bill_id, buyer_id')
    .eq('id', orderId)
    .maybeSingle()

  const buyerId = order?.buyer_id ? String(order.buyer_id) : null

  const { data: items } = await supabase
    .from('bill_items')
    .select('id, item_type, ref_id, variant_id, amount_text:amount::text')
    .eq('payment_order_id', orderId)

  for (const item of items ?? []) {
    const itemId = item.id as string
    if (item.item_type === 'task_escrow') {
      const amountText = String((item as unknown as { amount_text: string }).amount_text ?? '0')
      await fundTaskEscrow(item.ref_id as string, orderId, amountText)
      continue
    }

    await confirmReservations(itemId)

    if (item.item_type === 'marketplace_listing') {
      await markListingSoldOut(item.ref_id as string, buyerId)
    } else if (item.item_type === 'event_registration') {
      await markParticipationPaid(itemId, item.ref_id as string, String(item.variant_id ?? ''), buyerId)
    }
  }

  // escrow_split 且费率 > 0：资金已锁进合约 → 写费用计提凭证（PRD §6.4）
  if (order?.bill_id) {
    const { data: bill } = await supabase
      .from('bills')
      .select('payment_mode_snapshot')
      .eq('id', order.bill_id)
      .maybeSingle()

    if (bill?.payment_mode_snapshot === 'escrow_split') {
      await accrueFeesForOrder(orderId)
    }
  }
}

/**
 * 把链上转账同步进旧 transactions 表（P0 已为它加了 payment_split_id / bill_id /
 * confirmations / block_hash 列），保证旧页面仍能查到记录。
 */
export async function syncTransactionForSplit(splitId: string): Promise<void> {
  const { data: split } = await supabase
    .from('payment_splits')
    .select('id, payment_order_id, tx_hash, sender_address, to_address, paid_amount_wei, chain_id, status, confirmations')
    .eq('id', splitId)
    .maybeSingle()

  if (!split?.tx_hash) return

  const { data: order } = await supabase
    .from('payment_orders')
    .select('bill_id')
    .eq('id', split.payment_order_id)
    .maybeSingle()

  let currency = 'NT'
  if (order?.bill_id) {
    const { data: bill } = await supabase
      .from('bills')
      .select('currency')
      .eq('id', order.bill_id)
      .maybeSingle()
    if (bill?.currency) currency = bill.currency as string
  }

  const { data: txDetail } = await supabase
    .from('payment_split_transactions')
    .select('block_hash')
    .eq('payment_split_id', splitId)
    .eq('tx_hash', split.tx_hash)
    .limit(1)
    .maybeSingle()

  const payload = {
    tx_hash: split.tx_hash,
    chain: chainNameOf(Number(split.chain_id)),
    sender_address: split.sender_address,
    receiver_address: split.to_address,
    amount: split.paid_amount_wei,
    actual_amount: split.paid_amount_wei,
    currency,
    status: split.status === 'confirmed' ? 'success' : 'pending',
    payment_split_id: split.id,
    bill_id: order?.bill_id ?? null,
    confirmations: split.confirmations ?? 0,
    block_hash: txDetail?.block_hash ?? null,
  }

  const { data: existing } = await supabase
    .from('transactions')
    .select('id')
    .eq('tx_hash', split.tx_hash)
    .eq('payment_split_id', splitId)
    .maybeSingle()

  if (existing?.id) {
    const { error } = await supabase.from('transactions').update(payload).eq('id', existing.id)
    if (error) console.error('[syncTransactionForSplit] update error:', error)
    return
  }

  const { error } = await supabase.from('transactions').insert(payload)
  if (error) console.error('[syncTransactionForSplit] insert error:', error)
}
