import crypto from 'crypto'
import { logPaymentEvent } from './events'

// ===============================================================
// SEMI 固定金额付款链接（PRD §11、附录 A）
//
// ★ 单位约定（PRD §11.5）：DB 内一律代币最小单位整数；
//   传给 SEMI 的 amount 是「十进制代币单位字符串」，由 BAI 用 BigInt 换算。
//
// state 由 BAI 生成并「入库」：P0 未给 payment_splits 加 state 列，
// 这里写进 payment_events（event_type='payment_link_created'）；
// 回跳验签与 state 校验属 P5（§17 P5：return_url + 签名 + 回跳处理）。
// ===============================================================

const SEMI_BASE_URL = process.env.SEMI_TRANSFER_URL ?? 'https://semi.im/transfer'

/** 代币最小单位整数 → 十进制代币单位字符串（如 200000000000000000000 → "200"） */
export function formatUnits(value: bigint, decimals: number): string {
  if (decimals <= 0) return value.toString()
  const negative = value < 0n
  const abs = negative ? -value : value
  const base = 10n ** BigInt(decimals)
  const intPart = abs / base
  const fracPart = abs % base
  const fracStr = fracPart.toString().padStart(decimals, '0').replace(/0+$/, '')
  const out = fracStr ? `${intPart}.${fracStr}` : intPart.toString()
  return negative ? `-${out}` : out
}

/** 十进制代币单位字符串 → 最小单位整数（回跳/人工核对用） */
export function parseUnits(value: string, decimals: number): bigint {
  const trimmed = (value ?? '').trim()
  if (!trimmed) return 0n
  const negative = trimmed.startsWith('-')
  const body = negative ? trimmed.slice(1) : trimmed
  const [intPart = '0', fracPart = ''] = body.split('.')
  const frac = (fracPart + '0'.repeat(decimals)).slice(0, decimals)
  const result = BigInt(intPart || '0') * 10n ** BigInt(decimals) + BigInt(frac || '0')
  return negative ? -result : result
}

/** 防重放 state：nonce（PRD §11.3） */
export function generateState(): string {
  return crypto.randomBytes(16).toString('hex')
}

export interface PaymentLinkInput {
  billId: string
  orderId: string
  splitId: string
  chainId: number
  tokenAddress: string
  toAddress: string
  /** 付款方应付（代币最小单位整数字符串） */
  amountWei: string
  decimals: number
  returnUrl?: string
  memo?: string
  state?: string
}

export interface PaymentLink {
  splitId: string
  url: string
  state: string
  /** 十进制代币单位字符串（前端展示核对用） */
  amountDisplay: string
}

/**
 * 生成固定金额付款链接，并把 state 落审计表（PRD §11.3「由 BAI 生成并入库」）。
 */
export async function createPaymentLink(input: PaymentLinkInput): Promise<PaymentLink> {
  const state = input.state ?? generateState()
  const amountDisplay = formatUnits(BigInt(input.amountWei), input.decimals)
  const memo = input.memo ?? `BILL:${input.billId}`
  const returnUrl = input.returnUrl ?? process.env.BILLING_RETURN_URL

  const params = new URLSearchParams({
    chain_id: String(input.chainId),
    token_address: input.tokenAddress,
    to: input.toAddress,
    amount: amountDisplay,
    pool_uuid: input.splitId,
    task_uuid: input.splitId,
    memo,
    metadata: JSON.stringify({ bill_id: input.billId, order_id: input.orderId }),
    fixed_amount: 'true',
    order_ref: input.splitId,
    state,
  })
  if (returnUrl) params.set('return_url', returnUrl)

  await logPaymentEvent({
    entityType: 'payment_split',
    entityId: input.splitId,
    eventType: 'payment_link_created',
    payload: {
      state,
      orderId: input.orderId,
      billId: input.billId,
      amountWei: input.amountWei,
      amountDisplay,
      toAddress: input.toAddress,
      returnUrl: returnUrl ?? null,
      created_at: new Date().toISOString(),
    },
  })

  return { splitId: input.splitId, url: `${SEMI_BASE_URL}?${params.toString()}`, state, amountDisplay }
}
