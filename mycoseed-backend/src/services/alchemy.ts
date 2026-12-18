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
