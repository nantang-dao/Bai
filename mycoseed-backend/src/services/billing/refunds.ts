import { supabase } from '../supabase'
import { logPaymentEvent } from './events'
import { BillingError, getOwnedBill } from './bills'

// ===============================================================
// 退款（PRD §12.7、§16.1、§18.15）
//
// 链上不可逆：direct 下平台仅协调不垫付；本模块只做「退款单 + 状态机 + 防重复」，
// 链上退款执行与 tx 锚点验证在人工/后续阶段完成。
// 费用冲销（fee_accruals.kind='reversal'）随退款完成处理，见 §6.4。
// ===============================================================

export interface RefundRequestInput {
  /** 指定支付单；缺省对该账单所有已确认支付单发起 */
  orderId?: string
  reason?: string
  evidence?: Record<string, unknown>
}

export interface RefundItem {
  id: string
  orderId: string
  amount: string
}

export interface RefundRequestResult {
  ok: boolean
  reason?: string
  refunds: RefundItem[]
}

/** 活动取消特例：escrow_split 下退款额 = 买家实付 − 平台费（社区费照退，PRD §6.4） */
function refundableAmount(order: { scope: string; amount: string; fee_snapshot: unknown }, mode: string): bigint {
  const gross = BigInt(String(order.amount ?? '0'))
  if (mode !== 'escrow_split' || order.scope !== 'event') return gross

  const snap = (order.fee_snapshot ?? {}) as { platform_fee?: string }
  const platformFee = BigInt(String(snap.platform_fee ?? '0'))
  const refund = gross - platformFee
  return refund > 0n ? refund : 0n
}

export async function requestRefund(
  billId: string,
  buyerId: string,
  input: RefundRequestInput = {}
): Promise<RefundRequestResult> {
  const bill = await getOwnedBill(billId, buyerId)

  let query = supabase
    .from('payment_orders')
    .select('id, scope, amount, fee_snapshot, status')
    .eq('bill_id', billId)
    .in('status', ['confirmed', 'partially_confirmed'])
  if (input.orderId) query = query.eq('id', input.orderId)

  const { data: orders } = await query
  if (!orders || orders.length === 0) {
    return { ok: false, reason: 'no_paid_order', refunds: [] }
  }

  const refunds: RefundItem[] = []

  for (const order of orders) {
    const orderId = String(order.id)

    // 防重复：同一支付单同时只允许一条未终结的退款单
    const { data: existing } = await supabase
      .from('refund_orders')
      .select('id')
      .eq('payment_order_id', orderId)
      .in('status', ['requested', 'approved', 'processing', 'completed'])
      .maybeSingle()
    if (existing) continue

    const amount = refundableAmount(order, bill.payment_mode_snapshot).toString()

    const { data: created, error } = await supabase
      .from('refund_orders')
      .insert({
        bill_id: billId,
        payment_order_id: orderId,
        amount,
        reason: input.reason ?? '',
        status: 'requested',
        evidence: input.evidence ?? null,
      })
      .select('id')
      .single()

    if (error || !created) {
      console.error('[requestRefund] insert error:', error)
      continue
    }

    refunds.push({ id: String(created.id), orderId, amount })
    await logPaymentEvent({
      entityType: 'refund_order',
      entityId: String(created.id),
      eventType: 'requested',
      toStatus: 'requested',
      actorType: 'user',
      actorId: buyerId,
      payload: { billId, orderId, amount, reason: input.reason ?? '' },
    })
  }

  if (refunds.length === 0) {
    return { ok: false, reason: 'refund_already_requested', refunds: [] }
  }
  return { ok: true, refunds }
}

/** 退款单推进（超管/系统；写审计） */
export async function advanceRefund(
  refundId: string,
  next: 'approved' | 'rejected' | 'processing' | 'completed' | 'failed',
  operatorId: string | null,
  note = ''
): Promise<void> {
  const { data: refund } = await supabase
    .from('refund_orders')
    .select('id, status')
    .eq('id', refundId)
    .maybeSingle()
  if (!refund) throw new BillingError('refund_not_found', '退款单不存在')

  const { error } = await supabase
    .from('refund_orders')
    .update({ status: next, operator: operatorId })
    .eq('id', refundId)
  if (error) throw new BillingError('refund_update_failed', '退款单更新失败')

  await logPaymentEvent({
    entityType: 'refund_order',
    entityId: refundId,
    eventType: `refund_${next}`,
    fromStatus: String(refund.status),
    toStatus: next,
    actorType: operatorId ? 'admin' : 'system',
    actorId: operatorId,
    payload: { note },
  })
}
