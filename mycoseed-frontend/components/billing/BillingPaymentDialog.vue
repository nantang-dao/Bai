<template>
  <Transition name="modal">
    <div
      v-if="open && order"
      class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      @click.self="onClose"
    >
      <div class="bg-card rounded-3xl shadow-soft-lg max-w-sm w-full max-h-[90vh] overflow-y-auto">
        <div class="p-6 space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-bold text-text-title">付款进度</h3>
            <span class="text-xs px-2 py-0.5 rounded-full" :class="statusClass">{{ statusText }}</span>
          </div>

          <!-- 金额 / 收款方 -->
          <div class="rounded-2xl border border-border bg-input-bg/60 p-3 text-sm space-y-1">
            <div class="flex justify-between">
              <span class="text-text-body">应付金额</span>
              <span class="font-bold text-text-title">{{ amountDisplay }} {{ symbol }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-text-body">收款方</span>
              <span class="font-medium text-text-body">{{ shortPayee }}</span>
            </div>
            <div v-if="progressText" class="text-xs text-text-placeholder pt-1">{{ progressText }}</div>
          </div>

          <!-- 状态说明 -->
          <p class="text-sm text-text-body">{{ statusHint }}</p>

          <!-- 被浏览器拦截 / 需要手动打开 -->
          <div v-if="blocked || links.length > 0" class="space-y-2">
            <p v-if="blocked" class="text-sm text-amber-600">
              付款窗口被浏览器拦截，请点击下方链接打开 SEMI 付款页。
            </p>
            <a
              v-for="l in links"
              :key="l.splitId"
              :href="l.url"
              target="_blank"
              rel="noopener"
              class="block w-full text-center py-2.5 rounded-xl bg-primary text-white font-medium"
            >
              点击打开付款页（{{ l.amountDisplay }} {{ symbol }}）
            </a>
          </div>

          <!-- 未付款：三选一 -->
          <div v-if="isUnpaid" class="space-y-2 pt-1">
            <PixelButton variant="primary" block @click="retryPay">再次尝试付款</PixelButton>
            <PixelButton variant="secondary" block :disabled="busy" @click="holdToCart">
              挂到购物车（稍后付）
            </PixelButton>
            <PixelButton variant="ghost" block :disabled="busy" @click="cancelOrder">取消本笔</PixelButton>
          </div>

          <!-- 已确认 -->
          <div v-else-if="isConfirmed" class="pt-1">
            <PixelButton variant="success" block @click="onConfirmedContinue">继续</PixelButton>
          </div>

          <div v-else class="pt-1">
            <PixelButton variant="secondary" block :disabled="busy" @click="onClose">关闭</PixelButton>
          </div>

          <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
          <p class="text-xs text-text-placeholder">
            链上确认需要时间，关闭后可在「账单中心」继续付款。
          </p>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import PixelButton from '~/components/pixel/PixelButton.vue'
import type { PaymentOrderStatus } from '~/utils/api'
import { weiToToken, formatAddress } from '~/utils/display'
import { orderStatusText, orderStatusClass, type PaymentDialogOrder } from '~/composables/useBilling'

const props = withDefaults(
  defineProps<{
    open: boolean
    billId: string
    order: PaymentDialogOrder | null
    symbol?: string
  }>(),
  { symbol: 'NT' }
)

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'confirmed', orderId: string): void
  (e: 'held'): void
  (e: 'cancelled'): void
}>()

const api = useApi()

const POLL_INTERVAL_MS = 4000
const MAX_POLL_MS = 5 * 60 * 1000

const status = ref<PaymentOrderStatus>('awaiting')
const blocked = ref(false)
const busy = ref(false)
const error = ref<string | null>(null)
const elapsedMs = ref(0)
const splitCount = ref({ confirmed: 0, total: 0 })

let timer: ReturnType<typeof setTimeout> | null = null
let startedAt = 0

const links = computed(() => props.order?.paymentLinks ?? [])
const statusText = computed(() => orderStatusText(status.value))
const statusClass = computed(() => orderStatusClass(status.value))

const amountDisplay = computed(() =>
  props.order ? weiToToken(props.order.amount, props.order.decimals) : '0'
)
const shortPayee = computed(() =>
  props.order?.payeeAddress ? formatAddress(props.order.payeeAddress) : '—'
)

const isUnpaid = computed(() =>
  ['created', 'awaiting'].includes(String(status.value))
)
const isConfirmed = computed(() => String(status.value) === 'confirmed')

const progressText = computed(() => {
  if (splitCount.value.total <= 0) return ''
  return `链上转账单元：${splitCount.value.confirmed}/${splitCount.value.total} 已确认`
})

const statusHint = computed(() => {
  switch (String(status.value)) {
    case 'created':
    case 'awaiting':
      return '尚未检测到付款。请在 SEMI 页面完成固定金额付款。'
    case 'confirming':
      return '已检测到付款，正在等待链上确认，请勿重复付款。'
    case 'partially_confirmed':
      return '部分已确认，请等待其余转账单元确认。'
    case 'confirmed':
      return '已收款，付款完成 ✅'
    case 'reorged':
      return '链上出现异常（可能回滚），已进入人工处理，请联系客服。'
    case 'expired':
      return '付款已超时，可回到账单中心重新发起。'
    case 'cancelled':
      return '该笔已取消。'
    default:
      return ''
  }
})

function clearTimer() {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
}

function stopPolling() {
  clearTimer()
}

/** 打开 SEMI 固定金额付款页；被拦截时提示手动点击 */
function openPaymentWindows() {
  const urls = links.value.map((l) => l.url)
  if (urls.length === 0) return
  let anyBlocked = false
  for (const url of urls) {
    const w = window.open(url, '_blank', 'noopener')
    if (!w) anyBlocked = true
  }
  blocked.value = anyBlocked
}

async function poll() {
  const order = props.order
  if (!order) return

  if (Date.now() - startedAt > MAX_POLL_MS) {
    stopPolling()
    return
  }

  try {
    const res = await api.verifyPaymentOrder(order.orderId)
    error.value = null
    status.value = res.order.status
    const confirmed = res.results.filter(
      (r: { splitId: string; status: string }) => String(r.status) === 'confirmed'
    ).length
    splitCount.value = { confirmed, total: res.results.length }

    if (['confirmed', 'refunded', 'cancelled', 'expired'].includes(String(res.order.status))) {
      stopPolling()
      return
    }
  } catch (e) {
    const err = e as { status?: number; message?: string }
    if (err.status === 429) {
      // 限流：退避后继续
    } else {
      error.value = err.message || '验证失败，稍后自动重试'
    }
  }

  elapsedMs.value = Date.now() - startedAt
  timer = setTimeout(poll, POLL_INTERVAL_MS)
}

function startPolling() {
  stopPolling()
  startedAt = Date.now()
  elapsedMs.value = 0
  // 先立即验证一次，再进入轮询
  timer = setTimeout(poll, 1500)
}

watch(
  () => [props.open, props.order?.orderId] as const,
  ([isOpen, orderId], old) => {
    const prevOrderId = old?.[1]
    if (!isOpen || !orderId) {
      stopPolling()
      return
    }
    if (orderId === prevOrderId && isOpen) return

    error.value = null
    blocked.value = false
    status.value = 'awaiting'
    splitCount.value = { confirmed: 0, total: links.value.length }
    openPaymentWindows()
    startPolling()
  },
  { immediate: true }
)

onBeforeUnmount(stopPolling)

function retryPay() {
  error.value = null
  openPaymentWindows()
  if (!timer) startPolling()
}

async function holdToCart() {
  if (busy.value) return
  busy.value = true
  error.value = null
  try {
    await api.holdBill(props.billId)
    stopPolling()
    emit('held')
  } catch (e) {
    error.value = (e as Error).message || '挂回购物车失败'
  } finally {
    busy.value = false
  }
}

async function cancelOrder() {
  if (busy.value) return
  busy.value = true
  error.value = null
  try {
    await api.cancelBill(props.billId)
    stopPolling()
    emit('cancelled')
  } catch (e) {
    error.value = (e as Error).message || '取消失败'
  } finally {
    busy.value = false
  }
}

function onConfirmedContinue() {
  stopPolling()
  emit('confirmed', props.order?.orderId ?? '')
}

function onClose() {
  stopPolling()
  emit('close')
}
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
