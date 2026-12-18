import { Interface, keccak256, toUtf8Bytes } from 'ethers'
import { supabase } from '../supabase'
import { getContractLogs, isChainSupported, hashAnchor, type RawContractLog } from './chain'

// ===============================================================
// 托管合约事件索引与对账（PRD §5.4、§6.4、附录 B，P7 落地）
//
// escrow_split 下：
//   escrow_in  → 走 SEMI 锚点对账（EscrowIn 事件做双重确认）
//   payout / refund → 合约内部转账，**只能靠合约事件对账**
//   FeeAccrued → 费用计提归属；SettlementWithdrawn → 月结提取
//
// ★ 事件 ABI 为 P7 冻结约定（合约尚未部署，PRD §2.2）：
//   orderId / batchId 用 bytes32 = keccak256(utf8(uuid))，与锚点算法一致；
//   索引表 (tx_hash, log_index) 唯一 → 可重复扫描、天然幂等。
// ===============================================================

export const ESCROW_CONTRACT_ADDRESS = (process.env.BILLING_ESCROW_CONTRACT_ADDRESS ?? '').trim()

export const ESCROW_EVENT_ABI = [
  'event EscrowIn(bytes32 indexed orderId, address indexed payer, address token, uint256 amount, bytes32 ref)',
  'event Payout(bytes32 indexed orderId, address indexed payee, address token, uint256 amount)',
  'event Refund(bytes32 indexed orderId, address indexed payer, address token, uint256 amount)',
  'event FeeAccrued(bytes32 indexed orderId, uint8 scope, address indexed payee, address token, uint256 amount)',
  'event SettlementWithdrawn(bytes32 indexed batchId, address token, uint256 amount, address to)',
] as const

const ESCROW_EVENT_NAMES = [
  'EscrowIn',
  'Payout',
  'Refund',
  'FeeAccrued',
  'SettlementWithdrawn',
] as const

type EscrowEventName = (typeof ESCROW_EVENT_NAMES)[number]

const iface = new Interface([...ESCROW_EVENT_ABI])

/** 事件签名 topic0（用于 getLogs 过滤与解析校验） */
const TOPIC0: Record<EscrowEventName, string> = {
  EscrowIn: keccak256(toUtf8Bytes('EscrowIn(bytes32,address,address,uint256,bytes32)')),
  Payout: keccak256(toUtf8Bytes('Payout(bytes32,address,address,uint256)')),
  Refund: keccak256(toUtf8Bytes('Refund(bytes32,address,address,uint256)')),
  FeeAccrued: keccak256(toUtf8Bytes('FeeAccrued(bytes32,uint8,address,address,uint256)')),
  SettlementWithdrawn: keccak256(toUtf8Bytes('SettlementWithdrawn(bytes32,address,uint256,address)')),
}

const NAME_BY_TOPIC0 = new Map<string, EscrowEventName>(
  ESCROW_EVENT_NAMES.map((name) => [TOPIC0[name].toLowerCase(), name])
)

export interface IndexContractEventsResult {
  chainId: number
  scannedFrom: number
  scannedTo: number
  indexed: number
  reconciled: number
}

interface PendingSplitRow {
  id: string
  role: string
  order_id: string
  to_address: string
  amount: string
}

interface ParsedEvent {
  eventName: EscrowEventName
  orderHash: string
  batchHash: string
  from: string
  to: string
  amount: string
  raw: Record<string, string>
}

function parseEvent(log: RawContractLog): ParsedEvent | null {
  const topic0 = (log.topics[0] ?? '').toLowerCase()
  const eventName = NAME_BY_TOPIC0.get(topic0)
  if (!eventName) return null

  try {
    const parsed = iface.parseLog({ topics: log.topics, data: log.data })
    if (!parsed) return null

    if (eventName === 'SettlementWithdrawn') {
      return {
        eventName,
        orderHash: '',
        batchHash: String(parsed.args[0]),
        from: '',
        to: String(parsed.args[3]),
        amount: BigInt(parsed.args[2]).toString(),
        raw: { token: String(parsed.args[1]) },
      }
    }

    const orderHash = String(parsed.args[0])
    if (eventName === 'EscrowIn') {
      return {
        eventName,
        orderHash,
        batchHash: '',
        from: String(parsed.args[1]),
        to: '',
        amount: BigInt(parsed.args[3]).toString(),
        raw: { token: String(parsed.args[2]), ref: String(parsed.args[4]) },
      }
    }
    if (eventName === 'FeeAccrued') {
      return {
        eventName,
        orderHash,
        batchHash: '',
        from: '',
        to: String(parsed.args[2]),
        amount: BigInt(parsed.args[4]).toString(),
        raw: { scope: String(parsed.args[1]), token: String(parsed.args[3]) },
      }
    }
    // Payout / Refund
    return {
      eventName,
      orderHash,
      batchHash: '',
      from: eventName === 'Refund' ? String(parsed.args[1]) : '',
      to: eventName === 'Payout' ? String(parsed.args[1]) : '',
      amount: BigInt(parsed.args[3]).toString(),
      raw: { token: String(parsed.args[2]) },
    }
  } catch {
    return null
  }
}

/** 读扫描进度（首次为 0） */
async function loadCheckpoint(chainId: number, address: string): Promise<number> {
  const { data } = await supabase
    .from('contract_event_checkpoints')
    .select('last_scanned_block')
    .eq('chain_id', chainId)
    .eq('contract_address', address)
    .maybeSingle()
  return data ? Number(data.last_scanned_block ?? 0) : 0
}

async function saveCheckpoint(chainId: number, address: string, block: number): Promise<void> {
  const { error } = await supabase.from('contract_event_checkpoints').upsert(
    {
      chain_id: chainId,
      contract_address: address,
      last_scanned_block: block,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'chain_id,contract_address' }
  )
  if (error) console.error('[saveCheckpoint] upsert error:', error)
}

/** 待对账的 payout / refund split（按 order 哈希建索引，供事件匹配） */
async function loadPendingSplits(role: 'payout' | 'refund'): Promise<Map<string, PendingSplitRow[]>> {
  const { data } = await supabase
    .from('payment_splits')
    .select('id, role, to_address, amount_text:amount::text, payment_order_id')
    .eq('role', role)
    .in('status', ['created', 'awaiting', 'detected'])

  const map = new Map<string, PendingSplitRow[]>()
  for (const row of data ?? []) {
    const r = row as unknown as {
      id: string
      role: string
      to_address: string
      amount_text: string
      payment_order_id: string
    }
    const hash = hashAnchor(String(r.payment_order_id)).toLowerCase()
    const list = map.get(hash) ?? []
    list.push({
      id: String(r.id),
      role: r.role,
      order_id: String(r.payment_order_id),
      to_address: String(r.to_address),
      amount: String(r.amount_text ?? '0'),
    })
    map.set(hash, list)
  }
  return map
}

/**
 * 扫描托管合约事件并落库（幂等），随后推进 payout / refund / 月结状态。
 *
 * 合约地址未配置（`BILLING_ESCROW_CONTRACT_ADDRESS` 为空）时直接返回，
 * 保证 escrow_split 未启用时零副作用（PRD §2.2 结构预留）。
 */
export async function indexContractEvents(
  chainId: number,
  opts: { contractAddress?: string } = {}
): Promise<IndexContractEventsResult> {
  const address = (opts.contractAddress ?? ESCROW_CONTRACT_ADDRESS).trim()
  const empty: IndexContractEventsResult = {
    chainId,
    scannedFrom: 0,
    scannedTo: 0,
    indexed: 0,
    reconciled: 0,
  }
  if (!address || !isChainSupported(chainId)) return empty

  const from = await loadCheckpoint(chainId, address)
  const topics = [ESCROW_EVENT_NAMES.map((n) => TOPIC0[n])]

  const logs = await getContractLogs(chainId, {
    address,
    topics,
    fromBlock: from + 1,
  })
  if (logs.length === 0) return { ...empty, scannedFrom: from }

  const pendingPayout = await loadPendingSplits('payout')
  const pendingRefund = await loadPendingSplits('refund')

  let indexed = 0
  let reconciled = 0
  let maxBlock = from

  for (const log of logs) {
    maxBlock = Math.max(maxBlock, log.blockNumber)
    const parsed = parseEvent(log)
    if (!parsed) continue

    const row: Record<string, unknown> = {
      chain_id: chainId,
      contract_address: address,
      event_name: parsed.eventName,
      tx_hash: log.txHash,
      log_index: log.logIndex,
      block_number: log.blockNumber,
      block_hash: log.blockHash,
      from_address: parsed.from || null,
      to_address: parsed.to || null,
      amount: parsed.amount,
      payload: { ...parsed.raw, orderHash: parsed.orderHash || null },
    }

    const { data: inserted, error } = await supabase
      .from('contract_events')
      .insert(row)
      .select('id')
      .single()

    if (error) {
      // (tx_hash, log_index) 已存在 → 跳过（幂等重扫）
      continue
    }
    indexed += 1
    const eventId = String(inserted.id)

    if (parsed.eventName === 'Payout' || parsed.eventName === 'Refund') {
      const candidates = (parsed.eventName === 'Payout' ? pendingPayout : pendingRefund).get(
        parsed.orderHash.toLowerCase()
      )
      const matched = (candidates ?? []).find(
        (s) =>
          s.to_address.toLowerCase() === parsed.to.toLowerCase() &&
          BigInt(s.amount) === BigInt(parsed.amount)
      )
      if (matched) {
        const patch = {
          status: 'confirmed',
          sender_address: address,
          block_number: log.blockNumber,
          confirmations: 0,
          confirmed_at: new Date().toISOString(),
        }
        let { error: splitError } = await supabase
          .from('payment_splits')
          .update({ ...patch, tx_hash: log.txHash })
          .eq('id', matched.id)
          .in('status', ['created', 'awaiting', 'detected'])

        // 一笔合约 tx 内可含多笔转账（批量放款），tx_hash 唯一约束会冲突 →
        // 退化为只推进状态，tx 溯源由 contract_events.split_id 保留
        if (splitError) {
          const retry = await supabase
            .from('payment_splits')
            .update(patch)
            .eq('id', matched.id)
            .in('status', ['created', 'awaiting', 'detected'])
          splitError = retry.error
        }
        if (!splitError) reconciled += 1

        await supabase
          .from('contract_events')
          .update({ split_id: matched.id, order_id: matched.order_id })
          .eq('id', eventId)
      } else {
        console.warn(
          '[indexContractEvents] 未匹配到 split：',
          parsed.eventName,
          parsed.orderHash,
          parsed.to,
          parsed.amount
        )
      }
      continue
    }

    if (parsed.eventName === 'SettlementWithdrawn') {
      // batchId = keccak256(utf8(settlement_batches.id)) → 需按候选批次反查
      const { data: batches } = await supabase
        .from('settlement_batches')
        .select('id')
        .in('status', ['pending', 'failed'])
      const batch = (batches ?? []).find(
        (b) => hashAnchor(String(b.id)).toLowerCase() === parsed.batchHash.toLowerCase()
      )
      if (batch) {
        const { error: batchError } = await supabase
          .from('settlement_batches')
          .update({
            status: 'withdrawn',
            tx_hash: log.txHash,
            settled_at: new Date().toISOString(),
          })
          .eq('id', batch.id)
          .in('status', ['pending', 'failed'])
        if (!batchError) reconciled += 1

        await supabase
          .from('contract_events')
          .update({ settlement_batch_id: batch.id })
          .eq('id', eventId)
      }
      continue
    }

    // EscrowIn / FeeAccrued：仅建立溯源关联（状态由 SEMI 锚点 / 计提流程驱动）
    if (parsed.orderHash) {
      const orderId = await matchOrderIdByHash(parsed.orderHash, parsed.eventName)
      if (orderId) {
        const patch: Record<string, unknown> = { order_id: orderId }
        if (parsed.eventName === 'FeeAccrued') {
          const { data: accrual } = await supabase
            .from('fee_accruals')
            .select('id')
            .eq('payment_order_id', orderId)
            .eq('payout_address', parsed.to)
            .maybeSingle()
          if (accrual?.id) patch.fee_accrual_id = accrual.id
        }
        await supabase.from('contract_events').update(patch).eq('id', eventId)
      }
    }
  }

  await saveCheckpoint(chainId, address, maxBlock)

  console.log(
    `[indexContractEvents] chain=${chainId} ${from}→${maxBlock} indexed=${indexed} reconciled=${reconciled}`
  )

  return { chainId, scannedFrom: from, scannedTo: maxBlock, indexed, reconciled }
}

/**
 * EscrowIn / FeeAccrued 的 orderId 是哈希，无法直接反查 →
 * 从本地候选（有托管 split / 计提的支付单）里比对哈希。
 */
async function matchOrderIdByHash(
  orderHash: string,
  eventName: EscrowEventName
): Promise<string | null> {
  const table = eventName === 'FeeAccrued' ? 'fee_accruals' : 'payment_splits'
  const { data } = await supabase.from(table).select('payment_order_id').limit(500)
  const ids = [
    ...new Set((data ?? []).map((r) => String((r as Record<string, unknown>).payment_order_id))),
  ]
  const want = orderHash.toLowerCase()
  return ids.find((id) => hashAnchor(id).toLowerCase() === want) ?? null
}

/** 扫描所有已登记确认参数的链（定时任务入口） */
export async function indexAllContractEvents(): Promise<IndexContractEventsResult[]> {
  if (!ESCROW_CONTRACT_ADDRESS) return []

  const { data } = await supabase.from('chain_confirmation_config').select('chain_id')
  const chainIds = (data ?? [])
    .map((r) => Number(r.chain_id))
    .filter((id) => Number.isFinite(id) && isChainSupported(id))

  const results: IndexContractEventsResult[] = []
  for (const chainId of chainIds) {
    try {
      results.push(await indexContractEvents(chainId))
    } catch (e) {
      console.error('[indexAllContractEvents] error:', chainId, e)
    }
  }
  return results
}
