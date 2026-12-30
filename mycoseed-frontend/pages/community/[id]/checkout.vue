<template>
  <div class="min-h-screen pb-40" data-testid="checkout-page">
    <div class="w-full max-w-[820px] mx-auto">
      <div class="flex items-center justify-between gap-3 mb-4">
        <div class="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            class="w-9 h-9 rounded-lg border border-border bg-card text-text-body inline-flex items-center justify-center hover:bg-muted hover:text-text-title transition-colors shrink-0"
            aria-label="返回"
            @click="router.back()"
          >
            <svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M15.75 19.5 8.25 12l7.5-7.5" />
            </svg>
          </button>
          <div class="min-w-0">
            <h1 class="text-xl leading-7 font-semibold text-text-title">确认结算</h1>
            <p class="text-xs text-text-body mt-0.5">核对商品与应付金额后发起付款</p>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <NuxtLink
            v-if="!billingDisabled"
            to="/bills"
            class="inline-flex items-center justify-center h-9 px-3 rounded-lg border border-border bg-card text-text-title text-[13px] font-medium hover:bg-muted hover:border-border-strong transition-colors"
          >
            账单中心
          </NuxtLink>
        </div>
      </div>

      <div v-if="loading" class="rounded-xl bg-card border border-border shadow-soft p-10 text-center text-text-placeholder text-sm">加载中…</div>

      <div v-else-if="billingDisabled" class="rounded-xl bg-card border border-border shadow-soft p-10 text-center">
        <p class="text-text-placeholder text-sm mb-4">该社区未开启账单系统</p>
        <NuxtLink
          :to="`/community/${communityId}/marketplace`"
          class="inline-flex items-center justify-center h-9 px-4 rounded-lg border border-border bg-card text-text-title text-sm font-medium hover:bg-muted transition-colors"
        >返回商城</NuxtLink>
      </div>

      <div v-else-if="!groups.length && !orders" class="rounded-xl bg-card border border-border shadow-soft p-10 text-center text-text-placeholder text-sm">
        没有可结算的商品
      </div>

      <div v-else class="space-y-4">
        <!-- 失效项提示（结算被拦截时逐项展示，PRD §12.1） -->
        <div
          v-if="invalidItems.length"
          class="p-3 rounded-xl bg-destructive-soft border border-red-200 text-sm text-destructive space-y-1"
        >
          <div class="font-semibold">以下商品已失效，已从结算中剔除：</div>
          <div v-for="it in invalidItems" :key="it.itemId">
            · {{ it.title || it.itemId }}（{{ itemValidityText(it.validity) }}）
          </div>
          <NuxtLink :to="`/community/${communityId}/marketplace`" class="text-primary font-medium">
            返回商城重新选择
          </NuxtLink>
        </div>

        <!-- 未结算：展示待结算分组 -->
        <template v-if="!orders">
          <div v-if="groups.length > 1" class="p-3 rounded-xl bg-warning-soft border border-[#FDE3BE] text-sm text-warning">
            本单涉及 {{ groups.length }} 个收款方，将生成 {{ groups.length }} 笔付款。
          </div>

          <div v-for="g in groups" :key="g.key" class="rounded-xl border border-border bg-card shadow-soft p-4 space-y-3">
            <div class="flex items-center justify-between">
              <div class="font-semibold text-sm text-text-title">{{ g.label }}</div>
              <div class="font-semibold text-sm text-text-title tabular-nums">{{ weiToToken(g.total, decimals) }} {{ symbol }}</div>
            </div>
            <ul class="text-sm text-text-body space-y-1">
              <li v-for="it in g.items" :key="it.id" class="flex justify-between">
                <span class="truncate pr-2">{{ it.title_snapshot }} × {{ it.quantity }}</span>
                <span class="shrink-0 tabular-nums">{{ weiToToken(it.amount_text, decimals) }} {{ symbol }}</span>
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
            class="rounded-xl border border-border bg-card shadow-soft p-4 space-y-3"
            :class="idx === activeIndex ? 'ring-2 ring-primary/40' : ''"
          >
            <div class="flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="font-semibold text-sm text-text-title">第 {{ idx + 1 }} 笔 · {{ scopeText(o.scope) }}</div>
                <div class="text-xs text-text-placeholder truncate">{{ formatAddress(o.payeeAddress) }}</div>
              </div>
              <div class="text-right shrink-0">
                <div class="font-semibold text-sm text-text-title tabular-nums">{{ weiToToken(o.amount, o.decimals) }} {{ symbol }}</div>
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
            <button
              v-if="!isOrderDone(idx)"
              type="button"
              class="w-full inline-flex items-center justify-center h-9 px-4 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-hover transition-colors"
              @click="openDialog(idx)"
            >
              {{ idx === activeIndex ? '继续付款' : '开始付款' }}
            </button>
          </div>

          <p v-if="error" class="text-sm text-destructive">{{ error }}</p>

          <div v-if="allDone" class="p-4 rounded-xl bg-success-soft border border-green-200 text-sm text-success text-center inline-flex items-center justify-center gap-1.5 w-full">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4.5 12.75 6 6 9-13.5" /></svg>
            全部付款已完成
          </div>
        </template>
      </div>
    </div>

    <!-- 底部操作栏 -->
    <div
      v-if="!loading && (groups.length || orders)"
      class="fixed bottom-0 left-0 lg:left-60 right-0 bg-card border-t border-border px-4 py-3 z-30"
    >
      <div class="max-w-[820px] mx-auto flex items-center gap-3">
        <div class="flex-1">
          <div class="text-xs text-text-placeholder">{{ orders ? '应付合计' : '合计' }}</div>
          <div class="text-lg font-bold text-text-title tabular-nums">{{ payableDisplay }} {{ symbol }}</div>
        </div>
        <button
          v-if="!orders"
          type="button"
          class="inline-flex items-center justify-center h-10 px-4 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          :disabled="submitting || !groups.length"
          @click="doCheckout"
        >
          {{ submitting ? '结算中…' : '确认结算' }}
        </button>
        <NuxtLink
          v-else-if="allDone"
          to="/bills"
          class="inline-flex items-center justify-center h-10 px-4 rounded-lg bg-success text-white text-sm font-semibold hover:opacity-90 transition-opacity"
        >
          查看账单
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
  router.push(`/community/${communityId.value}/marketplace`)
}

onMounted(async () => {
  await load()
  // PRD §15：`checkout?direct=true` 为「立即付款」——进入即发起结算并弹出付款
  if (route.query.direct === 'true' && !orders.value && groups.value.length > 0) {
    await doCheckout()
  }
})
</script>
