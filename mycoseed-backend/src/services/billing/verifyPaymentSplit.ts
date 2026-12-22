import { supabase } from '../supabase'
import {
  getRemarkLogsByAnchor,
  getReceipt,
  extractTokenTransfers,
  getLatestBlockNumber,
  type TokenTransferLog,
} from './chain'
import { getConfirmationConfig, requiredConfirmations, countConfirmations } from './config'
import { enqueueAnomaly, resolveAnomaly, type AnomalyReason } from './anomalies'
import { logPaymentEvent } from './events'
import { cascadeOrderAndBill } from './cascade'
import { applyConfirmedSideEffects, syncTransactionForSplit } from './sideEffects'
import { notifyPaymentConfirmed } from './notify'

// ===============================================================
// 对账引擎 verifyPaymentSplit（PRD §10）
//
// 三重触发：① SEMI 回跳 ② 前端轮询 ③ 定时兜底扫链（P5 接调度）
// 幂等：可重复调用；只有唯一精确匹配的 Transfer 驱动状态；
//       跃迁到 confirmed 才执行不可逆副作用（compare-and-swap）。
//
// ★ 金额一律走「字符串 / BigInt」：查询用 `::text` 取回，写库传字符串，
//   禁止任何 JS Number 参与金额换算（PRD §11.5 单位约定）。
// ===============================================================

export type PaymentSplitStatus =
  | 'created'
  | 'awaiting'
  | 'detected'
  | 'confirmed'
  | 'reorged'
  | 'expired'
  | 'cancelled'

/** 无法推进的状态原因（含异常原因） */
export type VerifyReason =
  | 'no_anchor'
  | 'already_confirmed'
  | 'reorged'
  | 'tx_not_found'
  | 'waiting_confirmations'
  | AnomalyReason

export interface VerifySplitResult {
  splitId: string
  status: string
  changed: boolean
  reason?: VerifyReason
  confirmations: number
  requiredConfirmations: number
  paidAmount: string
  remainingAmount: string
  isPayerMatch: boolean | null
  orderStatus?: string
  billStatus?: string
  frozen?: boolean
}

export interface VerifyPaymentSplitOptions {
  /** 回跳携带的 tx_hash，仅作兜底（PRD §11.4），不作主依据 */
  txHash?: string
}

interface LoadedSplit {
  id: string
  payment_order_id: string
  to_address: string
  amount: string
  chain_id: number
  token_address: string
  status: string
  tx_hash: string | null
  is_payer_match: boolean | null
  confirmations: number
  paid_amount_wei: string
  remaining_amount_wei: string
  buyer_id: string | null
}

type PayerMatch = { matched: boolean | null; source: 'binding' | 'legacy' | 'none' }

const OPEN_STATUSES = ['created', 'awaiting', 'detected']

async function loadSplit(splitId: string): Promise<LoadedSplit | null> {
  const { data, error } = await supabase
    .from('payment_splits')
    .select(
      `id, payment_order_id, to_address, chain_id, token_address, status,
       tx_hash, is_payer_match, confirmations,
       amount_text:amount::text,
       paid_text:paid_amount_wei::text,
       remaining_text:remaining_amount_wei::text,
       payment_orders ( buyer_id )`
    )
    .eq('id', splitId)
    .maybeSingle()

  if (error) {
    console.error('[verifyPaymentSplit] load split error:', error)
    return null
  }
  if (!data) return null

  const order = (data as unknown as { payment_orders?: { buyer_id?: string | null } }).payment_orders
  return {
    id: data.id,
    payment_order_id: data.payment_order_id,
    to_address: data.to_address,
    amount: String((data as unknown as { amount_text: string }).amount_text ?? '0'),
    chain_id: Number(data.chain_id),
    token_address: data.token_address,
    status: data.status,
    tx_hash: data.tx_hash,
    is_payer_match: data.is_payer_match,
    confirmations: Number(data.confirmations ?? 0),
    paid_amount_wei: String((data as unknown as { paid_text: string }).paid_text ?? '0'),
    remaining_amount_wei: String((data as unknown as { remaining_text: string }).remaining_text ?? '0'),
    buyer_id: order?.buyer_id ?? null,
  }
}

/** 比较并交换式更新：只有当前状态在 allowedFrom 内才写入，返回是否真的改了 */
async function updateSplitFrom(
  splitId: string,
  patch: Record<string, unknown>,
  allowedFrom: string[]
): Promise<boolean> {
  const { data, error } = await supabase
    .from('payment_splits')
    .update(patch)
    .eq('id', splitId)
    .in('status', allowedFrom)
    .select('id')

  if (error) {
    console.error('[verifyPaymentSplit] update split error:', error)
    return false
  }
  return (data?.length ?? 0) > 0
}

/** 买家绑定钱包 → is_payer_match（PRD §11.3；无绑定时回落旧字段，不支持代付） */
async function resolvePayerMatch(
  buyerId: string | null,
  chainId: number,
  senderAddress: string
): Promise<PayerMatch> {
  if (!buyerId) return { matched: null, source: 'none' }
  const sender = senderAddress.toLowerCase()

  const { data: bindings } = await supabase
    .from('user_wallet_bindings')
    .select('payer_address')
    .eq('user_id', buyerId)
    .eq('chain_id', chainId)

  if (bindings && bindings.length > 0) {
    return {
      matched: bindings.some((b) => String(b.payer_address).toLowerCase() === sender),
      source: 'binding',
    }
  }

  const { data: user } = await supabase
    .from('users')
    .select('evm_chain_address')
    .eq('id', buyerId)
    .maybeSingle()

  const legacy = user?.evm_chain_address ? String(user.evm_chain_address).toLowerCase() : null
  if (!legacy) return { matched: null, source: 'none' }
  return { matched: legacy === sender, source: 'legacy' }
}

/** 记录本 tx 内所有「正确代币 + 正确收款方」的 Transfer（(tx_hash, log_index) 天然幂等） */
async function persistTransfers(
  splitId: string,
  transfers: TokenTransferLog[],
  latestBlock: number
): Promise<void> {
  if (transfers.length === 0) return

  const rows = transfers.map((t) => ({
    payment_split_id: splitId,
    tx_hash: t.txHash,
    log_index: t.logIndex,
    from_address: t.from,
    to_address: t.to,
    amount_wei: t.value,
    block_number: t.blockNumber,
    block_hash: t.blockHash,
    confirmations: countConfirmations(latestBlock, t.blockNumber),
    status: 'detected',
  }))

  const { error } = await supabase
    .from('payment_split_transactions')
    .upsert(rows, { onConflict: 'tx_hash,log_index', ignoreDuplicates: true })
  if (error) console.error('[verifyPaymentSplit] persist transfers error:', error)
}

/** 明细行确认数与状态推进（reorg 复查依据 block_hash 已在写入时留痕） */
async function updateTransferRows(
  splitId: string,
  txHash: string,
  confirmations: number,
  status: 'detected' | 'confirmed'
): Promise<void> {
  const { error } = await supabase
    .from('payment_split_transactions')
    .update({ confirmations, status })
    .eq('payment_split_id', splitId)
    .eq('tx_hash', txHash)
    .in('status', ['detected', 'confirmed'])
  if (error) console.error('[verifyPaymentSplit] update transfer rows error:', error)
}

function emptyResult(split: LoadedSplit, overrides: Partial<VerifySplitResult> = {}): VerifySplitResult {
  return {
    splitId: split.id,
    status: split.status,
    changed: false,
    confirmations: split.confirmations,
    requiredConfirmations: 0,
    paidAmount: split.paid_amount_wei,
    remainingAmount: split.remaining_amount_wei,
    isPayerMatch: split.is_payer_match,
    ...overrides,
  }
}

export async function verifyPaymentSplit(
  splitId: string,
  opts: VerifyPaymentSplitOptions = {}
): Promise<VerifySplitResult> {
  const split = await loadSplit(splitId)
  if (!split) throw new Error(`payment_split 不存在: ${splitId}`)

  if (split.status === 'confirmed') return emptyResult(split, { reason: 'already_confirmed' })
  if (split.status === 'reorged') return emptyResult(split, { reason: 'reorged' })
  if (split.status === 'cancelled' || split.status === 'expired') return emptyResult(split)

  const amountWei = BigInt(split.amount)
  const cfg = await getConfirmationConfig(split.chain_id)
  const need = requiredConfirmations(cfg, amountWei)

  // ---------- 1. 定位链上 tx：锚点优先，回跳 tx_hash 仅兜底 ----------
  let txHash = split.tx_hash
  let anchorMissing = false

  if (!txHash) {
    const logs = await getRemarkLogsByAnchor(split.chain_id, split.id)
    if (logs.length === 0) {
      if (!opts.txHash) {
        return emptyResult(split, { reason: 'no_anchor', requiredConfirmations: need })
      }
      txHash = opts.txHash
      anchorMissing = true
      await enqueueAnomaly({
        entityType: 'payment_split',
        entityId: split.id,
        reason: 'remark_missing',
        detail: { txHash, source: 'callback_fallback' },
      })
    } else {
      logs.sort((a, b) => a.blockNumber - b.blockNumber || a.logIndex - b.logIndex)
      txHash = logs[0].txHash
      if (logs.length > 1) {
        // 重复付款：同锚点多笔 tx，只认最早一笔，其余进队列（不自动入账）
        await enqueueAnomaly({
          entityType: 'payment_split',
          entityId: split.id,
          reason: 'duplicate_paid',
          severity: 'critical',
          detail: { primary: txHash, extra: logs.slice(1).map((l) => l.txHash) },
        })
        await logPaymentEvent({
          entityType: 'payment_split',
          entityId: split.id,
          eventType: 'duplicate_anchor',
          payload: { primary: txHash, count: logs.length },
        })
      }
    }
  }

  // ---------- 2. receipt 与基础校验 ----------
  const receipt = await getReceipt(split.chain_id, txHash)
  if (!receipt) return emptyResult(split, { reason: 'tx_not_found', requiredConfirmations: need })

  if (receipt.status !== 1) {
    await updateSplitFrom(
      split.id,
      { tx_hash: txHash, block_number: receipt.blockNumber },
      OPEN_STATUSES
    )
    await enqueueAnomaly({
      entityType: 'payment_split',
      entityId: split.id,
      reason: 'tx_failed',
      detail: { txHash },
    })
    return emptyResult(split, { reason: 'tx_failed', requiredConfirmations: need })
  }

  const latestBlock = await getLatestBlockNumber(split.chain_id)
  const confirmations = countConfirmations(latestBlock, receipt.blockNumber)

  // ---------- 3. 多 Transfer 精确匹配（PRD §10.2） ----------
  const transfers = extractTokenTransfers(receipt, split.token_address)
  const candidates = transfers.filter(
    (t) => t.to.toLowerCase() === split.to_address.toLowerCase()
  )
  const exact = candidates.filter((t) => BigInt(t.value) === amountWei)
  const candidatesWei = candidates.reduce((sum, t) => sum + BigInt(t.value), 0n)

  await persistTransfers(split.id, candidates, latestBlock)

  const senderAddress = (candidates[0] ?? transfers[0])?.from ?? receipt.from
  const payer = await resolvePayerMatch(split.buyer_id, split.chain_id, senderAddress)

  let nextStatus = split.status
  let reason: VerifyReason | undefined
  let paidWei = candidatesWei
  let remainingWei = amountWei > candidatesWei ? amountWei - candidatesWei : 0n
  let doConfirm = false

  if (exact.length === 1) {
    // ---- 唯一精确匹配：驱动状态 ----
    paidWei = BigInt(exact[0].value)
    remainingWei = 0n
    const canConfirm = payer.matched === true && !anchorMissing && confirmations >= need

    if (canConfirm) {
      nextStatus = 'confirmed'
      doConfirm = true
    } else {
      nextStatus = 'detected'
      if (payer.matched === false) reason = 'payer_mismatch'
      else if (payer.matched === null) reason = 'payer_unbound'
      else if (anchorMissing) reason = 'remark_missing'
      else reason = 'waiting_confirmations'
    }
  } else if (exact.length === 0) {
    // ---- 0 条精确匹配：入队，不自动入账 ----
    nextStatus = candidatesWei > 0n ? 'detected' : split.status
    if (transfers.length === 0) reason = 'remark_missing'
    else if (candidates.length === 0) reason = 'wrong_token'
    else reason = candidatesWei < amountWei ? 'underpaid' : 'overpaid'

    await enqueueAnomaly({
      entityType: 'payment_split',
      entityId: split.id,
      reason,
      detail: {
        txHash,
        expected: amountWei.toString(),
        received: candidatesWei.toString(),
        candidates: candidates.map((t) => ({ logIndex: t.logIndex, value: t.value })),
        tokenTransferCount: transfers.length,
      },
    })
  } else {
    // ---- ≥2 条精确匹配：可疑，入队，不自动入账 ----
    nextStatus = 'detected'
    reason = 'duplicate_paid'
    paidWei = exact.reduce((sum, t) => sum + BigInt(t.value), 0n)
    remainingWei = 0n
    await enqueueAnomaly({
      entityType: 'payment_split',
      entityId: split.id,
      reason: 'duplicate_paid',
      severity: 'critical',
      detail: {
        txHash,
        matchedCount: exact.length,
        logIndexes: exact.map((t) => t.logIndex),
      },
    })
  }

  // 付款人不符 / 未绑定：单独入队（PRD §10.3、§18.16）
  if (payer.matched === false) {
    await enqueueAnomaly({
      entityType: 'payment_split',
      entityId: split.id,
      reason: 'payer_mismatch',
      severity: 'critical',
      detail: { txHash, sender: senderAddress, source: payer.source, buyerId: split.buyer_id },
    })
  } else if (payer.matched === null) {
    await enqueueAnomaly({
      entityType: 'payment_split',
      entityId: split.id,
      reason: 'payer_unbound',
      detail: { txHash, sender: senderAddress, buyerId: split.buyer_id },
    })
  }

  // ---------- 4. 落库（compare-and-swap，防并发重复入账） ----------
  const patch: Record<string, unknown> = {
    tx_hash: txHash,
    sender_address: senderAddress,
    is_payer_match: payer.matched,
    block_number: receipt.blockNumber,
    confirmations,
    status: nextStatus,
    paid_amount_wei: paidWei.toString(),
    remaining_amount_wei: remainingWei.toString(),
  }
  if (doConfirm) patch.confirmed_at = new Date().toISOString()

  const changed = await updateSplitFrom(split.id, patch, OPEN_STATUSES)

  if (changed && nextStatus !== split.status) {
    await logPaymentEvent({
      entityType: 'payment_split',
      entityId: split.id,
      eventType: nextStatus === 'confirmed' ? 'confirmed' : 'detected',
      fromStatus: split.status,
      toStatus: nextStatus,
      payload: {
        txHash,
        confirmations,
        requiredConfirmations: need,
        reason: reason ?? null,
        isPayerMatch: payer.matched,
        payerSource: payer.source,
        paidAmount: paidWei.toString(),
      },
    })
  }

  await updateTransferRows(split.id, txHash, confirmations, doConfirm ? 'confirmed' : 'detected')
  await syncTransactionForSplit(split.id)

  // ---------- 5. 级联（PRD §10.5） ----------
  const cascade = await cascadeOrderAndBill(split.payment_order_id)

  // ---------- 6. 不可逆副作用（仅本次真正跃迁到 confirmed） ----------
  if (changed && doConfirm) {
    await resolveAnomaly('payment_split', split.id, 'underpaid', '已足额确认')
    await applyConfirmedSideEffects(split.payment_order_id)
    await notifyPaymentConfirmed(split.payment_order_id)
  }

  return {
    splitId: split.id,
    status: nextStatus,
    changed,
    reason,
    confirmations,
    requiredConfirmations: need,
    paidAmount: paidWei.toString(),
    remainingAmount: remainingWei.toString(),
    isPayerMatch: payer.matched,
    orderStatus: cascade?.orderStatus,
    billStatus: cascade?.billStatus,
    frozen: cascade?.frozen,
  }
}
