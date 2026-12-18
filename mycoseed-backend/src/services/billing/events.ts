import { supabase } from '../supabase'

// ===============================================================
// 账单域状态变更审计（PRD §9 payment_events）
// 审计失败不影响主流程，只记日志
// ===============================================================

export type PaymentEventEntityType =
  | 'bill'
  | 'bill_item'
  | 'payment_order'
  | 'payment_split'
  | 'payment_split_transaction'
  | 'refund_order'
  | 'fee_accrual'
  | 'settlement_batch'

export interface PaymentEventInput {
  entityType: PaymentEventEntityType
  entityId: string
  eventType: string
  fromStatus?: string | null
  toStatus?: string | null
  actorType?: 'system' | 'user' | 'admin'
  actorId?: string | null
  payload?: Record<string, unknown>
}

export async function logPaymentEvent(input: PaymentEventInput): Promise<void> {
  const { error } = await supabase.from('payment_events').insert({
    entity_type: input.entityType,
    entity_id: input.entityId,
    event_type: input.eventType,
    from_status: input.fromStatus ?? null,
    to_status: input.toStatus ?? null,
    actor_type: input.actorType ?? 'system',
    actor_id: input.actorId ?? null,
    payload: input.payload ?? {},
  })
  if (error) console.error('[logPaymentEvent] insert error:', error)
}
