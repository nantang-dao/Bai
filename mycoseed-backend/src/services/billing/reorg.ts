import { supabase } from '../supabase'
import { getLatestBlockNumber, getReceipt } from './chain'
import { getConfirmationConfig } from './config'
import { enqueueAnomaly } from './anomalies'
import { logPaymentEvent } from './events'
import { cascadeOrderAndBill } from './cascade'

// ===============================================================
// reorg 复查（PRD §10.6）
// 定时任务按 reorg_checks 复查最近 N 块内已记录 tx 的 receipt，
// 比对 block_hash；不一致 → 明细/split 置 reorged + 冻结 + 补偿队列。
// 已触发副作用的订单进补偿队列（critical 异常），不做自动回滚。
// ===============================================================

export interface ReorgCheckResult {
  chainId: number
  fromBlock: number
  toBlock: number
  checkedTxs: number
  reorgedTxs: number
  frozenSplits: string[]
}

interface TxRow {
  tx_hash: string
  block_number: number
  block_hash: string | null
  payment_split_id: string
}

export async function recheckRecentTransactions(chainId: number): Promise<ReorgCheckResult> {
  const cfg = await getConfirmationConfig(chainId)
  const latest = await getLatestBlockNumber(chainId)

  const { data: progress } = await supabase
    .from('reorg_checks')
    .select('last_rechecked_block')
    .eq('chain_id', chainId)
    .maybeSingle()

  const lastRechecked = Number(progress?.last_rechecked_block ?? 0)
  const windowStart = Math.max(0, latest - cfg.reorgRecheckBlocks + 1)
  const fromBlock = Math.max(lastRechecked + 1, windowStart)
  const toBlock = latest

  const result: ReorgCheckResult = {
    chainId,
    fromBlock,
    toBlock,
    checkedTxs: 0,
    reorgedTxs: 0,
    frozenSplits: [],
  }

  if (fromBlock <= toBlock) {
    const { data: rows, error } = await supabase
      .from('payment_split_transactions')
      .select('tx_hash, block_number, block_hash, payment_split_id')
      .gte('block_number', fromBlock)
      .lte('block_number', toBlock)
      .in('status', ['detected', 'confirmed'])

    if (error) {
      console.error('[recheckRecentTransactions] query error:', error)
      return result
    }

    // 同一 tx 的多条 Transfer 明细只查一次链
    const byTx = new Map<string, TxRow[]>()
    for (const row of (rows ?? []) as TxRow[]) {
      const list = byTx.get(row.tx_hash) ?? []
      list.push(row)
      byTx.set(row.tx_hash, list)
    }
    result.checkedTxs = byTx.size

    for (const [txHash, txRows] of byTx) {
      const storedHash = txRows[0].block_hash
      let onChainHash: string | null = null
      try {
        const receipt = await getReceipt(chainId, txHash)
        onChainHash = receipt ? receipt.blockHash : null
      } catch (e) {
        console.error('[recheckRecentTransactions] receipt error:', txHash, e)
        continue
      }

      // 判定：链上查不到（tx 消失）→ reorg；block_hash 变了 → reorg
      if (onChainHash && storedHash) {
        if (onChainHash.toLowerCase() === storedHash.toLowerCase()) continue
      } else if (!onChainHash) {
        // 落空：按 reorg 处理
      } else {
        // 无 block_hash 可比对，留痕跳过
        console.warn('[recheckRecentTransactions] missing stored block_hash:', txHash)
        continue
      }

      result.reorgedTxs += 1
      const splitIds = Array.from(new Set(txRows.map((r) => r.payment_split_id)))

      await supabase
        .from('payment_split_transactions')
        .update({ status: 'reorged' })
        .eq('tx_hash', txHash)
        .in('status', ['detected', 'confirmed'])

      await supabase
        .from('transactions')
        .update({ status: 'reorged' })
        .eq('tx_hash', txHash)

      for (const splitId of splitIds) {
        const { data: splitRow } = await supabase
          .from('payment_splits')
          .select('payment_order_id, status')
          .eq('id', splitId)
          .maybeSingle()

        const wasConfirmed = splitRow?.status === 'confirmed'

        await supabase
          .from('payment_splits')
          .update({ status: 'reorged' })
          .eq('id', splitId)
          .in('status', ['detected', 'confirmed'])

        await enqueueAnomaly({
          entityType: 'payment_split',
          entityId: splitId,
          reason: 'reorged',
          severity: 'critical',
          detail: {
            txHash,
            storedBlockHash: storedHash,
            onChainBlockHash: onChainHash,
            wasConfirmed,
          },
        })

        await logPaymentEvent({
          entityType: 'payment_split',
          entityId: splitId,
          eventType: 'reorged',
          fromStatus: null,
          toStatus: 'reorged',
          payload: { txHash, storedBlockHash: storedHash, onChainBlockHash: onChainHash },
        })

        result.frozenSplits.push(splitId)

        // 级联：任一 split reorged → order/bill 冻结（不推进 + critical 异常）
        if (splitRow?.payment_order_id) {
          await cascadeOrderAndBill(splitRow.payment_order_id as string)
        }
      }
    }
  }

  const { error: upsertError } = await supabase
    .from('reorg_checks')
    .upsert(
      { chain_id: chainId, last_rechecked_block: toBlock, updated_at: new Date().toISOString() },
      { onConflict: 'chain_id' }
    )
  if (upsertError) console.error('[recheckRecentTransactions] progress upsert error:', upsertError)

  return result
}
