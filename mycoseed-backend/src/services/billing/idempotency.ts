import { supabase } from '../supabase'

// ===============================================================
// 幂等键（PRD §4 API 安全基线、§13.3 Stripe 借鉴）
//
// checkout / verify / refund / retry 支持 Idempotency-Key：
//   1. 首次请求 insert(in_progress) 成功 → 执行业务
//   2. 并发同键 → 撞 UNIQUE → 回查：in_progress 返回冲突；completed 回放 response_body
//   3. 业务失败 → 删除行（允许客户端重试）
// 绑定 (idempotency_key, user_id, endpoint)，见 034 idempotency_keys。
// ===============================================================

const TTL_HOURS = Number(process.env.BILLING_IDEMPOTENCY_TTL_HOURS ?? 24)

export interface BeginIdempotentResult {
  /** true 表示可以执行（已占锁） */
  ok: boolean
  /** 已完成过：回放该响应体 */
  replay?: unknown
  /** 同键请求正在处理中 */
  conflict?: boolean
}

export async function beginIdempotent(
  userId: string,
  endpoint: string,
  key: string,
  requestHash?: string
): Promise<BeginIdempotentResult> {
  const expiresAt = new Date(Date.now() + TTL_HOURS * 60 * 60 * 1000).toISOString()

  const { error } = await supabase.from('idempotency_keys').insert({
    idempotency_key: key,
    user_id: userId,
    endpoint,
    request_hash: requestHash ?? null,
    status: 'in_progress',
    expires_at: expiresAt,
  })

  if (!error) return { ok: true }

  const { data: existing } = await supabase
    .from('idempotency_keys')
    .select('status, response_body')
    .eq('idempotency_key', key)
    .eq('user_id', userId)
    .eq('endpoint', endpoint)
    .maybeSingle()

  // 插入失败但查不到行（非唯一冲突的异常）：放行，避免阻塞业务
  if (!existing) return { ok: true }
  if (existing.status === 'completed') return { ok: false, replay: existing.response_body }
  return { ok: false, conflict: true }
}

/** 业务成功：落响应体并置 completed（此后同键回放） */
export async function completeIdempotent(
  userId: string,
  endpoint: string,
  key: string,
  body: unknown
): Promise<void> {
  const { error } = await supabase
    .from('idempotency_keys')
    .update({ status: 'completed', response_body: body as Record<string, unknown> })
    .eq('idempotency_key', key)
    .eq('user_id', userId)
    .eq('endpoint', endpoint)
  if (error) console.error('[completeIdempotent] update error:', error)
}

/** 业务失败：删除占位行，允许客户端换键或重试 */
export async function abortIdempotent(userId: string, endpoint: string, key: string): Promise<void> {
  const { error } = await supabase
    .from('idempotency_keys')
    .delete()
    .eq('idempotency_key', key)
    .eq('user_id', userId)
    .eq('endpoint', endpoint)
    .eq('status', 'in_progress')
  if (error) console.error('[abortIdempotent] delete error:', error)
}
