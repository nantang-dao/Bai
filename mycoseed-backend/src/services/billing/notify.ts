import { supabase } from '../supabase'

// ===============================================================
// 账单域通知（PRD §10.8：买卖双方）
// 复用现有 notifications 表（category 枚举里没有 billing，用 community 归口）
// ===============================================================

/** 收款确认：通知买家与收款方 */
export async function notifyPaymentConfirmed(orderId: string): Promise<void> {
  const { data: order } = await supabase
    .from('payment_orders')
    .select('id, buyer_id, payee_user_id, bill_id, scope, amount_text:amount::text')
    .eq('id', orderId)
    .maybeSingle()

  if (!order) return

  let communityId: string | null = null
  if (order.bill_id) {
    const { data: bill } = await supabase
      .from('bills')
      .select('community_id')
      .eq('id', order.bill_id)
      .maybeSingle()
    communityId = (bill?.community_id as string) ?? null
  }

  const scopeLabel =
    order.scope === 'marketplace' ? '商城' : order.scope === 'event' ? '活动' : '任务'
  const amount = String((order as unknown as { amount_text: string }).amount_text ?? '0')

  const userIds = Array.from(
    new Set([order.buyer_id, order.payee_user_id].filter((v): v is string => !!v))
  )
  if (userIds.length === 0) return

  const rows = userIds.map((userId) => ({
    user_id: userId,
    community_id: communityId,
    category: 'community',
    type: 'billing_payment_confirmed',
    title: `${scopeLabel}付款已确认`,
    body: '链上转账已确认，订单已入账',
    data: { orderId, billId: order.bill_id, amount, scope: order.scope },
    dedupe_key: `billing:confirmed:${orderId}:${userId}`,
  }))

  const { error } = await supabase
    .from('notifications')
    .upsert(rows, { onConflict: 'user_id,dedupe_key' })
  if (error) console.error('[notifyPaymentConfirmed] upsert error:', error)
}
