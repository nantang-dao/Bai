import { supabase } from '../supabase'
import { logPaymentEvent } from './events'
import { enqueueAnomaly } from './anomalies'

// ===============================================================
// 级联规则（PRD §10.5）：split 状态 → order 状态 → bill 状态
//
// 说明：order/bill 的 status 枚举里没有 'frozen'（P0 已冻结，不加枚举），
// 因此「冻结」的落地方式是：不推进状态 + 写 critical 异常 + 留审计。
// 所有推进只允许「向前」，不回退；终态（refunded/expired/cancelled）不再推进。
// ===============================================================

const ORDER_RANK: Record<string, number> = {
  created: 0,
  awaiting: 1,
  confirming: 2,
  partially_confirmed: 3,
  confirmed: 4,
}

const BILL_RANK: Record<string, number> = {
  open: 0,
  checkout: 1,
  confirming: 2,
  partially_paid: 3,
  paid: 4,
}

const ORDER_TERMINAL = new Set(['confirmed', 'refunded', 'expired', 'cancelled'])
const BILL_TERMINAL = new Set(['paid', 'refunding', 'refunded', 'cancelled', 'expired'])

export interface CascadeResult {
  orderStatus: string
  billStatus: string
  frozen: boolean
}

interface SplitRow {
  status: string
  payment_order_id: string
}

/** 由一组 split 状态推导 order 状态；返回 null 表示不推进 */
function deriveOrderStatus(splits: SplitRow[]): string | null {
  if (splits.length === 0) return null
  const confirmed = splits.filter((s) => s.status === 'confirmed').length
  const detected = splits.filter((s) => s.status === 'detected').length

  if (confirmed === splits.length) return 'confirmed'
  if (detected > 0) return 'confirming'
  if (confirmed > 0) return 'partially_confirmed'
  return null
}

/** 由整单 split 状态推导 bill 状态；返回 null 表示不推进 */
function deriveBillStatus(splits: SplitRow[]): string | null {
  if (splits.length === 0) return null
  const confirmed = splits.filter((s) => s.status === 'confirmed').length
  const detected = splits.filter((s) => s.status === 'detected').length

  if (confirmed === splits.length) return 'paid'
  if (detected > 0) return 'confirming'
  if (confirmed > 0) return 'partially_paid'
  return null
}

/**
 * 按 PRD §10.5 级联更新 order 与 bill 状态。
 * 传入的 orderId 为本次对账涉及的支付单。
 */
export async function cascadeOrderAndBill(orderId: string): Promise<CascadeResult | null> {
  const { data: order, error: orderError } = await supabase
    .from('payment_orders')
    .select('id, bill_id, status')
    .eq('id', orderId)
    .maybeSingle()

  if (orderError || !order) {
    console.error('[cascadeOrderAndBill] order not found:', orderId, orderError)
    return null
  }

  const { data: bill } = await supabase
    .from('bills')
    .select('id, status')
    .eq('id', order.bill_id)
    .maybeSingle()

  const { data: splits } = await supabase
    .from('payment_splits')
    .select('status, payment_order_id')
    .eq('payment_order_id', orderId)

  const orderSplits = (splits ?? []) as SplitRow[]
  const frozen = orderSplits.some((s) => s.status === 'reorged')

  let orderStatus = order.status as string
  let billStatus = (bill?.status as string) ?? ''

  // 任一 split reorged → 冻结：不推进 order/bill，仅入队
  if (frozen) {
    await enqueueAnomaly({
      entityType: 'payment_order',
      entityId: orderId,
      reason: 'reorged',
      severity: 'critical',
      detail: { orderStatus: order.status, billStatus: bill?.status ?? null },
    })
    if (bill?.id) {
      await enqueueAnomaly({
        entityType: 'bill',
        entityId: bill.id as string,
        reason: 'reorged',
        severity: 'critical',
        detail: { orderId },
      })
    }
    return { orderStatus, billStatus, frozen: true }
  }

  // --- order ---
  if (!ORDER_TERMINAL.has(orderStatus)) {
    const next = deriveOrderStatus(orderSplits)
    if (next && (ORDER_RANK[next] ?? -1) > (ORDER_RANK[orderStatus] ?? -1)) {
      const { error } = await supabase
        .from('payment_orders')
        .update({ status: next })
        .eq('id', orderId)
      if (!error) {
        await logPaymentEvent({
          entityType: 'payment_order',
          entityId: orderId,
          eventType: 'status_cascade',
          fromStatus: orderStatus,
          toStatus: next,
          payload: { splits: orderSplits.map((s) => s.status) },
        })
        orderStatus = next
      }
    }
  }

  // --- bill（按整单所有 split 推导）---
  if (bill?.id && !BILL_TERMINAL.has(billStatus)) {
    const { data: billOrders } = await supabase
      .from('payment_orders')
      .select('id')
      .eq('bill_id', bill.id)
    const orderIds = (billOrders ?? []).map((o) => o.id as string)

    let billSplits: SplitRow[] = []
    if (orderIds.length > 0) {
      const { data: allSplits } = await supabase
        .from('payment_splits')
        .select('status, payment_order_id')
        .in('payment_order_id', orderIds)
      billSplits = (allSplits ?? []) as SplitRow[]
    }

    const nextBill = deriveBillStatus(billSplits)
    if (nextBill && (BILL_RANK[nextBill] ?? -1) > (BILL_RANK[billStatus] ?? -1)) {
      const { error } = await supabase.from('bills').update({ status: nextBill }).eq('id', bill.id)
      if (!error) {
        await logPaymentEvent({
          entityType: 'bill',
          entityId: bill.id as string,
          eventType: 'status_cascade',
          fromStatus: billStatus,
          toStatus: nextBill,
          payload: { splits: billSplits.map((s) => s.status) },
        })
        billStatus = nextBill
      }
    }
  }

  return { orderStatus, billStatus, frozen: false }
}
