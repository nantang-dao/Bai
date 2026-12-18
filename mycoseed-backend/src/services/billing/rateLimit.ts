// ===============================================================
// verify 接口限流（PRD §4：防伪造回跳打爆链查询）
//
// 进程内滑动窗口即可满足单实例部署；多实例下为近似限流（够用即可）。
// 键由调用方给出（如 verify:<userId>:<orderId>）。
// ===============================================================

const buckets = new Map<string, number[]>()

/** 桶数量上限，超过则触发一次全量清理，避免内存无限增长 */
const MAX_BUCKETS = 10000

export interface RateLimitResult {
  allowed: boolean
  /** 被限流时建议的重试等待（毫秒） */
  retryAfterMs: number
}

function prune(now: number, windowMs: number): void {
  const cutoff = now - windowMs
  for (const [key, hits] of buckets) {
    const kept = hits.filter((t) => t > cutoff)
    if (kept.length === 0) buckets.delete(key)
    else buckets.set(key, kept)
  }
}

export function checkRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now()
  const cutoff = now - windowMs

  const hits = (buckets.get(key) ?? []).filter((t) => t > cutoff)

  if (hits.length >= limit) {
    buckets.set(key, hits)
    const retryAfterMs = windowMs - (now - hits[0])
    return { allowed: false, retryAfterMs: Math.max(0, retryAfterMs) }
  }

  hits.push(now)
  buckets.set(key, hits)

  if (buckets.size > MAX_BUCKETS) prune(now, windowMs)

  return { allowed: true, retryAfterMs: 0 }
}

/** verify 限流默认参数：每键 30 次 / 分钟 */
export const VERIFY_RATE_LIMIT = 30
export const VERIFY_RATE_WINDOW_MS = 60 * 1000
