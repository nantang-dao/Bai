import { Contract, JsonRpcProvider, formatUnits } from 'ethers'

/** NT on Optimism — same address as frontend / alchemy helpers */
export const NT_TOKEN_ADDRESS =
  process.env.NT_TOKEN_ADDRESS || '0x7563cb33148cD2b929ed85e69F697be13b515Bd0'

const ERC20_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function decimals() view returns (uint8)',
]

function optimismRpcUrl(): string {
  if (process.env.OPTIMISM_RPC_URL) return process.env.OPTIMISM_RPC_URL
  if (process.env.ALCHEMY_API_KEY) {
    return `https://opt-mainnet.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`
  }
  return 'https://mainnet.optimism.io'
}

// 复用 provider / decimals，避免每次请求新建连接与重复 decimals 调用
let cachedProvider: JsonRpcProvider | null = null
let cachedDecimals: number | null = null

function getProvider(): JsonRpcProvider {
  if (!cachedProvider) {
    cachedProvider = new JsonRpcProvider(optimismRpcUrl(), 10, { staticNetwork: true })
  }
  return cachedProvider
}

/**
 * Read NT ERC20 balance for a wallet on Optimism.
 * Returns human-readable string, or null on missing address / read failure.
 */
export async function getNtBalanceForAddress(
  walletAddress: string | null | undefined
): Promise<string | null> {
  const addr = String(walletAddress || '').trim()
  if (!addr || !addr.startsWith('0x') || addr.length < 10) return null

  try {
    const provider = getProvider()
    const token = new Contract(NT_TOKEN_ADDRESS, ERC20_ABI, provider)
    const decimalsPromise: Promise<number> = cachedDecimals != null
      ? Promise.resolve(cachedDecimals)
      : (token.decimals() as Promise<number>).catch(() => 18).then((d) => {
          cachedDecimals = d
          return d
        })
    const [raw, decimals] = await Promise.all([
      token.balanceOf(addr) as Promise<bigint>,
      decimalsPromise,
    ])
    const formatted = formatUnits(raw, Number(decimals) || 18)
    // trim trailing zeros but keep at least one digit
    const n = Number(formatted)
    if (!Number.isFinite(n) || n <= 0) return '0'
    return formatted.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '')
  } catch (e) {
    console.error('[ntBalance] balanceOf failed:', e)
    return null
  }
}
