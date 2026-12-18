<template>
  <div class="min-h-screen pb-24">
    <header class="sticky top-0 z-40 bg-card border-b border-border px-4 py-3 flex items-center gap-3">
      <button type="button" class="p-2 -ml-2 rounded-xl hover:bg-input-bg" @click="router.back()">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <h1 class="text-lg font-bold text-text-title flex-1">账单中心</h1>
      <button v-if="communityId" class="text-sm text-primary font-medium" @click="goCart">购物车</button>
    </header>

    <div v-if="loading" class="p-8 text-center text-text-placeholder">加载中…</div>

    <div v-else-if="!bills.length" class="p-10 text-center text-text-placeholder">暂无账单记录</div>

    <div v-else class="max-w-2xl mx-auto px-4 py-4 space-y-3">
      <NuxtLink
        v-for="b in bills"
        :key="b.id"
        :to="`/bills/${b.id}`"
        class="block rounded-2xl border border-border bg-card p-4 active:bg-input-bg"
      >
        <div class="flex items-center justify-between">
          <span class="text-xs px-2 py-0.5 rounded-full" :class="billStatusClass(b.status)">
            {{ billStatusText(b.status) }}
          </span>
          <span class="text-xs text-text-placeholder">{{ formatDate(b.created_at) }}</span>
        </div>
        <div class="flex items-end justify-between mt-3">
          <div>
            <div class="font-bold text-text-title text-lg">
              {{ weiToToken(b.total_amount_text ?? b.total_amount, b.decimals) }} {{ b.currency || 'NT' }}
            </div>
            <div class="text-xs text-text-placeholder mt-0.5">
              {{ b.payment_mode_snapshot === 'direct' ? '点对点直付' : '托管分账' }} ·
              账单 {{ shortId(b.id) }}
            </div>
          </div>
          <span class="text-sm text-primary font-medium">查看详情 ›</span>
        </div>
      </NuxtLink>

      <button
        v-if="hasMore"
        type="button"
        class="w-full py-3 rounded-2xl border border-border bg-card text-sm text-text-body"
        :disabled="loadingMore"
        @click="loadMore"
      >
        {{ loadingMore ? '加载中…' : '加载更多' }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { BillRow } from '~/utils/api'
import { weiToToken } from '~/utils/display'
import { billStatusText } from '~/composables/useBilling'

definePageMeta({ layout: 'default', middleware: 'auth' })

const PAGE_SIZE = 20

const route = useRoute()
const router = useRouter()
const api = useApi()

const communityStore = useCommunityStore()
const communityId = computed(() => communityStore.currentCommunityId || '')

const loading = ref(true)
const loadingMore = ref(false)
const bills = ref<BillRow[]>([])
const hasMore = ref(false)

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

function formatDate(iso: string) {
  if (!iso) return ''
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

async function load(offset = 0) {
  const res = await api.listMyBills({ limit: PAGE_SIZE, offset })
  if (offset === 0) bills.value = res.bills
  else bills.value = [...bills.value, ...res.bills]
  hasMore.value = res.bills.length === PAGE_SIZE
}

onMounted(async () => {
  try {
    await load(0)
  } catch (e) {
    console.error('[bills] load error:', e)
  } finally {
    loading.value = false
  }
})

async function loadMore() {
  if (loadingMore.value) return
  loadingMore.value = true
  try {
    await load(bills.value.length)
  } catch (e) {
    console.error('[bills] loadMore error:', e)
  } finally {
    loadingMore.value = false
  }
}

function goCart() {
  router.push(`/community/${communityId.value}/cart`)
}
</script>
