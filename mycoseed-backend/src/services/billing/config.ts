import { supabase } from '../supabase'

// ===============================================================
// 对账相关配置（PRD §10.4 两态最终性、§10.6 reorg 复查）
// ===============================================================

export interface ConfirmationConfig {
  chainId: number
  /** 小额阈值（代币最小单位整数） */
  smallAmountThreshold: bigint
  smallConfirmations: number
  largeConfirmations: number
  reorgRecheckBlocks: number
}

/** 配置表缺行时的兜底（与 034 初始值一致） */
const FALLBACK: Omit<ConfirmationConfig, 'chainId'> = {
  smallAmountThreshold: 100000000000000000000n,
  smallConfirmations: 1,
  largeConfirmations: 12,
  reorgRecheckBlocks: 64,
}

export async function getConfirmationConfig(chainId: number): Promise<ConfirmationConfig> {
  const { data, error } = await supabase
    .from('chain_confirmation_config')
    .select('small_amount_threshold, small_confirmations, large_confirmations, reorg_recheck_blocks')
    .eq('chain_id', chainId)
    .maybeSingle()

  if (error || !data) {
    return { chainId, ...FALLBACK }
  }

  return {
    chainId,
    smallAmountThreshold: BigInt(String(data.small_amount_threshold ?? 0)),
    smallConfirmations: Number(data.small_confirmations ?? FALLBACK.smallConfirmations),
    largeConfirmations: Number(data.large_confirmations ?? FALLBACK.largeConfirmations),
    reorgRecheckBlocks: Number(data.reorg_recheck_blocks ?? FALLBACK.reorgRecheckBlocks),
  }
}

/** 金额 < 小额阈值 → 用小额确认数；否则用大额确认数 */
export function requiredConfirmations(cfg: ConfirmationConfig, amountWei: bigint): number {
  return amountWei < cfg.smallAmountThreshold ? cfg.smallConfirmations : cfg.largeConfirmations
}

/** 已确认区块数：最新块 - 交易块 + 1；交易块未知时按 0 计 */
export function countConfirmations(latestBlock: number, txBlock: number): number {
  if (!Number.isFinite(latestBlock) || !Number.isFinite(txBlock)) return 0
  return Math.max(0, latestBlock - txBlock + 1)
}
