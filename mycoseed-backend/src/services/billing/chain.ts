import { Alchemy, Network } from 'alchemy-sdk'
import { keccak256, toUtf8Bytes, Interface } from 'ethers'
import { remarkSavedEventAbi } from '../../utils/remarkContract'

// ===============================================================
// 多链 / 多代币参数化读链层（PRD §8、§10）
// - 不再硬编码 token 地址；chain_id / token_address 一律由调用方传入
// - Alchemy 客户端按 chain_id 缓存
// ===============================================================

/** chain_id → Alchemy Network */
const NETWORK_BY_CHAIN_ID: Record<number, Network> = {
  1: Network.ETH_MAINNET,
  10: Network.OPT_MAINNET,
  56: Network.BNB_MAINNET,
  137: Network.MATIC_MAINNET,
  8453: Network.BASE_MAINNET,
  42161: Network.ARB_MAINNET,
  11155111: Network.ETH_SEPOLIA,
  11155420: Network.OPT_SEPOLIA,
  84532: Network.BASE_SEPOLIA,
  421614: Network.ARB_SEPOLIA,
  80002: Network.MATIC_AMOY,
  97: Network.BNB_TESTNET,
}

/** chain_id → transactions.chain 兼容列用的链名（旧表是字符串） */
const CHAIN_NAME_BY_CHAIN_ID: Record<number, string> = {
  1: 'ethereum',
  10: 'optimism',
  56: 'bnb',
  137: 'polygon',
  8453: 'base',
  42161: 'arbitrum',
  11155111: 'sepolia',
  11155420: 'optimism-sepolia',
  84532: 'base-sepolia',
  421614: 'arbitrum-sepolia',
  80002: 'polygon-amoy',
  97: 'bnb-testnet',
}

export const REMARK_PROXY_ADDRESS =
  process.env.REMARK_PROXY_ADDRESS || '0xe7c8244d80f4a3c2e4c8fe04197d38e87571df58'

/** RemarkSaved(uint256,uint256,string,string,uint256) */
export const REMARK_SAVED_TOPIC0 = keccak256(
  toUtf8Bytes('RemarkSaved(uint256,uint256,string,string,uint256)')
)

/** Transfer(address,address,uint256) */
export const TRANSFER_TOPIC0 = keccak256(toUtf8Bytes('Transfer(address,address,uint256)'))

const remarkIface = new Interface(remarkSavedEventAbi)

const clients = new Map<number, Alchemy>()

export function isChainSupported(chainId: number): boolean {
  return NETWORK_BY_CHAIN_ID[chainId] !== undefined
}

export function chainNameOf(chainId: number): string {
  return CHAIN_NAME_BY_CHAIN_ID[chainId] || `chain-${chainId}`
}

export function getChainClient(chainId: number): Alchemy {
  const network = NETWORK_BY_CHAIN_ID[chainId]
  if (!network) {
    throw new Error(`未配置的 chain_id: ${chainId}（请在 NETWORK_BY_CHAIN_ID 中登记）`)
  }
  let client = clients.get(chainId)
  if (!client) {
    client = new Alchemy({ apiKey: process.env.ALCHEMY_API_KEY, network })
    clients.set(chainId, client)
  }
  return client
}

function toHexBlock(block: number | 'latest' | 'earliest'): string {
  if (block === 'latest') return 'latest'
  if (block === 'earliest') return '0x0'
  return '0x' + Math.max(0, Math.trunc(block)).toString(16)
}

/** 锚点 uuid → 链上 uint256（keccak256(utf8(uuid))） */
export function hashAnchor(anchorId: string): string {
  return keccak256(toUtf8Bytes(anchorId))
}

export interface RemarkLog {
  txHash: string
  blockNumber: number
  blockHash: string
  logIndex: number
  poolId: string
  taskId: string
  senderRemark: string
  receiverRemark: string
  timestamp: string
  /** 原始 topics（小写），便于调用方按锚点 topic 反查 */
  rawTopics: string[]
}

/** 通用 RemarkSaved 查询（topics 由调用方给定，其余位置为 null 表示通配；元素可为数组以做 OR 匹配） */
export async function queryRemarkLogs(
  chainId: number,
  params: {
    address?: string
    topics: (string | string[] | null)[]
    fromBlock?: number
    toBlock?: number | 'latest'
  }
): Promise<RemarkLog[]> {
  const alchemy = getChainClient(chainId)
  const logs = await alchemy.core.getLogs({
    address: params.address || REMARK_PROXY_ADDRESS,
    topics: params.topics,
    fromBlock: toHexBlock(params.fromBlock ?? 0),
    toBlock: params.toBlock === undefined ? 'latest' : toHexBlock(params.toBlock),
  })

  return logs.map((log) => {
    let poolId = ''
    let taskId = ''
    let senderRemark = ''
    let receiverRemark = ''
    let timestamp = ''
    try {
      const parsed = remarkIface.parseLog({ topics: log.topics as string[], data: log.data })
      poolId = parsed?.args?.[0]?.toString() ?? ''
      taskId = parsed?.args?.[1]?.toString() ?? ''
      senderRemark = parsed?.args?.[2] ?? ''
      receiverRemark = parsed?.args?.[3] ?? ''
      timestamp = parsed?.args?.[4]?.toString() ?? ''
    } catch {
      // 解析失败不影响锚点命中判定（topic 已精确匹配）
    }
    return {
      txHash: log.transactionHash,
      blockNumber: log.blockNumber,
      blockHash: log.blockHash,
      logIndex: log.logIndex,
      poolId,
      taskId,
      senderRemark,
      receiverRemark,
      timestamp,
      rawTopics: ((log.topics ?? []) as string[]).map(t => String(t).toLowerCase()),
    }
  })
}

/**
 * 按锚点（pool_uuid = task_uuid = split.id）查 RemarkSaved 事件。
 * 两个 topic 同时精确匹配，避免误捞。
 */
export async function getRemarkLogsByAnchor(
  chainId: number,
  anchorId: string,
  opts: { remarkProxyAddress?: string; fromBlock?: number } = {}
): Promise<RemarkLog[]> {
  const anchorHash = hashAnchor(anchorId)
  return queryRemarkLogs(chainId, {
    address: opts.remarkProxyAddress || REMARK_PROXY_ADDRESS,
    topics: [REMARK_SAVED_TOPIC0, anchorHash, anchorHash],
    fromBlock: opts.fromBlock ?? 0,
  })
}

export interface RawContractLog {
  address: string
  topics: string[]
  data: string
  logIndex: number
  txHash: string
  blockNumber: number
  blockHash: string
}

/**
 * 通用合约事件查询（PRD §10、附录 B）：托管合约的
 * EscrowIn / Payout / Refund / FeeAccrued / SettlementWithdrawn 靠事件对账。
 */
export async function getContractLogs(
  chainId: number,
  params: {
    address: string
    /** 每个位置可为单值或「或」数组（ethers getLogs 语义） */
    topics: (string | string[] | null)[]
    fromBlock?: number
    toBlock?: number | 'latest'
  }
): Promise<RawContractLog[]> {
  const alchemy = getChainClient(chainId)
  const logs = await alchemy.core.getLogs({
    address: params.address,
    topics: params.topics,
    fromBlock: toHexBlock(params.fromBlock ?? 0),
    toBlock: params.toBlock === undefined ? 'latest' : toHexBlock(params.toBlock),
  })

  return logs.map((log) => ({
    address: log.address,
    topics: (log.topics ?? []) as string[],
    data: log.data,
    logIndex: log.logIndex,
    txHash: log.transactionHash,
    blockNumber: log.blockNumber,
    blockHash: log.blockHash,
  }))
}

export interface ChainReceipt {
  txHash: string
  status: number
  blockNumber: number
  blockHash: string
  from: string
  logs: { address: string; topics: string[]; data: string; logIndex: number }[]
}

export async function getReceipt(chainId: number, txHash: string): Promise<ChainReceipt | null> {
  const alchemy = getChainClient(chainId)
  const receipt = await alchemy.core.getTransactionReceipt(txHash)
  if (!receipt) return null
  return {
    txHash: receipt.transactionHash,
    status: receipt.status ?? 0,
    blockNumber: receipt.blockNumber,
    blockHash: receipt.blockHash,
    from: receipt.from,
    logs: receipt.logs.map((log) => ({
      address: log.address,
      topics: log.topics as string[],
      data: log.data,
      logIndex: log.logIndex,
    })),
  }
}

export interface TokenTransferLog {
  txHash: string
  logIndex: number
  from: string
  to: string
  /** 代币最小单位整数字符串 */
  value: string
  blockNumber: number
  blockHash: string
}

/**
 * 从 receipt 中抽取某代币的全部 ERC20 Transfer（PRD §10.2 第 1 步过滤）。
 * 注意：这里只做「代币地址 + Transfer 事件签名」过滤，to/amount 匹配由对账引擎负责。
 */
export function extractTokenTransfers(
  receipt: ChainReceipt,
  tokenAddress: string
): TokenTransferLog[] {
  const want = tokenAddress.toLowerCase()
  const result: TokenTransferLog[] = []
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== want) continue
    if (!log.topics || log.topics[0] !== TRANSFER_TOPIC0) continue
    if (log.topics.length < 3) continue
    result.push({
      txHash: receipt.txHash,
      logIndex: log.logIndex,
      from: '0x' + log.topics[1].slice(26),
      to: '0x' + log.topics[2].slice(26),
      value: BigInt(log.data === '0x' ? 0 : log.data).toString(),
      blockNumber: receipt.blockNumber,
      blockHash: receipt.blockHash,
    })
  }
  return result
}

export async function getLatestBlockNumber(chainId: number): Promise<number> {
  return getChainClient(chainId).core.getBlockNumber()
}

export async function getBlockHash(chainId: number, blockNumber: number): Promise<string | null> {
  const block = await getChainClient(chainId).core.getBlock(blockNumber)
  return block ? block.hash : null
}

export async function getBlockTimestamp(chainId: number, blockNumber: number): Promise<string> {
  const block = await getChainClient(chainId).core.getBlock(blockNumber)
  return block ? new Date(block.timestamp * 1000).toISOString() : new Date().toISOString()
}
