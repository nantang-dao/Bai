<template>
  <div class="min-h-screen pb-40" data-testid="cart-page">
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
            <h1 class="text-xl leading-7 font-semibold text-text-title">购物车</h1>
            <p class="text-xs text-text-body mt-0.5">确认商品后在账单中心统一结算</p>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <NuxtLink
            :to="`/community/${communityId}/marketplace`"
            class="inline-flex items-center justify-center h-9 px-3 rounded-lg border border-border bg-card text-text-title text-[13px] font-medium hover:bg-muted hover:border-border-strong transition-colors"
          >
            继续挑选
          </NuxtLink>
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
          class="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-hover transition-colors"
        >去商城逛逛</NuxtLink>
      </div>

      <div v-else-if="!items.length" class="rounded-xl bg-card border border-border shadow-soft p-10 text-center">
        <div class="w-[52px] h-[52px] rounded-full bg-primary-soft text-primary flex items-center justify-center mx-auto mb-3">
          <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 0 0-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 0 0-16.536-1.84M7.5 14.25 5.106 5.272M6 20.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm12.75 0a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z" />
          </svg>
        </div>
        <p class="text-text-body text-sm mb-4">购物车是空的</p>
        <NuxtLink
          :to="`/community/${communityId}/marketplace`"
          class="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-hover transition-colors"
        >去商城逛逛</NuxtLink>
      </div>

      <div v-else class="space-y-4">
        <!-- 多收款方提示（PRD §12.1） -->
        <div
          v-if="groups.length > 1"
          class="p-3 rounded-xl bg-warning-soft border border-[#FDE3BE] text-sm text-warning"
        >
          本单涉及 {{ groups.length }} 个收款方，结算时需分 {{ groups.length }} 笔付款。
        </div>

        <div
          v-for="g in groups"
          :key="g.key"
          class="rounded-xl border border-border bg-card shadow-soft overflow-hidden"
        >
          <div class="px-4 py-3 border-b border-[#EEF1F6] flex items-center justify-between">
            <div class="font-semibold text-sm text-text-title">{{ g.label }}</div>
            <div class="text-xs text-text-placeholder">{{ g.items.length }} 件</div>
          </div>
          <div
            v-for="it in g.items"
            :key="it.id"
            class="px-4 py-3 border-b border-[#EEF1F6] last:border-b-0 flex gap-3"
            :class="isInvalid(it) ? 'opacity-50' : ''"
          >
            <div class="flex-1 min-w-0">
              <div class="font-medium text-sm text-text-title truncate">{{ it.title_snapshot }}</div>
              <div class="text-xs text-text-placeholder mt-0.5">
                {{ scopeText(scopeOf(it)) }} · 单价 {{ weiToToken(it.unit_price_text, decimals) }} {{ symbol }} × {{ it.quantity }}
              </div>
              <div v-if="isInvalid(it)" class="text-xs text-destructive mt-1">
                已失效：{{ itemValidityText(it.validity) }}
              </div>
            </div>
            <div class="text-right shrink-0">
              <div class="font-semibold text-sm text-text-title tabular-nums">
                {{ weiToToken(it.amount_text, decimals) }} {{ symbol }}
              </div>
              <button
                type="button"
                class="text-xs text-destructive mt-1 disabled:opacity-50 hover:underline"
                :disabled="removingId === it.id"
                @click="removeItem(it)"
              >
                {{ isInvalid(it) ? '移除' : '删除' }}
              </button>
            </div>
          </div>
        </div>

        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
      </div>
    </div>

    <!-- 底部结算栏 -->
    <div
      v-if="!loading && !billingDisabled && items.length"
      class="fixed bottom-0 left-0 lg:left-60 right-0 bg-card border-t border-border px-4 py-3 z-30"
    >
      <div class="max-w-[820px] mx-auto flex items-center gap-3">
        <div class="flex-1">
          <div class="text-xs text-text-placeholder">有效商品合计</div>
          <div class="text-lg font-bold text-text-title tabular-nums">{{ totalDisplay }} {{ symbol }}</div>
        </div>
        <button
          type="button"
          class="inline-flex items-center justify-center h-10 px-4 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          :disabled="!hasValidItems"
          @click="goCheckout"
        >
          去结算
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { BillItemRow, BillRow } from '~/utils/api'
import { getCommunityById } from '~/utils/api'
import { weiToToken } from '~/utils/display'
import { itemValidityText, scopeText } from '~/composables/useBilling'

definePageMeta({ layout: 'default', middleware: 'auth' })

const route = useRoute()
const router = useRouter()
const api = useApi()

const communityId = computed(() => String(route.params.id))

const loading = ref(true)
const billingDisabled = ref(false)
const error = ref<string | null>(null)
const removingId = ref<string | null>(null)
const bill = ref<BillRow | null>(null)
const items = ref<BillItemRow[]>([])
const sellerNames = ref<Record<string, string>>({})

const symbol = computed(() => bill.value?.currency || 'NT')
const decimals = computed(() => Number(bill.value?.decimals ?? 18))

function scopeOf(it: BillItemRow) {
  if (it.item_type === 'marketplace_listing') return 'marketplace'
  if (it.item_type === 'task_escrow') return 'task'
  return 'event'
}

function isInvalid(it: BillItemRow) {
  return it.status !== 'active' || it.validity !== 'valid'
}

const validItems = computed(() => items.value.filter((it) => !isInvalid(it)))
const hasValidItems = computed(() => validItems.value.length > 0)

const totalDisplay = computed(() => {
  const sum = validItems.value.reduce((acc, it) => acc + BigInt(it.amount_text || '0'), 0n)
  return weiToToken(sum.toString(), decimals.value)
})

interface CartGroup {
  key: string
  label: string
  items: BillItemRow[]
}

/** 按收款方分组（与后端结算分组键一致：类目 + 卖家） */
const groups = computed<CartGroup[]>(() => {
  const map = new Map<string, CartGroup>()
  for (const it of items.value) {
    const scope = scopeOf(it)
    const key = `${scope}:${it.seller_id ?? '-'}`
    if (!map.has(key)) {
      const label =
        scope === 'event'
          ? '活动报名'
          : scope === 'task'
            ? '任务赏金托管'
            : sellerNames.value[String(it.seller_id)] || `卖家 ${shortId(it.seller_id)}`
      map.set(key, { key, label, items: [] })
    }
    map.get(key)!.items.push(it)
  }
  return [...map.values()]
})

function shortId(id: string | null) {
  if (!id) return ''
  return id.length > 8 ? `${id.slice(0, 6)}…` : id
}

async function load() {
  loading.value = true
  error.value = null
  try {
    const community = await getCommunityById(communityId.value)
    if (community?.billingEnabled !== true) {
      billingDisabled.value = true
      loading.value = false
      return
    }
    const detail = await api.getCurrentBill(communityId.value)
    bill.value = detail.bill
    items.value = detail.items

    const sellerIds = [...new Set(items.value.map((i) => i.seller_id).filter(Boolean))] as string[]
    const entries = await Promise.all(
      sellerIds.map(async (sid) => {
        try {
          const m = await api.getMemberById(sid)
          return [sid, m?.name || `卖家 ${shortId(sid)}`] as const
        } catch {
          return [sid, `卖家 ${shortId(sid)}`] as const
        }
      })
    )
    sellerNames.value = Object.fromEntries(entries)
  } catch (e) {
    error.value = (e as Error).message || '加载购物车失败'
  } finally {
    loading.value = false
  }
}

async function removeItem(it: BillItemRow) {
  if (removingId.value) return
  removingId.value = it.id
  error.value = null
  try {
    await api.removeBillItem(bill.value!.id, it.id)
    items.value = items.value.filter((x) => x.id !== it.id)
  } catch (e) {
    error.value = (e as Error).message || '移除失败'
  } finally {
    removingId.value = null
  }
}

function goCheckout() {
  router.push(`/community/${communityId.value}/checkout`)
}

onMounted(load)
</script>
