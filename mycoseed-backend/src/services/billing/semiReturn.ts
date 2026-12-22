import crypto from 'crypto'
import { supabase } from '../supabase'
import { logPaymentEvent } from './events'
import { verifyPaymentSplit } from './verifyPaymentSplit'
import { isChainSupported } from './chain'

// ===============================================================
// SEMI 回跳处理（PRD §11.2 / §11.3、附录 A.4 / A.5）
//
// 三重触发之①：SEMI 付款页跳回 return_url 时携带结果与签名。
// ★ 回跳参数一律「不信任」：验签 + state 防重放只是辅助提示，
//   最终以链上锚点对账（verifyPaymentSplit）为准。
// ===============================================================

/** state 有效期（分钟）；PRD 未固定数值，运营可通过环境变量调整 */
export const STATE_TTL_MINUTES = Number(process.env.BILLING_SEMI_STATE_TTL_MINUTES ?? 1440)

export type SemiReturnStatus = 'success' | 'failed' | 'cancelled' | 'proposed'

export type SemiReturnReason =
  | 'bad_params'
  | 'bad_signature'
  | 'state_not_found'
  | 'state_expired'
  | 'replayed'
  | 'accepted'

export interface SemiReturnResult {
  ok: boolean
  reason: SemiReturnReason
  status: SemiReturnStatus | null
  /** 对账结果（仅 success 且已触发 verify 时有值） */
  splitStatus?: string
  message: string
}

/** 支持密钥轮换：当前 + 上一版（逗号分隔，PRD §11.3） */
export function getSemiClientSecrets(): string[] {
  return [process.env.SEMI_CLIENT_SECRET, process.env.SEMI_CLIENT_SECRET_PREVIOUS]
    .filter((s): s is string => Boolean(s && s.trim()))
    .flatMap((s) => s.split(','))
    .map((s) => s.trim())
    .filter(Boolean)
}

function hmacHex(secret: string, payload: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex')
}

/** 按 key 升序拼接（除 sig 外）：`k=v&k2=v2` */
function canonicalize(query: Record<string, string>, encode: boolean): string {
  return Object.keys(query)
    .filter((k) => k !== 'sig')
    .sort()
    .map((k) => (encode ? `${encodeURIComponent(k)}=${encodeURIComponent(query[k])}` : `${k}=${query[k]}`))
    .join('&')
}

/**
 * 验签：sig = HMAC_SHA256(client_secret, 除 sig 外按 key 升序拼接的 query)。
 * PRD 未规定拼接时的编码方式，故同时接受「原值」与「URL 编码值」两种规范形式。
 */
export function verifySemiSignature(query: Record<string, string>): boolean {
  const sig = (query.sig ?? '').trim().toLowerCase()
  if (!sig) return false
  const secrets = getSemiClientSecrets()
  if (secrets.length === 0) {
    console.warn('[verifySemiSignature] 未配置 SEMI_CLIENT_SECRET，回跳一律忽略')
    return false
  }
  const candidates = [canonicalize(query, false), canonicalize(query, true)]
  return secrets.some((secret) => candidates.some((c) => hmacHex(secret, c) === sig))
}

interface LinkEventRow {
  entity_id: string
  payload: Record<string, unknown> | null
  created_at: string
}

/** 取该 split 的付款链接记录（含 state / 生成时间） */
async function findLinkEvent(splitId: string, state: string): Promise<LinkEventRow | null> {
  const { data, error } = await supabase
    .from('payment_events')
    .select('entity_id, payload, created_at')
    .eq('entity_type', 'payment_split')
    .eq('entity_id', splitId)
    .eq('event_type', 'payment_link_created')
    .filter('payload->>state', 'eq', state)
    .order('created_at', { ascending: false })
    .limit(1)

  if (error) {
    console.error('[findLinkEvent] query error:', error)
    return null
  }
  const row = (data ?? [])[0] as LinkEventRow | undefined
  return row ?? null
}

/** 该 state 是否已被处理过（防重放，PRD §11.3） */
async function isStateUsed(splitId: string, state: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('payment_events')
    .select('id')
    .eq('entity_type', 'payment_split')
    .eq('entity_id', splitId)
    .eq('event_type', 'semi_return_handled')
    .filter('payload->>state', 'eq', state)
    .limit(1)

  if (error) {
    console.error('[isStateUsed] query error:', error)
    return false
  }
  return (data ?? []).length > 0
}

interface SplitContext {
  chainId: number
  buyerId: string | null
}

async function loadSplitContext(splitId: string): Promise<SplitContext | null> {
  const { data } = await supabase
    .from('payment_splits')
    .select('id, chain_id, payment_orders ( buyer_id )')
    .eq('id', splitId)
    .maybeSingle()

  if (!data) return null
  const order = (data as unknown as { payment_orders?: { buyer_id?: string | null } }).payment_orders
  return { chainId: Number(data.chain_id), buyerId: order?.buyer_id ?? null }
}

/** 地址映射：SEMI 回传的智能账户 → user_wallet_bindings（PRD §11.3） */
async function bindPayerAddress(
  buyerId: string | null,
  chainId: number,
  payerAddress: string,
  semiUserId: string | null
): Promise<void> {
  if (!buyerId || !payerAddress) return
  const now = new Date().toISOString()
  const { error } = await supabase.from('user_wallet_bindings').upsert(
    {
      user_id: buyerId,
      chain_id: chainId,
      payer_address: payerAddress.toLowerCase(),
      semi_user_id: semiUserId,
      verified: true,
      verified_at: now,
    },
    { onConflict: 'user_id,chain_id,payer_address' }
  )
  if (error) console.error('[bindPayerAddress] upsert error:', error)
}

/** 归一化 query（Express 的 query 值可能是数组） */
export function normalizeQuery(raw: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(raw)) {
    if (v === undefined || v === null) continue
    out[k] = Array.isArray(v) ? String(v[0] ?? '') : String(v)
  }
  return out
}

export async function handleSemiReturn(raw: Record<string, unknown>): Promise<SemiReturnResult> {
  const q = normalizeQuery(raw)
  const status = (q.status ?? '') as SemiReturnStatus
  const orderRef = q.order_ref ?? ''
  const state = q.state ?? ''

  if (!orderRef || !state || !['success', 'failed', 'cancelled', 'proposed'].includes(status)) {
    return { ok: false, reason: 'bad_params', status: null, message: '回跳参数不完整' }
  }

  if (!verifySemiSignature(q)) {
    console.warn('[handleSemiReturn] 验签失败，忽略回跳:', { orderRef, status })
    return { ok: false, reason: 'bad_signature', status, message: '签名校验失败，回跳已忽略（以链上为准）' }
  }

  const link = await findLinkEvent(orderRef, state)
  if (!link) {
    return { ok: false, reason: 'state_not_found', status, message: 'state 与订单不匹配，回跳已忽略' }
  }

  const createdAt = new Date(String(link.payload?.created_at ?? link.created_at)).getTime()
  if (Number.isFinite(createdAt) && Date.now() - createdAt > STATE_TTL_MINUTES * 60 * 1000) {
    return { ok: false, reason: 'state_expired', status, message: '回跳已过期，请以账单状态为准' }
  }

  const already = await isStateUsed(orderRef, state)
  if (already) {
    return { ok: true, reason: 'replayed', status, message: '该回跳已处理过，无需重复处理' }
  }

  await logPaymentEvent({
    entityType: 'payment_split',
    entityId: orderRef,
    eventType: 'semi_return_received',
    toStatus: status,
    payload: {
      state,
      status,
      txHash: q.tx_hash ?? null,
      chainId: q.chain_id ?? null,
      payerAddress: q.payer_address ?? null,
      semiUserId: q.semi_user_id ?? null,
      proposalId: q.proposal_id ?? null,
      error: q.error ?? null,
    },
  })

  let splitStatus: string | undefined

  if (status === 'success') {
    const ctx = await loadSplitContext(orderRef)
    const chainId = Number(q.chain_id) || ctx?.chainId || 0
    if (ctx && chainId && isChainSupported(chainId)) {
      await bindPayerAddress(ctx.buyerId, chainId, q.payer_address ?? '', q.semi_user_id ?? null)
      try {
        // 回跳 tx_hash 仅作兜底，最终以锚点对账为准（PRD §11.4）
        const verified = await verifyPaymentSplit(orderRef, { txHash: q.tx_hash || undefined })
        splitStatus = verified.status
      } catch (e) {
        console.error('[handleSemiReturn] verify error:', e)
      }
    }
  }

  await logPaymentEvent({
    entityType: 'payment_split',
    entityId: orderRef,
    eventType: 'semi_return_handled',
    toStatus: status,
    payload: { state, status, splitStatus: splitStatus ?? null, handled_at: new Date().toISOString() },
  })

  return { ok: true, reason: 'accepted', status, splitStatus, message: '回跳已接收，正在与链上核对' }
}

/** 回跳落地页（SEMI 在新窗口打开付款页，回跳后自动关窗） */
export function renderReturnPage(result: SemiReturnResult): string {
  const title = result.ok ? '付款结果已接收' : '回跳未处理'
  const color = result.ok ? '#16a34a' : '#dc2626'
  const statusText = result.status ? `SEMI 返回状态：${result.status}` : ''
  const splitText = result.splitStatus ? `对账状态：${result.splitStatus}` : ''
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<style>
  body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center;
         font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",sans-serif;
         background:#f8fafc; color:#0f172a; }
  .card { max-width:22rem; padding:2rem; text-align:center; background:#fff; border-radius:1rem;
          box-shadow:0 10px 30px rgba(15,23,42,.08); }
  h1 { font-size:1.125rem; margin:0 0 .75rem; color:${color}; }
  p { font-size:.875rem; margin:.25rem 0; color:#475569; }
  .hint { margin-top:1rem; font-size:.75rem; color:#94a3b8; }
</style>
</head>
<body>
  <div class="card">
    <h1>${title}</h1>
    <p>${result.message}</p>
    ${statusText ? `<p>${statusText}</p>` : ''}
    ${splitText ? `<p>${splitText}</p>` : ''}
    <p class="hint">本窗口将自动关闭，最终结果请以账单页为准。</p>
  </div>
  <script>setTimeout(function(){ window.close() }, 2000)</script>
</body>
</html>`
}
