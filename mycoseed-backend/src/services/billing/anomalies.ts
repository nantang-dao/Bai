import { supabase } from '../supabase'

// ===============================================================
// 对账异常队列（PRD §10.2 / §10.3 / §10.6）
// 同一 (entity_type, entity_id, reason) 同时只保留一条 open，保证重复对账幂等
// ===============================================================

export type AnomalyEntityType =
  | 'payment_split'
  | 'payment_split_transaction'
  | 'payment_order'
  | 'bill'
  | 'refund_order'

export type AnomalyReason =
  | 'underpaid'
  | 'overpaid'
  | 'wrong_token'
  | 'duplicate_paid'
  | 'suspicious'
  | 'remark_missing'
  | 'tx_failed'
  | 'payer_mismatch'
  | 'payer_unbound'
  | 'reorged'
  | 'needs_refund'
  | 'settlement_mismatch'
  | 'reconciliation_mismatch'

export type AnomalySeverity = 'info' | 'warning' | 'critical'

export interface EnqueueAnomalyInput {
  entityType: AnomalyEntityType
  entityId: string
  reason: AnomalyReason
  severity?: AnomalySeverity
  detail?: Record<string, unknown>
}

/** 入队；已存在同因 open 异常则直接返回其 id */
export async function enqueueAnomaly(input: EnqueueAnomalyInput): Promise<string | null> {
  const { entityType, entityId, reason, severity = 'warning', detail = {} } = input

  const { data: existing } = await supabase
    .from('payment_anomalies')
    .select('id')
    .eq('entity_type', entityType)
    .eq('entity_id', entityId)
    .eq('reason', reason)
    .eq('status', 'open')
    .maybeSingle()

  if (existing?.id) return existing.id as string

  const { data, error } = await supabase
    .from('payment_anomalies')
    .insert({
      entity_type: entityType,
      entity_id: entityId,
      reason,
      severity,
      detail,
      status: 'open',
    })
    .select('id')
    .single()

  if (error) {
    // 并发下唯一索引冲突：回查一次
    const { data: again } = await supabase
      .from('payment_anomalies')
      .select('id')
      .eq('entity_type', entityType)
      .eq('entity_id', entityId)
      .eq('reason', reason)
      .eq('status', 'open')
      .maybeSingle()
    if (again?.id) return again.id as string
    console.error('[enqueueAnomaly] insert error:', error)
    return null
  }

  return data.id as string
}

/** 异常消除（如少付后补足、人工复核通过） */
export async function resolveAnomaly(
  entityType: AnomalyEntityType,
  entityId: string,
  reason: AnomalyReason,
  note = ''
): Promise<void> {
  const { error } = await supabase
    .from('payment_anomalies')
    .update({
      status: 'resolved',
      resolution_note: note,
      resolved_at: new Date().toISOString(),
    })
    .eq('entity_type', entityType)
    .eq('entity_id', entityId)
    .eq('reason', reason)
    .eq('status', 'open')

  if (error) console.error('[resolveAnomaly] update error:', error)
}
