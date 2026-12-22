import { supabase } from '../supabase'
import { isChainSupported } from './chain'
import { verifyPaymentSplit } from './verifyPaymentSplit'
import { recheckRecentTransactions } from './reorg'
import { expireStaleReservations } from './reservations'
import { indexAllContractEvents } from './contractEvents'
import { runMonthlySettlement } from './settlement'
import { runDailyReconciliation } from './reconcile'

// ===============================================================
// 账单域定时任务（PRD §17 P5 / P7、§18.18）
//
// 六项：
//   ① 定时兜底扫链：回跳/前端轮询都失效时，仍能把 awaiting/detected 的
//      split 推进到 confirmed（验收标准 #1 的兜底）。
//   ② reorg 复查：按 reorg_checks 复查最近 N 块（§10.6）。
//   ③ 过期预占回收：expire_stale_reservations（§7.3）。
//   ④ 托管合约事件索引与对账（§5.4、附录 B）：Payout/Refund/SettlementWithdrawn。
//   ⑤ 月结（§6.4）：fee_accruals → settlement_batches（上一自然月）。
//   ⑥ 每日对平（§18.18）：账单金额四段等式，不平入异常队列。
//
// 无外部依赖（不用 cron 库）：进程内 setInterval + 单飞标志防重入。
// 任一任务异常只记日志，不抛出、不影响 HTTP 服务。
// ===============================================================

const INTERVAL_POLL_MS = Number(process.env.BILLING_POLL_INTERVAL_MS ?? 30_000)
const INTERVAL_REORG_MS = Number(process.env.BILLING_REORG_INTERVAL_MS ?? 300_000)
const INTERVAL_EXPIRE_MS = Number(process.env.BILLING_EXPIRE_INTERVAL_MS ?? 300_000)
const INTERVAL_ESCROW_MS = Number(process.env.BILLING_ESCROW_INTERVAL_MS ?? 60_000)
const INTERVAL_SETTLE_MS = Number(process.env.BILLING_SETTLE_INTERVAL_MS ?? 3_600_000)
const INTERVAL_RECONCILE_MS = Number(process.env.BILLING_RECONCILE_INTERVAL_MS ?? 86_400_000)
const POLL_BATCH = Number(process.env.BILLING_POLL_BATCH ?? 50)

/** 终态订单：其 split 无需再扫链 */
const TERMINAL_ORDER_STATUSES = ['confirmed', 'cancelled', 'expired', 'refunded', 'reorged']

export interface PollPendingResult {
  checked: number
  advanced: number
}

interface PendingSplitRow {
  id: string
  status: string
  chain_id: number
  payment_orders?: { status?: string } | null
}

/** ① 定时兜底：扫 awaiting / detected 的 split */
export async function pollPendingSplits(limit = POLL_BATCH): Promise<PollPendingResult> {
  const { data, error } = await supabase
    .from('payment_splits')
    .select('id, status, chain_id, payment_orders ( status )')
    .in('status', ['awaiting', 'detected'])
    .order('created_at', { ascending: true })
    .limit(limit)

  if (error) {
    console.error('[pollPendingSplits] query error:', error)
    return { checked: 0, advanced: 0 }
  }

  const result: PollPendingResult = { checked: 0, advanced: 0 }

  for (const row of (data ?? []) as unknown as PendingSplitRow[]) {
    const orderStatus = String(row.payment_orders?.status ?? '')
    if (TERMINAL_ORDER_STATUSES.includes(orderStatus)) continue
    if (!isChainSupported(Number(row.chain_id))) continue

    result.checked += 1
    try {
      const verified = await verifyPaymentSplit(row.id)
      if (verified.status !== row.status) result.advanced += 1
    } catch (e) {
      console.error('[pollPendingSplits] verify error:', row.id, e)
    }
  }

  return result
}

/** ② reorg 复查：覆盖已配置确认参数的链 */
export async function runReorgChecks(): Promise<number[]> {
  const { data, error } = await supabase.from('chain_confirmation_config').select('chain_id')
  if (error) {
    console.error('[runReorgChecks] query error:', error)
    return []
  }

  const chainIds = (data ?? [])
    .map((r) => Number(r.chain_id))
    .filter((id) => Number.isFinite(id) && isChainSupported(id))

  const done: number[] = []
  for (const chainId of chainIds) {
    try {
      await recheckRecentTransactions(chainId)
      done.push(chainId)
    } catch (e) {
      console.error('[runReorgChecks] error:', chainId, e)
    }
  }
  return done
}

/** ③ 过期预占回收 */
export async function runExpireReservations(): Promise<void> {
  try {
    await expireStaleReservations()
  } catch (e) {
    console.error('[runExpireReservations] error:', e)
  }
}

/** ④ 托管合约事件索引与对账（合约地址未配置时内部直接返回） */
export async function runContractEventIndex(): Promise<void> {
  try {
    await indexAllContractEvents()
  } catch (e) {
    console.error('[runContractEventIndex] error:', e)
  }
}

/** ⑤ 月结：上一自然月的计提凭证汇总成结算批次 */
export async function runSettlementJob(): Promise<void> {
  try {
    await runMonthlySettlement()
  } catch (e) {
    console.error('[runSettlementJob] error:', e)
  }
}

/** ⑥ 每日对平：账单金额四段等式，不平入异常队列（§18.18） */
export async function runReconciliationJob(): Promise<void> {
  try {
    await runDailyReconciliation()
  } catch (e) {
    console.error('[runReconciliationJob] error:', e)
  }
}

interface Job {
  name: string
  intervalMs: number
  running: boolean
  timer: NodeJS.Timeout | null
  run: () => Promise<unknown>
}

let jobs: Job[] = []

function makeJob(name: string, intervalMs: number, run: () => Promise<unknown>): Job {
  return { name, intervalMs, running: false, timer: null, run }
}

function tick(job: Job): void {
  if (job.running) return
  job.running = true
  void Promise.resolve()
    .then(job.run)
    .catch((e) => console.error(`[billingScheduler] ${job.name} error:`, e))
    .finally(() => {
      job.running = false
    })
}

/** 启动定时任务（index.ts 在 listen 后调用；重复调用安全） */
export function startBillingScheduler(): void {
  if (jobs.length > 0) return
  if (String(process.env.BILLING_SCHEDULER_ENABLED ?? 'true') === 'false') {
    console.log('⏸️  账单定时任务已禁用（BILLING_SCHEDULER_ENABLED=false）')
    return
  }

  jobs = [
    makeJob('pollPendingSplits', INTERVAL_POLL_MS, () => pollPendingSplits()),
    makeJob('reorgChecks', INTERVAL_REORG_MS, () => runReorgChecks()),
    makeJob('expireReservations', INTERVAL_EXPIRE_MS, () => runExpireReservations()),
    makeJob('contractEventIndex', INTERVAL_ESCROW_MS, () => runContractEventIndex()),
    makeJob('monthlySettlement', INTERVAL_SETTLE_MS, () => runSettlementJob()),
    makeJob('dailyReconciliation', INTERVAL_RECONCILE_MS, () => runReconciliationJob()),
  ]

  for (const job of jobs) {
    job.timer = setInterval(() => tick(job), job.intervalMs)
    // 不阻塞进程退出
    job.timer.unref?.()
    console.log(`⏱️  账单定时任务已启动：${job.name} 每 ${Math.round(job.intervalMs / 1000)}s`)
  }
}

export function stopBillingScheduler(): void {
  for (const job of jobs) {
    if (job.timer) clearInterval(job.timer)
    job.timer = null
  }
  jobs = []
}
