<template>
  <div class="min-h-screen pb-32">
    <header class="sticky top-0 z-40 bg-card border-b border-border px-4 py-3 flex items-center gap-3">
      <button type="button" class="p-2 -ml-2 rounded-xl hover:bg-input-bg" @click="router.back()">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <h1 class="text-lg font-bold text-text-title flex-1">账单详情</h1>
      <NuxtLink to="/bills" class="text-sm text-primary font-medium">全部账单</NuxtLink>
    </header>

    <div v-if="loading" class="p-8 text-center text-text-placeholder">加载中…</div>

    <div v-else-if="bill" class="max-w-2xl mx-auto px-4 py-4 space-y-4">
      <!-- 概览 -->
      <div class="rounded-2xl border border-border bg-card p-4">
        <div class="flex items-center justify-between">
          <span class="text-xs px-2 py-0.5 rounded-full" :class="billStatusClass(bill.status)">
            {{ billStatusText(bill.status) }}
          </span>
          <span class="text-xs text-text-placeholder">{{ formatDate(bill.created_at) }}</span>
        </div>
        <div class="mt-3 text-2xl font-bold text-text-title">
          {{ weiToToken(bill.total_amount_text ?? bill.total_amount, bill.decimals) }} {{ symbol }}
        </div>
        <div class="text-xs text-text-placeholder mt-1">
          {{ bill.payment_mode_snapshot === 'direct' ? '点对点直付（无服务费）' : '托管分账' }}
          <span v-if="bill.expires_at"> · 预占至 {{ formatDate(bill.expires_at) }}</span>
        </div>
      </div>

      <!-- 条目 -->
      <section>
        <h2 class="text-sm font-bold text-text-body mb-2">条目（{{ items.length }}）</h2>
        <div class="rounded-2xl border border-border bg-card divide-y divide-border">
          <div v-for="it in items" :key="it.id" class="p-4">
            <div class="flex items-start justify-between gap-3">
              <div class="flex-1 min-w-0">
                <div class="font-medium text-text-title">{{ it.title_snapshot }}</div>
                <div class="text-xs text-text-placeholder mt-0.5">
                  {{ scopeText(itemScope(it.item_type)) }}
                  · {{ weiToToken(it.unit_price_text, decimals) }} {{ symbol }} × {{ it.quantity }}
                </div>
                <div class="flex flex-wrap gap-2 mt-1.5 text-xs">
                  <span
                    class="px-2 py-0.5 rounded-full"
                    :class="it.validity === 'valid' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'"
                  >
                    {{ itemValidityText(it.validity) }}
                  </span>
                  <span v-if="it.item_type === 'marketplace_listing'" class="px-2 py-0.5 rounded-full bg-input-bg text-text-body">
                    履约：{{ fulfillmentText(it.fulfillment_status) }}
                  </span>
                </div>
              </div>
              <div class="text-right shrink-0">
                <div class="font-bold text-text-title">
                  {{ weiToToken(it.amount_text, decimals) }} {{ symbol }}
                </div>
              </div>
            </div>

            <!-- 活动报名凭证（含二维码） -->
            <button
              v-if="it.item_type === 'event_registration' && it.status === 'checked_out'"
              type="button"
              class="mt-2 text-xs text-primary font-medium"
              @click="voucherItem = it"
            >
              查看报名凭证 ›
            </button>

            <!-- 商城履约操作（PRD §12.8） -->
            <div v-if="it.item_type === 'marketplace_listing' && it.status === 'checked_out'" class="mt-2 flex gap-2">
              <PixelButton
                v-if="isSellerOf(it) && !it.fulfillment_status"
                variant="secondary"
                size="sm"
                @click="setFulfillment(it, 'pending_shipment')"
              >
                标记待发货
              </PixelButton>
              <PixelButton
                v-if="isSellerOf(it) && it.fulfillment_status === 'pending_shipment'"
                variant="secondary"
                size="sm"
                @click="setFulfillment(it, 'shipped')"
              >
                标记已发货
              </PixelButton>
              <PixelButton
                v-if="it.fulfillment_status === 'shipped'"
                variant="secondary"
                size="sm"
                @click="setFulfillment(it, 'completed')"
              >
                {{ isSellerOf(it) ? '标记已完成' : '确认收货' }}
              </PixelButton>
            </div>
          </div>
        </div>
      </section>

      <!-- 支付单 -->
      <section>
        <h2 class="text-sm font-bold text-text-body mb-2">支付单（{{ orders.length }}）</h2>
        <div class="space-y-3">
          <div v-for="o in orders" :key="o.id" class="rounded-2xl border border-border bg-card p-4 space-y-3">
            <div class="flex items-center justify-between">
              <div>
                <div class="font-bold text-text-title">{{ scopeText(o.scope) }}</div>
                <div class="text-xs text-text-placeholder">收款方 {{ formatAddress(o.payee_address) }}</div>
              </div>
              <div class="text-right">
                <div class="font-bold text-text-title">{{ weiToToken(o.amount_text, o.decimals) }} {{ symbol }}</div>
                <div class="text-xs px-2 py-0.5 rounded-full inline-block mt-0.5" :class="orderStatusClass(o.status)">
                  {{ orderStatusText(o.status) }}
                </div>
              </div>
            </div>

            <BillingFeeBreakdown
              :fee="o.fee_snapshot"
              :mode="bill.payment_mode_snapshot"
              :decimals="o.decimals"
              :symbol="symbol"
              :is-payee="o.payee_user_id === currentUserId"
              :gross-fallback="o.amount_text"
            />

            <!-- splits / 链上 tx -->
            <div v-if="splitsOf(o.id).length" class="text-xs space-y-1">
              <div v-for="s in splitsOf(o.id)" :key="s.id" class="flex items-center justify-between gap-2">
                <span class="text-text-placeholder">
                  {{ splitRoleText(s.role) }} · {{ formatAddress(s.to_address) }}
                </span>
                <span class="flex items-center gap-2">
                  <span class="text-text-body">{{ weiToToken(s.amount_text, s.decimals) }} {{ symbol }}</span>
                  <a
                    v-if="txUrl(s.chain_id, s.tx_hash)"
                    :href="txUrl(s.chain_id, s.tx_hash)!"
                    target="_blank"
                    rel="noopener"
                    class="text-primary"
                  >
                    链上记录 ↗
                  </a>
                </span>
              </div>
            </div>

            <div class="flex flex-wrap gap-2 pt-1">
              <PixelButton
                v-if="canContinuePay(o)"
                variant="primary"
                size="sm"
                :disabled="busyOrderId === o.id"
                @click="continuePay(o)"
              >
                继续付款
              </PixelButton>
              <PixelButton variant="secondary" size="sm" @click="downloadReceipt(o)">下载收据</PixelButton>
            </div>
          </div>
        </div>
      </section>

      <!-- 退款 / 取消（PRD §12.7） -->
      <section class="rounded-2xl border border-border bg-card p-4 space-y-3">
        <h2 class="text-sm font-bold text-text-body">退款与取消</h2>
        <p class="text-xs text-text-placeholder">
          链上转账不可逆；点对点直付模式下平台仅协调，不垫付。
        </p>
        <div class="flex flex-wrap gap-2">
          <PixelButton
            v-if="canCancel"
            variant="ghost"
            size="sm"
            :disabled="busy"
            @click="doCancelBill"
          >
            取消未付款账单
          </PixelButton>
          <PixelButton
            v-if="canRefund"
            variant="danger"
            size="sm"
            :disabled="busy"
            @click="refundOpen = true"
          >
            申请退款
          </PixelButton>
        </div>
        <p v-if="refundMessage" class="text-sm text-green-600">{{ refundMessage }}</p>
        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
      </section>
    </div>

    <!-- 退款申请弹窗 -->
    <Transition name="modal">
      <div v-if="refundOpen" class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" @click.self="refundOpen = false">
        <div class="bg-card rounded-3xl shadow-soft-lg max-w-sm w-full p-6 space-y-4">
          <h3 class="text-lg font-bold text-text-title">申请退款</h3>
          <p class="text-xs text-text-placeholder">
            链上转账不可逆，点对点直付下平台仅协调卖家退款，不垫付。
          </p>
          <textarea
            v-model="refundReason"
            rows="3"
            placeholder="请填写退款原因"
            class="w-full px-3 py-2 bg-input-bg border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
          />
          <div class="flex gap-3">
            <PixelButton variant="secondary" block :disabled="busy" @click="refundOpen = false">取消</PixelButton>
            <PixelButton variant="danger" block :disabled="busy" @click="submitRefund">
              {{ busy ? '提交中…' : '提交申请' }}
            </PixelButton>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 活动报名凭证 -->
    <Transition name="modal">
      <div v-if="voucherItem" class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" @click.self="voucherItem = null">
        <div class="bg-card rounded-3xl shadow-soft-lg max-w-sm w-full p-6 text-center space-y-3">
          <h3 class="text-lg font-bold text-text-title">活动报名凭证</h3>
          <div class="text-sm text-text-body">{{ voucherItem.title_snapshot }}</div>
          <div class="mx-auto w-40 h-40 bg-white border border-border p-2">
            <img v-if="voucherQr" :src="voucherQr" alt="报名凭证二维码" class="w-full h-full" />
          </div>
          <div class="text-xs text-text-placeholder">
            数量 {{ voucherItem.quantity }} · 凭证号 {{ shortId(voucherItem.id) }}
          </div>
          <PixelButton variant="secondary" block @click="voucherItem = null">关闭</PixelButton>
        </div>
      </div>
    </Transition>

    <BillingPaymentDialog
      :open="dialogOpen"
      :bill-id="billId"
      :order="dialogOrder"
      :symbol="symbol"
      @close="dialogOpen = false"
      @confirmed="onDialogDone"
      @held="onDialogDone"
      @cancelled="onDialogDone"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PixelButton from '~/components/pixel/PixelButton.vue'
import BillingFeeBreakdown from '~/components/billing/BillingFeeBreakdown.vue'
import BillingPaymentDialog from '~/components/billing/BillingPaymentDialog.vue'
import type {
  BillDetail,
  BillItemRow,
  FulfillmentStatus,
  PaymentOrderRow,
  PaymentSplitRow,
} from '~/utils/api'
import { weiToToken, formatAddress } from '~/utils/display'
import {
  billStatusText,
  fulfillmentText,
  itemValidityText,
  orderStatusClass,
  orderStatusText,
  scopeText,
  itemScope,
  splitRoleText,
  txUrl,
  type PaymentDialogOrder,
} from '~/composables/useBilling'

definePageMeta({ layout: 'default', middleware: 'auth' })

const route = useRoute()
const router = useRouter()
const api = useApi()
const userStore = useUserStore()

const billId = computed(() => String(route.params.id))
const currentUserId = computed(() => userStore.user?.id ?? '')

const loading = ref(true)
const busy = ref(false)
const busyOrderId = ref<string | null>(null)
const error = ref<string | null>(null)
const detail = ref<BillDetail | null>(null)

const refundOpen = ref(false)
const refundReason = ref('')
const refundMessage = ref('')
const voucherItem = ref<BillItemRow | null>(null)

const dialogOpen = ref(false)
const dialogOrder = ref<PaymentDialogOrder | null>(null)

const bill = computed(() => detail.value?.bill ?? null)
const items = computed(() => detail.value?.items ?? [])
const orders = computed(() => detail.value?.orders ?? [])
const symbol = computed(() => bill.value?.currency || 'NT')
const decimals = computed(() => Number(bill.value?.decimals ?? 18))

function billStatusClass(status: string) {
  const map: Record<string, string> = {
    open: 'bg-amber-100 text-amber-700',
    checkout: 'bg-blue-100 text-blue-700',
    paid: 'bg-green-100 text-green-700',
    refunding: 'bg-blue-100 text-blue-700',
    refunded: 'bg-input-bg text-text-placeholder',
    cancelled: 'bg-input-bg text-text-placeholder',
    expired: 'bg-input-bg text-text-placeholder',
  }
  return map[status] ?? 'bg-input-bg text-text-body'
}

function shortId(id: string) {
  return id.length > 8 ? `${id.slice(0, 8)}…` : id
}

function formatDate(iso: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

function splitsOf(orderId: string): PaymentSplitRow[] {
  return (detail.value?.splits ?? []).filter((s) => s.payment_order_id === orderId)
}

function isSellerOf(it: BillItemRow) {
  return Boolean(it.seller_id) && it.seller_id === currentUserId.value
}

const canContinuePay = (o: PaymentOrderRow) =>
  ['created', 'awaiting', 'confirming', 'partially_confirmed'].includes(String(o.status))

const hasPaidOrder = computed(() =>
  orders.value.some((o) => ['confirmed', 'partially_confirmed'].includes(String(o.status)))
)
const canCancel = computed(() => !hasPaidOrder.value && ['open', 'checkout'].includes(String(bill.value?.status)))
const canRefund = computed(() => hasPaidOrder.value && !['refunded'].includes(String(bill.value?.status)))

const voucherQr = computed(() => {
  const it = voucherItem.value
  if (!it) return ''
  const data = `MYCOSEED-VOUCHER:${billId.value}:${it.id}`
  return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(data)}`
})

async function load() {
  try {
    detail.value = await api.getBillDetail(billId.value)
  } catch (e) {
    error.value = (e as Error).message || '加载失败'
  } finally {
    loading.value = false
  }
}

async function setFulfillment(it: BillItemRow, status: FulfillmentStatus) {
  if (busy.value) return
  busy.value = true
  error.value = null
  try {
    const res = await api.setBillItemFulfillment(billId.value, it.id, status)
    if (!res.ok) {
      error.value = fulfillmentErrorText(res.reason)
      return
    }
    await load()
  } catch (e) {
    error.value = (e as Error).message || '操作失败'
  } finally {
    busy.value = false
  }
}

function fulfillmentErrorText(reason: string | undefined) {
  const map: Record<string, string> = {
    not_marketplace_item: '仅商城条目支持履约操作',
    item_not_paid: '该条目尚未完成付款',
    order_not_confirmed: '支付单尚未确认收款',
    forbidden: '没有权限执行该操作',
    invalid_transition: '当前状态不允许该操作',
    state_changed: '状态已变化，请刷新后重试',
  }
  return reason ? map[reason] ?? reason : '操作失败'
}

async function continuePay(o: PaymentOrderRow) {
  if (busyOrderId.value) return
  busyOrderId.value = o.id
  error.value = null
  try {
    const res = await api.retryPaymentOrder(o.id)
    dialogOrder.value = {
      orderId: o.id,
      amount: o.amount_text,
      decimals: o.decimals,
      payeeAddress: o.payee_address,
      scope: o.scope,
      bearer: o.bearer,
      feeSnapshot: o.fee_snapshot,
      paymentLinks: res.paymentLinks,
    }
    dialogOpen.value = true
  } catch (e) {
    error.value = (e as Error).message || '获取付款链接失败'
  } finally {
    busyOrderId.value = null
  }
}

async function onDialogDone() {
  dialogOpen.value = false
  await load()
}

async function doCancelBill() {
  if (busy.value) return
  busy.value = true
  error.value = null
  try {
    await api.cancelBill(billId.value)
    await load()
  } catch (e) {
    error.value = (e as Error).message || '取消失败'
  } finally {
    busy.value = false
  }
}

async function submitRefund() {
  if (busy.value) return
  busy.value = true
  error.value = null
  try {
    const res = await api.requestBillRefund(billId.value, {
      reason: refundReason.value.trim() || undefined,
    })
    if (res.ok) {
      refundMessage.value = `退款申请已提交（${res.refunds.length} 笔），平台将协调处理。`
      refundOpen.value = false
      refundReason.value = ''
    } else {
      error.value =
        res.reason === 'refund_already_requested' ? '该支付单已有退款申请在处理中' : '暂无可退款的支付单'
      refundOpen.value = false
    }
  } catch (e) {
    error.value = (e as Error).message || '提交失败'
  } finally {
    busy.value = false
  }
}

/** 收据：生成本地 HTML 文件下载（PRD §12.4） */
function downloadReceipt(o: PaymentOrderRow) {
  const rows = splitsOf(o.id)
    .map(
      (s) =>
        `<tr><td>${splitRoleText(s.role)}</td><td>${s.to_address}</td><td>${weiToToken(
          s.amount_text,
          s.decimals
        )} ${symbol.value}</td><td>${s.status}</td><td>${s.tx_hash ?? '—'}</td></tr>`
    )
    .join('')
  const itemRows = items.value
    .filter((it) => it.payment_order_id === o.id)
    .map(
      (it) =>
        `<tr><td>${escapeHtml(it.title_snapshot)}</td><td>${it.quantity}</td><td>${weiToToken(
          it.amount_text,
          decimals.value
        )} ${symbol.value}</td></tr>`
    )
    .join('')

  const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8" /><title>收据 ${o.id}</title>
<style>body{font-family:sans-serif;padding:24px;color:#222}h1{font-size:18px}table{border-collapse:collapse;width:100%;margin-top:12px;font-size:13px}td,th{border:1px solid #ddd;padding:6px 8px;text-align:left}</style>
</head><body>
<h1>MycoSeed 支付收据</h1>
<p>支付单号：${o.id}<br/>账单号：${billId.value}<br/>类目：${scopeText(o.scope)}<br/>收款方：${o.payee_address}<br/>状态：${orderStatusText(o.status)}<br/>创建时间：${formatDate(o.created_at)}</p>
<p><strong>应付金额：${weiToToken(o.amount_text, o.decimals)} ${symbol.value}</strong></p>
<h2 style="font-size:15px">条目</h2>
<table><tr><th>名称</th><th>数量</th><th>金额</th></tr>${itemRows}</table>
<h2 style="font-size:15px">链上转账单元</h2>
<table><tr><th>角色</th><th>收款地址</th><th>金额</th><th>状态</th><th>交易哈希</th></tr>${rows}</table>
<p style="margin-top:16px;font-size:12px;color:#888">本收据由系统生成，链上交易为最终凭证。</p>
</body></html>`

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `receipt-${o.id}.html`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string
  )
}

onMounted(load)
</script>

<style scoped>
.modal-enter-active,
.modal-leave-active {
  transition: all 0.25s ease;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
</style>
