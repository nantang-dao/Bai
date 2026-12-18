import { supabase } from '../supabase'

// ===============================================================
// 抽成计算与费率快照（PRD §6）
//
// ★ 金额一律 BigInt + 最小单位整数字符串，禁止 Number 参与金额运算。
// ★ 费率在「创建支付单那一刻」写入 payment_orders.fee_snapshot（§6.3），
//   之后改费率只影响新建支付单。
// ★ direct 模式费率恒 0（§5.3）；本模块不区分模式，由调用方传 0。
// ===============================================================

export type FeeScope = 'marketplace' | 'event' | 'task'
export type FeeBearer = 'payee_bears' | 'payer_gross_up'
export type FeeType = 'platform' | 'community'

export interface FeeRates {
  /** 平台费率（基点，封顶 3000） */
  platformBps: number
  /** 社区费率（基点，封顶 2000） */
  communityBps: number
  platformPayoutAddress: string
  communityPayoutAddress: string
}

export interface FeeBreakdown {
  /** 付款方应付（代币最小单位） */
  gross: bigint
  /** 标价合计 / 收款方净得（payee_bears 下 net = gross） */
  net: bigint
  platformFee: bigint
  communityFee: bigint
  /** 收款方实收：payee_bears = gross − fees；payer_gross_up = net */
  payeeAmount: bigint
}

export interface FeeSnapshot {
  scope: FeeScope
  bearer: FeeBearer
  platform_rate_bps: number
  community_rate_bps: number
  platform_payout_address: string
  community_payout_address: string
  gross_amount: string
  net_amount: string
  platform_fee: string
  community_fee: string
  payee_amount: string
  captured_at: string
}

const BPS_DENOMINATOR = 10000n

function floorDiv(a: bigint, b: bigint): bigint {
  return a / b
}

function ceilDiv(a: bigint, b: bigint): bigint {
  if (a <= 0n) return 0n
  return (a + b - 1n) / b
}

/**
 * 取整闭合计算（PRD §6.1）。
 *
 * payee_bears：gross = net（标价）；platform = floor(gross×rp)；community = floor(gross×rc)；
 *              payee = gross − platform − community（三者之和恒等于 gross）。
 * payer_gross_up：gross = ceil(net ÷ (1 − rp − rc))；total_fee = gross − net；
 *              platform = floor(total_fee × rp/(rp+rc))；community = total_fee − platform。
 */
export function computeFees(net: bigint, bearer: FeeBearer, rates: FeeRates): FeeBreakdown {
  const rp = BigInt(Math.max(0, Math.trunc(rates.platformBps)))
  const rc = BigInt(Math.max(0, Math.trunc(rates.communityBps)))

  if (bearer === 'payee_bears') {
    const gross = net
    const platformFee = floorDiv(gross * rp, BPS_DENOMINATOR)
    const communityFee = floorDiv(gross * rc, BPS_DENOMINATOR)
    return {
      gross,
      net,
      platformFee,
      communityFee,
      payeeAmount: gross - platformFee - communityFee,
    }
  }

  // payer_gross_up：收款方净得标价，付款方补足费用
  const denom = BPS_DENOMINATOR - rp - rc
  if (denom <= 0n) {
    // 费率配置异常（合计 ≥ 100%）：不补足，按平价处理，避免金额溢出
    return { gross: net, net, platformFee: 0n, communityFee: 0n, payeeAmount: net }
  }

  const gross = ceilDiv(net * BPS_DENOMINATOR, denom)
  const totalFee = gross - net
  const feeBase = rp + rc
  const platformFee = feeBase === 0n ? 0n : floorDiv(totalFee * rp, feeBase)
  const communityFee = totalFee - platformFee

  return { gross, net, platformFee, communityFee, payeeAmount: net }
}

export function buildFeeSnapshot(
  scope: FeeScope,
  bearer: FeeBearer,
  rates: FeeRates,
  breakdown: FeeBreakdown
): FeeSnapshot {
  return {
    scope,
    bearer,
    platform_rate_bps: rates.platformBps,
    community_rate_bps: rates.communityBps,
    platform_payout_address: rates.platformPayoutAddress,
    community_payout_address: rates.communityPayoutAddress,
    gross_amount: breakdown.gross.toString(),
    net_amount: breakdown.net.toString(),
    platform_fee: breakdown.platformFee.toString(),
    community_fee: breakdown.communityFee.toString(),
    payee_amount: breakdown.payeeAmount.toString(),
    captured_at: new Date().toISOString(),
  }
}

/**
 * 读取费率（PRD §6.2）。
 *
 * @param opts.communityIsPayee 活动类目若「社区即收款方」，则 community_rate 强制为 0
 *        （PRD §6.1：避免左手倒右手）；判定见 checkout.ts 的 resolvePayee。
 */
export async function loadFeeRates(
  communityId: string,
  scope: FeeScope,
  opts: { communityIsPayee?: boolean } = {}
): Promise<FeeRates> {
  const column =
    scope === 'marketplace'
      ? 'marketplace_rate_bps'
      : scope === 'event'
        ? 'event_rate_bps'
        : 'task_rate_bps'

  const { data: platform } = await supabase
    .from('platform_fee_settings')
    .select(`${column}, payout_address`)
    .eq('id', 1)
    .maybeSingle()

  const { data: community } = await supabase
    .from('community_fee_settings')
    .select(`${column}, payout_address, enabled`)
    .eq('community_id', communityId)
    .maybeSingle()

  const platformRow = platform as Record<string, unknown> | null
  const communityRow = community as Record<string, unknown> | null

  const communityEnabled = Boolean(communityRow?.enabled)
  const communityIsPayee = opts.communityIsPayee === true

  return {
    platformBps: Number(platformRow?.[column] ?? 0),
    communityBps:
      communityEnabled && !(scope === 'event' && communityIsPayee)
        ? Number(communityRow?.[column] ?? 0)
        : 0,
    platformPayoutAddress: String(platformRow?.payout_address ?? ''),
    communityPayoutAddress: communityEnabled ? String(communityRow?.payout_address ?? '') : '',
  }
}

/**
 * 计提费用凭证（PRD §6.4）。仅 escrow_split 且费率 > 0 时产生；
 * 资金已锁进合约后调用（由 confirmed 副作用触发），幂等。
 */
export async function accrueFeesForOrder(orderId: string): Promise<void> {
  const { data: order } = await supabase
    .from('payment_orders')
    .select('id, scope, bearer, chain_id, token_address, fee_snapshot')
    .eq('id', orderId)
    .maybeSingle()

  if (!order) return

  const snap = (order.fee_snapshot ?? {}) as Partial<FeeSnapshot>
  const platformFee = BigInt(String(snap.platform_fee ?? '0'))
  const communityFee = BigInt(String(snap.community_fee ?? '0'))
  if (platformFee === 0n && communityFee === 0n) return

  const rows: Array<Record<string, unknown>> = []
  if (platformFee > 0n) {
    rows.push({
      payment_order_id: orderId,
      kind: 'accrual',
      scope: order.scope,
      fee_type: 'platform',
      bearer: order.bearer,
      payout_address: String(snap.platform_payout_address ?? ''),
      chain_id: order.chain_id,
      token_address: order.token_address,
      amount: platformFee.toString(),
      status: 'pending',
    })
  }
  if (communityFee > 0n) {
    rows.push({
      payment_order_id: orderId,
      kind: 'accrual',
      scope: order.scope,
      fee_type: 'community',
      bearer: order.bearer,
      payout_address: String(snap.community_payout_address ?? ''),
      chain_id: order.chain_id,
      token_address: order.token_address,
      amount: communityFee.toString(),
      status: 'pending',
    })
  }

  const { data: existing } = await supabase
    .from('fee_accruals')
    .select('fee_type')
    .eq('payment_order_id', orderId)
    .eq('kind', 'accrual')

  const already = new Set((existing ?? []).map((r) => String(r.fee_type)))
  const pending = rows.filter((r) => !already.has(String(r.fee_type)))
  if (pending.length === 0) return

  const { error } = await supabase.from('fee_accruals').insert(pending)
  if (error) console.error('[accrueFeesForOrder] insert error:', error)
}
