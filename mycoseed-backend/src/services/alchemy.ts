import {
  queryRemarkLogs,
  getReceipt,
  extractTokenTransfers,
  getBlockTimestamp,
  REMARK_SAVED_TOPIC0,
  REMARK_PROXY_ADDRESS,
  hashAnchor,
} from './billing/chain'

// ===============================================================
// 旧链路兼容层（P6 迁移后由账单域对账引擎取代）
// 代币/链不再硬编码：默认 NT（可被环境变量覆盖），也可由调用方显式传入
// ===============================================================

const DEFAULT_CHAIN_ID = Number(process.env.NT_CHAIN_ID || 10)
const DEFAULT_NT_TOKEN = process.env.NT_TOKEN_ADDRESS || '0x7563cb33148cD2b929ed85e69F697be13b515Bd0'

export interface RemarkEvent {
  txHash: string
  poolId: string
  taskId: string
  senderRemark: string
  receiverRemark: string
  timestamp: string
  blockNumber: number
}

// 按 taskId 精确查询 RemarkSaved 事件（taskId 为第 2 个 topic）
export async function getRemarkByTaskId(taskId: string): Promise<RemarkEvent[]> {
  const logs = await queryRemarkLogs(DEFAULT_CHAIN_ID, {
    address: REMARK_PROXY_ADDRESS,
    topics: [REMARK_SAVED_TOPIC0, null, hashAnchor(taskId)],
    fromBlock: 0,
  })
  return logs.map((log) => ({
    txHash: log.txHash,
    poolId: log.poolId,
    taskId: log.taskId,
    senderRemark: log.senderRemark,
    receiverRemark: log.receiverRemark,
    timestamp: log.timestamp,
    blockNumber: log.blockNumber,
  }))
}

// 按 poolId 精确查询 RemarkSaved 事件（poolId 为第 1 个 topic，活动用）
export async function getRemarkByPoolId(poolId: string): Promise<RemarkEvent[]> {
  const logs = await queryRemarkLogs(DEFAULT_CHAIN_ID, {
    address: REMARK_PROXY_ADDRESS,
    topics: [REMARK_SAVED_TOPIC0, hashAnchor(poolId)],
    fromBlock: 0,
  })
  return logs.map((log) => ({
    txHash: log.txHash,
    poolId: log.poolId,
    taskId: log.taskId,
    senderRemark: log.senderRemark,
    receiverRemark: log.receiverRemark,
    timestamp: log.timestamp,
    blockNumber: log.blockNumber,
  }))
}

export interface TransferDetail {
  from: string
  to: string
  value: string
  blockTimestamp: string
}

/**
 * 批量按 taskId 查询 RemarkSaved 事件：单次 eth_getLogs 以 topics[2] OR 数组匹配多个锚点。
 * 返回 taskId -> RemarkEvent[]，没有链上记录的 taskId 不出现在结果中。
 */
export async function getRemarksByTaskIds(taskIds: string[]): Promise<Record<string, RemarkEvent[]>> {
  const result: Record<string, RemarkEvent[]> = {}
  const unique = [...new Set(taskIds.filter(Boolean))]
  if (!unique.length) return result

  const hashToId = new Map<string, string>()
  for (const id of unique) hashToId.set(hashAnchor(id).toLowerCase(), id)

  const CHUNK_SIZE = 50
  for (let i = 0; i < unique.length; i += CHUNK_SIZE) {
    const chunk = unique.slice(i, i + CHUNK_SIZE)
    const anchorTopics = chunk.map(id => hashAnchor(id))
    const logs = await queryRemarkLogs(DEFAULT_CHAIN_ID, {
      address: REMARK_PROXY_ADDRESS,
      topics: [REMARK_SAVED_TOPIC0, null, anchorTopics],
      fromBlock: 0,
    })
    for (const log of logs) {
      const anchor = log.rawTopics?.[2]
      const taskId = anchor ? hashToId.get(anchor) : undefined
      if (!taskId) continue
      if (!result[taskId]) result[taskId] = []
      result[taskId].push({
        txHash: log.txHash,
        poolId: log.poolId,
        taskId: log.taskId,
        senderRemark: log.senderRemark,
        receiverRemark: log.receiverRemark,
        timestamp: log.timestamp,
        blockNumber: log.blockNumber,
      })
    }
  }
  return result
}

// 用 tx_hash 查同一笔交易的 ERC20 Transfer 详情（默认 NT，可传其它代币）
export async function getTransferByTxHash(
  txHash: string,
  tokenAddress: string = DEFAULT_NT_TOKEN,
  chainId: number = DEFAULT_CHAIN_ID
): Promise<TransferDetail | null> {
  const receipt = await getReceipt(chainId, txHash)
  if (!receipt) return null

  const [transfer] = extractTokenTransfers(receipt, tokenAddress)
  if (!transfer) return null

  const blockTimestamp = await getBlockTimestamp(chainId, receipt.blockNumber)

  return { from: transfer.from, to: transfer.to, value: transfer.value, blockTimestamp }
}
