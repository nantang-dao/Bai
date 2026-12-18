import { supabase } from '../supabase'
import { logPaymentEvent } from './events'

// ===============================================================
// 月结（PRD §6.4，仅 escrow_split 且费率 > 0）
//
// fee_accruals = 记账凭证（合约内这笔钱属于谁）；
// settlement_batches = 月度链上提取记录，按 (chain_id, token_address, payout_address) 分组。
// ★ 提取的是**合约内累计余额**，不是二次向买家/卖家收费；
//   批次状态由合约 SettlementWithdrawn 事件推进（contractEvents.ts）。
// ★ direct 不产生计提（accrueFeesForOrder 不会被调用）。
// ===============================================================

export interface SettlementBatchResult {
  batchId: string
  period: string
  chainId: number
  tokenAddress: string
  payoutAddress: string
  totalAmount: string
  accrualCount: number
}

interface AccrualRow {
  id: string
  kind: string
  chain_id: number
  token_address: string
  payout_address: string
  amount: string
}

/** 上一自然月 YYYY-MM（UTC） */
export function previousPeriod(now: Date = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

/**
 * 汇总待结算的计提凭证 → 结算批次（幂等：可重复执行，已结算的不再计入）。
 *
 * @param period 结算月份 YYYY-MM，缺省为上一自然月
 */
export async function runMonthlySettlement(period?: string): Promise<SettlementBatchResult[]> {
  const target = period ?? previousPeriod()

  const { data, error } = await supabase
    .from('fee_accruals')
    .select('id, kind, chain_id, token_address, payout_address, amount_text:amount::text')
    .eq('status', 'pending')
    .order('created_at', { ascending: true })

  if (error) {
    console.error('[runMonthlySettlement] query error:', error)
    return []
  }

  // 按 (chain_id, token_address, payout_address) 分组；accrual 正、reversal 负（§6.4 冲销）
  const groups = new Map<string, { key: Omit<SettlementBatchResult, 'batchId' | 'totalAmount' | 'accrualCount'>; net: bigint; rows: string[] }>()

  for (const row of (data ?? []) as unknown as AccrualRow[]) {
    const payoutAddress = String(row.payout_address ?? '')
    if (!payoutAddress) continue

    const key = [row.chain_id, String(row.token_address).toLowerCase(), payoutAddress.toLowerCase()].join('|')
    const group = groups.get(key) ?? {
      key: {
        period: target,
        chainId: Number(row.chain_id),
        tokenAddress: String(row.token_address),
        payoutAddress,
      },
      net: 0n,
      rows: [],
    }
    const amount = BigInt(String(row.amount ?? '0'))
    group.net += row.kind === 'reversal' ? -amount : amount
    group.rows.push(String(row.id))
    groups.set(key, group)
  }

  const results: SettlementBatchResult[] = []

  for (const group of groups.values()) {
    // 净额 ≤ 0（冲销大于计提）→ 留在待结算，计入下期调整（§6.4）
    if (group.net <= 0n) continue

    const { data: existing } = await supabase
      .from('settlement_batches')
      .select('id, status')
      .eq('period', target)
      .eq('chain_id', group.key.chainId)
      .eq('token_address', group.key.tokenAddress)
      .eq('payout_address', group.key.payoutAddress)
      .maybeSingle()

    // 已提取/失败的批次不可追加（需人工处理，避免账实不符）
    if (existing && existing.status !== 'pending') continue

    let batchId = existing?.id ? String(existing.id) : ''

    if (!batchId) {
      const { data: created, error: createError } = await supabase
        .from('settlement_batches')
        .insert({
          period: target,
          chain_id: group.key.chainId,
          token_address: group.key.tokenAddress,
          payout_address: group.key.payoutAddress,
          total_amount: group.net.toString(),
          status: 'pending',
        })
        .select('id')
        .single()
      if (createError || !created) {
        console.error('[runMonthlySettlement] insert batch error:', createError)
        continue
      }
      batchId = String(created.id)
    } else {
      const { error: updateError } = await supabase
        .from('settlement_batches')
        .update({ total_amount: group.net.toString() })
        .eq('id', batchId)
        .eq('status', 'pending')
      if (updateError) console.error('[runMonthlySettlement] update batch error:', updateError)
    }

    const { error: settleError } = await supabase
      .from('fee_accruals')
      .update({ status: 'settled', settlement_batch_id: batchId })
      .in('id', group.rows)
      .eq('status', 'pending')
    if (settleError) {
      console.error('[runMonthlySettlement] mark accruals error:', settleError)
      continue
    }

    await logPaymentEvent({
      entityType: 'settlement_batch',
      entityId: batchId,
      eventType: 'settlement_created',
      toStatus: 'pending',
      payload: {
        period: target,
        chainId: group.key.chainId,
        tokenAddress: group.key.tokenAddress,
        payoutAddress: group.key.payoutAddress,
        totalAmount: group.net.toString(),
        accrualCount: group.rows.length,
      },
    })

    results.push({
      batchId,
      period: target,
      chainId: group.key.chainId,
      tokenAddress: group.key.tokenAddress,
      payoutAddress: group.key.payoutAddress,
      totalAmount: group.net.toString(),
      accrualCount: group.rows.length,
    })
  }

  return results
}
