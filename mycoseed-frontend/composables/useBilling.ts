// composables/useBilling.ts
// 账单系统展示工具（PRD §12.3 / §12.5）：状态文案、金额格式化、链上浏览器链接。
import { weiToToken, formatAddress } from '~/utils/display'
import type {
  BillItemValidity,
  BillStatus,
  BillingPaymentLink,
  FeeSnapshot,
  FulfillmentStatus,
  PaymentOrderStatus,
  PaymentScope,
  PaymentSplitRole,
} from '~/utils/api'

/** 付款进度弹窗所需的单笔支付信息（结算结果或账单详情均可映射到此结构） */
export interface PaymentDialogOrder {
  orderId: string
  amount: string
  decimals: number
  payeeAddress: string
  scope: string
  bearer: string
  feeSnapshot: FeeSnapshot | null
  paymentLinks: BillingPaymentLink[]
}

/** 支付单状态 → UI 文案（PRD §12.3 定稿） */
export function orderStatusText(status: PaymentOrderStatus | string): string {
  const map: Record<string, string> = {
    created: '待付款',
    awaiting: '未付款',
    confirming: '已检测到付款，等待确认',
    confirmed: '已收款 ✅',
    partially_confirmed: '部分已确认，等待其余确认',
    reorged: '异常处理中',
    cancelled: '已取消',
    expired: '已过期',
    refunded: '已退款',
  }
  return map[String(status)] ?? String(status)
}

/** 支付单状态 → 颜色（用于 badge） */
export function orderStatusClass(status: PaymentOrderStatus | string): string {
  const map: Record<string, string> = {
    created: 'bg-input-bg text-text-body',
    awaiting: 'bg-amber-100 text-amber-700',
    confirming: 'bg-blue-100 text-blue-700',
    confirmed: 'bg-green-100 text-green-700',
    partially_confirmed: 'bg-blue-100 text-blue-700',
    reorged: 'bg-red-100 text-red-700',
    cancelled: 'bg-input-bg text-text-placeholder',
    expired: 'bg-input-bg text-text-placeholder',
    refunded: 'bg-input-bg text-text-placeholder',
  }
  return map[String(status)] ?? 'bg-input-bg text-text-body'
}

export function billStatusText(status: BillStatus | string): string {
  const map: Record<string, string> = {
    open: '购物车中',
    checkout: '待付款',
    paid: '已付款',
    refunding: '退款中',
    refunded: '已退款',
    cancelled: '已取消',
    expired: '已过期',
  }
  return map[String(status)] ?? String(status)
}

/** 条目失效原因（PRD §12.1 置灰 + 原因） */
export function itemValidityText(validity: BillItemValidity | string): string {
  const map: Record<string, string> = {
    valid: '有效',
    invalid_sold: '已售出',
    invalid_expired: '已过期',
    invalid_removed: '已下架',
    invalid_price_changed: '价格已变化',
    unavailable: '不可用',
  }
  return map[String(validity)] ?? String(validity)
}

export function fulfillmentText(status: FulfillmentStatus | null | undefined): string {
  const map: Record<string, string> = {
    pending_shipment: '待发货',
    shipped: '已发货',
    completed: '已完成',
  }
  return status ? map[String(status)] ?? String(status) : '—'
}

/** bill_items.item_type → 类目（PRD §7.4 跨类目映射） */
export function itemScope(itemType: string): PaymentScope {
  if (itemType === 'marketplace_listing') return 'marketplace'
  if (itemType === 'task_escrow') return 'task'
  return 'event'
}

export function scopeText(scope: PaymentScope | string): string {
  const map: Record<string, string> = { marketplace: '商城', event: '活动', task: '任务' }
  return map[String(scope)] ?? String(scope)
}

export function splitRoleText(role: PaymentSplitRole | string): string {
  const map: Record<string, string> = {
    payout: '货款',
    escrow_in: '托管入金',
    refund: '退款',
  }
  return map[String(role)] ?? String(role)
}

/** 结算失败原因 code → 文案（PRD §15） */
export function checkoutErrorText(code: string | undefined): string {
  const map: Record<string, string> = {
    no_items: '购物车为空',
    all_items_invalid: '全部商品已失效',
    payee_wallet_missing: '收款方未绑定钱包地址',
    insufficient_stock: '库存不足',
    billing_disabled: '该社区未开启账单系统',
    token_not_configured: '社区未配置收款代币',
    community_not_found: '社区不存在',
    bill_not_open: '账单已结算，请先挂回购物车',
  }
  return code ? map[code] ?? code : '结算失败'
}

const EXPLORERS: Record<number, string> = {
  1: 'https://etherscan.io',
  10: 'https://optimistic.etherscan.io',
  56: 'https://bscscan.com',
  137: 'https://polygonscan.com',
  8453: 'https://basescan.org',
  42161: 'https://arbiscan.io',
}

export function txUrl(chainId: number | undefined, txHash: string | null | undefined): string | null {
  if (!txHash) return null
  const base = EXPLORERS[Number(chainId)] ?? EXPLORERS[10]
  return `${base}/tx/${txHash}`
}

export function useBilling() {
  return {
    orderStatusText,
    orderStatusClass,
    billStatusText,
    itemValidityText,
    fulfillmentText,
    scopeText,
    itemScope,
    splitRoleText,
    checkoutErrorText,
    txUrl,
    weiToToken,
    formatAddress,
  }
}
