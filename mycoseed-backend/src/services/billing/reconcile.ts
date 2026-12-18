import { supabase } from '../supabase'
import { enqueueAnomaly } from './anomalies'

// ===============================================================
// 每日对平（PRD §18.18）
//
//   账单标价合计 = Σ 支付单标价（fee_snapshot.net_amount）
//   买家应付合计 = Σ 支付单金额（payment_orders.amount）
//               = Σ 入金 split 金额
//               = Σ 链上转账明细金额
//
// ★ 金额口径（PRD §6.1，务必区分）：
//     bills.total_amount          = Σ bill_items.amount = **标价合计**（不含上浮费用）
//     payment_orders.amount       = 买家**实际应付**（gross）
//     fee_snapshot.net_amount     = 该支付单的标价（payee_bears 下 net = gross）
//   `payer_gross_up`（任务赏金）下 gross = net + 费用，故「账单 = 支付单」只能用
//   net 比对，用 gross 会必然误报。
// ★ 入金 split 按模式取（PRD §5.2）：
//     direct       → role=payout（买家 → 卖家）
//     escrow_split → role=escrow_in（付款方 → 合约）
//   合约内部的 payout / refund 是合约余额的派生转账，不属于账单入金，
//   若一并计入会让 escrow_split 账单必然「不平」。
// ★ 只对**已进入结算且未终结**的账单做校验：终结态（cancelled / refunded /
//   expired）的条目会被重算、金额本就允许发散，强行对平会误报。
// ★ 金额一律 BigInt + 最小单位整数字符串，禁止 Number 参与换算（PRD §11.5）。
// ===============================================================

/** 参与对平的账单状态：已进入结算，且尚未进入终结态 */
const RECONCILABLE_BILL_STATUSES = ['checkout', 'confirming', 'partially_paid', 'paid']

/** 仅 bill.status = paid（入金全部确认）时才校验「split = 链上转账」这一段 */
const TX_CHECKABLE_BILL_STATUS = 'paid'

const PAGE_SIZE = Number(process.env.BILLING_RECONCILE_BATCH ?? 200)
/** 分页上限，防止首次上线时全表扫描拖垮库（50 × 200 = 10000 张账单/次） */
const MAX_PAGES = Number(process.env.BILLING_RECONCILE_MAX_PAGES ?? 50)

export interface ReconcileMismatch {
  billId: string
  billStatus: string
  mode: string
  /** bills.total_amount（标价合计） */
  total: string
  /** Σ fee_snapshot.net_amount（支付单标价合计） */
  sumNet: string
  /** Σ payment_orders.amount（买家应付合计） */
  sumOrders: string
  /** Σ 入金 split 金额 */
  sumFunding: string
  /** Σ 链上转账明细金额（仅 paid 时校验） */
  sumTx: string
  /** 不平的具体环节，如 `bill_total_vs_orders+splits_vs_tx` */
  checks: string
}

export interface ReconcileResult {
  since: string
  scanned: number
  mismatched: number
  mismatches: ReconcileMismatch[]
}

interface BillRow {
  id: string
  status: string
  payment_mode_snapshot: string
  total_text: string | null
}

interface AmountRow {
  id: string
  status: string
  amount_text: string | null
}

interface OrderRow extends AmountRow {
  fee_snapshot: Record<string, unknown> | null
}

/** 支付单标价：优先取费率快照的 net_amount；快照缺失（历史数据）时按平价兜底 */
function netOf(order: OrderRow): bigint {
  const net = order.fee_snapshot?.net_amount
  if (net == null) return BigInt(order.amount_text ?? '0')
  return BigInt(String(net))
}

function sumOf(rows: unknown[], field: string): bigint {
  let sum = 0n
  for (const row of rows) {
    const raw = (row as unknown as Record<string, unknown>)[field]
    if (raw == null) continue
    sum += BigInt(String(raw))
  }
  return sum
}

/** 单张账单对平；平则返回 null */
async function reconcileBill(bill: BillRow): Promise<ReconcileMismatch | null> {
  const total = BigInt(bill.total_text ?? '0')

  const { data: orderData } = await supabase
    .from('payment_orders')
    .select('id, status, amount_text:amount::text, fee_snapshot')
    .eq('bill_id', bill.id)

  const liveOrders = ((orderData ?? []) as unknown as OrderRow[]).filter((o) => o.status !== 'cancelled')
  // 尚无有效支付单：账单还在购物车/结算前，不构成对平对象
  if (liveOrders.length === 0) return null

  const sumOrders = sumOf(liveOrders, 'amount_text')
  const sumNet = liveOrders.reduce((sum, o) => sum + netOf(o), 0n)

  const fundingRole = bill.payment_mode_snapshot === 'escrow_split' ? 'escrow_in' : 'payout'

  const { data: splitData } = await supabase
    .from('payment_splits')
    .select('id, status, amount_text:amount::text')
    .in('payment_order_id', liveOrders.map((o) => o.id))
    .eq('role', fundingRole)

  const liveSplits = ((splitData ?? []) as unknown as AmountRow[]).filter((s) => s.status !== 'cancelled')
  const sumFunding = sumOf(liveSplits, 'amount_text')

  const checks: string[] = []
  if (total !== sumNet) checks.push('bill_total_vs_orders')
  if (sumOrders !== sumFunding) checks.push('orders_vs_splits')

  let sumTx = 0n
  if (bill.status === TX_CHECKABLE_BILL_STATUS) {
    if (liveSplits.length > 0) {
      const { data: txData } = await supabase
        .from('payment_split_transactions')
        .select('amount_text:amount_wei::text')
        .in('payment_split_id', liveSplits.map((s) => s.id))
        // reorg 掉的转账不算已入账
        .neq('status', 'reorged')
      sumTx = sumOf(txData ?? [], 'amount_text')
    }
    if (sumFunding !== sumTx) checks.push('splits_vs_tx')
  }

  if (checks.length === 0) return null

  const mismatch: ReconcileMismatch = {
    billId: bill.id,
    billStatus: bill.status,
    mode: bill.payment_mode_snapshot,
    total: total.toString(),
    sumNet: sumNet.toString(),
    sumOrders: sumOrders.toString(),
    sumFunding: sumFunding.toString(),
    sumTx: sumTx.toString(),
    checks: checks.join('+'),
  }

  // 同因 open 异常幂等复用（anomalies.ts），每日重复跑不会产生重复记录
  await enqueueAnomaly({
    entityType: 'bill',
    entityId: bill.id,
    reason: 'reconciliation_mismatch',
    severity: 'critical',
    detail: { ...mismatch },
  })

  return mismatch
}

/**
 * 每日对平（PRD §18.18）。默认校验最近 24 小时内更新过的账单。
 * 不平的账单入异常队列，由运营在超管侧复核（§10.3）。
 */
export async function runDailyReconciliation(
  sinceHours = Number(process.env.BILLING_RECONCILE_WINDOW_HOURS ?? 24)
): Promise<ReconcileResult> {
  const since = new Date(Date.now() - sinceHours * 3_600_000).toISOString()
  const result: ReconcileResult = { since, scanned: 0, mismatched: 0, mismatches: [] }

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const from = page * PAGE_SIZE
    const { data, error } = await supabase
      .from('bills')
      .select('id, status, payment_mode_snapshot, total_text:total_amount::text')
      .in('status', RECONCILABLE_BILL_STATUSES)
      .gte('updated_at', since)
      .order('updated_at', { ascending: true })
      .range(from, from + PAGE_SIZE - 1)

    if (error) {
      console.error('[runDailyReconciliation] bills query error:', error)
      break
    }

    const rows = (data ?? []) as unknown as BillRow[]
    if (rows.length === 0) break

    for (const bill of rows) {
      result.scanned += 1
      try {
        const mismatch = await reconcileBill(bill)
        if (mismatch) {
          result.mismatched += 1
          result.mismatches.push(mismatch)
          console.warn(
            `[runDailyReconciliation] 不平 bill=${bill.id} ${mismatch.checks} ` +
              `total=${mismatch.total} net=${mismatch.sumNet} orders=${mismatch.sumOrders} ` +
              `funding=${mismatch.sumFunding} tx=${mismatch.sumTx}`
          )
        }
      } catch (e) {
        console.error('[runDailyReconciliation] bill error:', bill.id, e)
      }
    }

    if (rows.length < PAGE_SIZE) break
  }

  console.log(
    `[runDailyReconciliation] since=${since} scanned=${result.scanned} mismatched=${result.mismatched}`
  )
  return result
}
