<template>
  <div class="min-h-screen pb-40">
    <header class="sticky top-0 z-40 bg-card border-b border-border px-4 py-3 flex items-center gap-3">
      <button type="button" class="p-2 -ml-2 rounded-xl hover:bg-input-bg" @click="router.back()">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <h1 class="text-lg font-bold text-text-title flex-1">购物车</h1>
      <NuxtLink v-if="!billingDisabled" to="/bills" class="text-sm text-primary font-medium">账单中心</NuxtLink>
    </header>

    <div v-if="loading" class="p-8 text-center text-text-placeholder">加载中…</div>

    <div v-else-if="!items.length" class="p-10 text-center">
      <p class="text-text-placeholder mb-4">购物车是空的</p>
      <NuxtLink :to="`/community/${communityId}/marketplace`">
        <PixelButton variant="primary">去商城逛逛</PixelButton>
      </NuxtLink>
    </div>

    <div v-else class="max-w-2xl mx-auto px-4 py-4 space-y-4">
      <!-- 多收款方提示（PRD §12.1） -->
      <div
        v-if="groups.length > 1"
        class="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-sm text-amber-700"
      >
        本单涉及 {{ groups.length }} 个收款方，结算时需分 {{ groups.length }} 笔付款。
      </div>

      <div
        v-for="g in groups"
        :key="g.key"
        class="rounded-2xl border border-border bg-card overflow-hidden"
      >
        <div class="px-4 py-3 border-b border-border flex items-center justify-between">
          <div class="font-bold text-text-title">{{ g.label }}</div>
          <div class="text-sm text-text-placeholder">{{ g.items.length }} 件</div>
        </div>
        <div
          v-for="it in g.items"
          :key="it.id"
          class="px-4 py-3 border-b border-border last:border-b-0 flex gap-3"
          :class="isInvalid(it) ? 'opacity-50' : ''"
        >
          <div class="flex-1 min-w-0">
            <div class="font-medium text-text-title truncate">{{ it.title_snapshot }}</div>
            <div class="text-xs text-text-placeholder mt-0.5">
              {{ scopeText(scopeOf(it)) }} · 单价 {{ weiToToken(it.unit_price_text, decimals) }} {{ symbol }} × {{ it.quantity }}
            </div>
            <div v-if="isInvalid(it)" class="text-xs text-destructive mt-1">
              已失效：{{ itemValidityText(it.validity) }}
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="font-bold text-text-title">
              {{ weiToToken(it.amount_text, decimals) }} {{ symbol }}
            </div>
            <button
              type="button"
              class="text-xs text-destructive mt-1 disabled:opacity-50"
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

    <!-- 底部结算栏 -->
    <div
      v-if="!loading && !billingDisabled && items.length"
      class="fixed bottom-16 md:bottom-0 left-0 right-0 bg-card border-t border-border px-4 py-3 z-30"
    >
      <div class="max-w-2xl mx-auto flex items-center gap-3">
        <div class="flex-1">
          <div class="text-xs text-text-placeholder">有效商品合计</div>
          <div class="text-lg font-bold text-text-title">{{ totalDisplay }} {{ symbol }}</div>
        </div>
        <PixelButton
          variant="primary"
          :disabled="!hasValidItems"
          @click="goCheckout"
        >
          去结算
        </PixelButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PixelButton from '~/components/pixel/PixelButton.vue'
import type { BillItemRow, BillRow } from '~/utils/api'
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
