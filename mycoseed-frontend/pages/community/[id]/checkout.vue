<template>
  <div class="min-h-screen pb-40">
    <header class="sticky top-0 z-40 bg-card border-b border-border px-4 py-3 flex items-center gap-3">
      <button type="button" class="p-2 -ml-2 rounded-xl hover:bg-input-bg" @click="router.back()">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <h1 class="text-lg font-bold text-text-title flex-1">确认结算</h1>
      <NuxtLink v-if="!billingDisabled" to="/bills" class="text-sm text-primary font-medium">账单中心</NuxtLink>
    </header>

    <div v-if="loading" class="p-8 text-center text-text-placeholder">加载中…</div>

    <div v-else-if="billingDisabled" class="p-10 text-center">
      <p class="text-text-placeholder mb-4">该社区未开启账单系统</p>
      <NuxtLink :to="`/community/${communityId}/marketplace`">
        <PixelButton variant="secondary">返回商城</PixelButton>
      </NuxtLink>
    </div>

    <div v-else-if="!groups.length && !orders" class="p-10 text-center text-text-placeholder">
      没有可结算的商品
    </div>

    <div v-else class="max-w-2xl mx-auto px-4 py-4 space-y-4">
      <!-- 失效项提示（结算被拦截时逐项展示，PRD §12.1） -->
      <div
        v-if="invalidItems.length"
        class="p-3 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-700 space-y-1"
      >
        <div class="font-bold">以下商品已失效，已从结算中剔除：</div>
        <div v-for="it in invalidItems" :key="it.itemId">
          · {{ it.title || it.itemId }}（{{ itemValidityText(it.validity) }}）
        </div>
        <NuxtLink :to="`/community/${communityId}/cart`" class="text-primary font-medium">
          返回购物车处理
        </NuxtLink>
      </div>

      <!-- 未结算：展示购物车分组 -->
      <template v-if="!orders">
        <div v-if="groups.length > 1" class="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-sm text-amber-700">
          本单涉及 {{ groups.length }} 个收款方，将生成 {{ groups.length }} 笔付款。
        </div>

        <div v-for="g in groups" :key="g.key" class="rounded-2xl border border-border bg-card p-4 space-y-3">
          <div class="flex items-center justify-between">
            <div class="font-bold text-text-title">{{ g.label }}</div>
            <div class="font-bold text-text-title">{{ weiToToken(g.total, decimals) }} {{ symbol }}</div>
          </div>
          <ul class="text-sm text-text-body space-y-1">
            <li v-for="it in g.items" :key="it.id" class="flex justify-between">
              <span class="truncate pr-2">{{ it.title_snapshot }} × {{ it.quantity }}</span>
              <span class="shrink-0">{{ weiToToken(it.amount_text, decimals) }} {{ symbol }}</span>
            </li>
          </ul>
          <BillingFeeBreakdown
            :fee="null"
            :mode="mode"
            :decimals="decimals"
            :symbol="symbol"
            :gross-fallback="g.total"
          />
        </div>

        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
      </template>

      <!-- 已结算：展示每笔支付单 + 抽成明细 -->
      <template v-else>
        <div
          v-for="(o, idx) in orders"
          :key="o.orderId"
          class="rounded-2xl border border-border bg-card p-4 space-y-3"
          :class="idx === activeIndex ? 'ring-2 ring-primary/40' : ''"
        >
          <div class="flex items-center justify-between">
            <div>
              <div class="font-bold text-text-title">第 {{ idx + 1 }} 笔 · {{ scopeText(o.scope) }}</div>
              <div class="text-xs text-text-placeholder">{{ formatAddress(o.payeeAddress) }}</div>
            </div>
            <div class="text-right">
              <div class="font-bold text-text-title">{{ weiToToken(o.amount, o.decimals) }} {{ symbol }}</div>
              <div class="text-xs" :class="orderStatusClass(orderState[idx])">
                {{ orderStatusText(orderState[idx]) }}
              </div>
            </div>
          </div>
          <BillingFeeBreakdown
            :fee="o.feeSnapshot"
            :mode="mode"
            :decimals="o.decimals"
            :symbol="symbol"
            :gross-fallback="o.amount"
          />
          <PixelButton
            v-if="!isOrderDone(idx)"
            variant="primary"
            block
            @click="openDialog(idx)"
          >
            {{ idx === activeIndex ? '继续付款' : '开始付款' }}
          </PixelButton>
        </div>

        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>

        <div v-if="allDone" class="p-4 rounded-2xl bg-green-50 border border-green-200 text-sm text-green-700 text-center">
          全部付款已完成 ✅
        </div>
      </template>
    </div>

    <!-- 底部操作栏 -->
    <div
      v-if="!loading && (groups.length || orders)"
      class="fixed bottom-16 md:bottom-0 left-0 right-0 bg-card border-t border-border px-4 py-3 z-30"
    >
      <div class="max-w-2xl mx-auto flex items-center gap-3">
        <div class="flex-1">
          <div class="text-xs text-text-placeholder">{{ orders ? '应付合计' : '合计' }}</div>
          <div class="text-lg font-bold text-text-title">{{ payableDisplay }} {{ symbol }}</div>
        </div>
        <PixelButton
          v-if="!orders"
          variant="primary"
          :disabled="submitting || !groups.length"
          @click="doCheckout"
        >
          {{ submitting ? '结算中…' : '确认结算' }}
        </PixelButton>
        <NuxtLink v-else-if="allDone" to="/bills">
          <PixelButton variant="success">查看账单</PixelButton>
        </NuxtLink>
      </div>
    </div>

    <BillingPaymentDialog
      :open="dialogOpen"
      :bill-id="billId"
      :order="dialogOrder"
      :symbol="symbol"
      @close="dialogOpen = false"
      @confirmed="onOrderConfirmed"
      @held="onHeld"
      @cancelled="onCancelled"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PixelButton from '~/components/pixel/PixelButton.vue'
import BillingFeeBreakdown from '~/components/billing/BillingFeeBreakdown.vue'
import BillingPaymentDialog from '~/components/billing/BillingPaymentDialog.vue'
import {
  BillingApiError,
  type BillDetail,
  type BillItemRow,
  type BillingInvalidItem,
  type CheckoutOrder,
} from '~/utils/api'
import { getCommunityById } from '~/utils/api'
import { weiToToken, formatAddress } from '~/utils/display'
import {
  checkoutErrorText,
  itemValidityText,
  orderStatusClass,
  orderStatusText,
  scopeText,
} from '~/composables/useBilling'

definePageMeta({ layout: 'default', middleware: 'auth' })

const route = useRoute()
const router = useRouter()
const api = useApi()

const communityId = computed(() => String(route.params.id))

const loading = ref(true)
const billingDisabled = ref(false)
const submitting = ref(false)
const error = ref<string | null>(null)
const detail = ref<BillDetail | null>(null)
const orders = ref<CheckoutOrder[] | null>(null)
const orderState = ref<Record<number, string>>({})
const invalidItems = ref<BillingInvalidItem[]>([])
const activeIndex = ref(0)
const dialogOpen = ref(false)

let idempotencyKey = ''

const billId = computed(() => detail.value?.bill.id ?? '')
const symbol = computed(() => detail.value?.bill.currency || 'NT')
const decimals = computed(() => Number(detail.value?.bill.decimals ?? 18))
const mode = computed<'direct' | 'escrow_split'>(
  () => (detail.value?.bill.payment_mode_snapshot as 'direct' | 'escrow_split') || 'direct'
)

interface CartGroup {
  key: string
  label: string
  total: string
  items: BillItemRow[]
}

const groups = computed<CartGroup[]>(() => {
  const map = new Map<string, CartGroup>()
  for (const it of detail.value?.items ?? []) {
    if (it.status !== 'active' || it.validity !== 'valid') continue
    const scope = it.item_type === 'marketplace_listing' ? 'marketplace' : it.item_type === 'task_escrow' ? 'task' : 'event'
    const key = `${scope}:${it.seller_id ?? '-'}`
    if (!map.has(key)) {
      map.set(key, {
        key,
        label: scope === 'event' ? '活动报名' : scope === 'task' ? '任务赏金托管' : `卖家 ${shortId(it.seller_id)}`,
        total: '0',
        items: [],
      })
    }
    const g = map.get(key)!
    g.items.push(it)
    g.total = (BigInt(g.total) + BigInt(it.amount_text || '0')).toString()
  }
  return [...map.values()]
})

function shortId(id: string | null) {
  if (!id) return ''
  return id.length > 8 ? `${id.slice(0, 6)}…` : id
}

const payableDisplay = computed(() => {
  if (orders.value) {
    const sum = orders.value.reduce((acc, o) => acc + BigInt(o.amount || '0'), 0n)
    return weiToToken(sum.toString(), decimals.value)
  }
  const sum = groups.value.reduce((acc, g) => acc + BigInt(g.total || '0'), 0n)
  return weiToToken(sum.toString(), decimals.value)
})

function isOrderDone(idx: number) {
  return ['confirmed', 'refunded'].includes(String(orderState.value[idx]))
}
const allDone = computed(() => !!orders.value && orders.value.every((_, i) => isOrderDone(i)))

const dialogOrder = computed(() => {
  const o = orders.value?.[activeIndex.value]
  if (!o) return null
  return {
    orderId: o.orderId,
    amount: o.amount,
    decimals: o.decimals,
    payeeAddress: o.payeeAddress,
    scope: o.scope,
    bearer: o.bearer,
    feeSnapshot: o.feeSnapshot,
    paymentLinks: o.paymentLinks,
  }
})

function newKey() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

async function load() {
  loading.value = true
  error.value = null
  try {
    const community = await getCommunityById(communityId.value)
    if (community?.billingEnabled !== true) {
      billingDisabled.value = true
      return
    }
    detail.value = await api.getCurrentBill(communityId.value)
  } catch (e) {
    error.value = (e as Error).message || '加载失败'
  } finally {
    loading.value = false
  }
}

async function doCheckout() {
  if (submitting.value || !billId.value) return
  submitting.value = true
  error.value = null
  invalidItems.value = []
  if (!idempotencyKey) idempotencyKey = newKey()
  try {
    const res = await api.checkoutBill(billId.value, { direct: true }, idempotencyKey)
    invalidItems.value = res.invalidItems ?? []
    orders.value = res.orders
    orderState.value = Object.fromEntries(
      res.orders.map((_: CheckoutOrder, i: number): [number, string] => [i, 'awaiting'])
    )
    const firstUnpaid = res.orders.findIndex((o: CheckoutOrder) => o.paymentLinks.length > 0)
    activeIndex.value = firstUnpaid >= 0 ? firstUnpaid : 0
    if (res.orders.length > 0) {
      dialogOpen.value = true
    } else {
      error.value = '没有可付款的支付单'
    }
  } catch (e) {
    if (e instanceof BillingApiError) {
      invalidItems.value = e.invalidItems ?? []
      error.value = checkoutErrorText(e.code) || e.message
    } else {
      error.value = (e as Error).message || '结算失败'
    }
  } finally {
    submitting.value = false
  }
}

function openDialog(idx: number) {
  activeIndex.value = idx
  dialogOpen.value = true
}

function onOrderConfirmed() {
  orderState.value[activeIndex.value] = 'confirmed'
  dialogOpen.value = false
  const next = orders.value?.findIndex((o, i) => !isOrderDone(i))
  if (next != null && next >= 0) {
    activeIndex.value = next
    dialogOpen.value = true
  }
}

async function onHeld() {
  dialogOpen.value = false
  orders.value = null
  orderState.value = {}
  idempotencyKey = ''
  await load()
}

function onCancelled() {
  dialogOpen.value = false
  router.push(`/community/${communityId.value}/cart`)
}

onMounted(async () => {
  await load()
  // PRD §15：`checkout?direct=true` 为「立即付款」——进入即发起结算并弹出付款
  if (route.query.direct === 'true' && !orders.value && groups.value.length > 0) {
    await doCheckout()
  }
})
</script>
