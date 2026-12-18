<template>
  <div class="min-h-screen pb-32">
    <header class="sticky top-0 z-40 bg-card border-b border-border px-4 py-3 flex items-center gap-3">
      <button type="button" class="p-2 -ml-2 rounded-xl hover:bg-input-bg" @click="router.back()">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <h1 class="text-lg font-bold text-text-title truncate flex-1">商品详情</h1>
      <NuxtLink
        v-if="isSeller && listing?.status === 'active'"
        :to="`/community/${communityId}/marketplace/create?edit=${listingId}`"
        class="text-sm text-primary font-medium"
      >
        编辑
      </NuxtLink>
    </header>

    <div v-if="loading" class="p-8 text-center text-text-placeholder">加载中…</div>
    <template v-else-if="listing">
      <div class="max-w-2xl mx-auto px-4">
        <div class="relative aspect-square bg-input-bg rounded-2xl overflow-hidden mt-4 border border-border">
          <img v-if="gallery.length" :src="gallery[imgIndex]" :alt="listing.title" class="w-full h-full object-contain" />
          <button
            v-if="gallery.length > 1"
            type="button"
            class="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 text-white"
            @click="imgIndex = (imgIndex - 1 + gallery.length) % gallery.length"
          >
            ‹
          </button>
          <button
            v-if="gallery.length > 1"
            type="button"
            class="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 text-white"
            @click="imgIndex = (imgIndex + 1) % gallery.length"
          >
            ›
          </button>
        </div>
        <div class="mt-3 flex flex-wrap gap-2">
          <span
            v-for="t in listing.tags"
            :key="t.id"
            class="px-2 py-0.5 rounded-full text-xs text-white font-medium"
            :style="{ backgroundColor: t.colorHex }"
          >
            {{ t.name }}
          </span>
        </div>
        <h2 class="text-xl font-bold text-text-title mt-4">{{ listing.title }}</h2>
        <p :class="listing.status === 'sold' ? 'text-text-placeholder line-through' : 'text-primary font-bold text-2xl mt-2'">
          ¥ {{ formatPrice(listing.price) }}
        </p>
        <p class="text-sm text-text-placeholder mt-1">
          <span v-if="listing.status === 'locked'">已预订 · 等待买家确认</span>
          <span v-else-if="listing.status === 'sold'">已售出</span>
          <span v-else-if="listing.status === 'active'">在售</span>
        </p>

        <div class="mt-6 flex items-center gap-3 p-4 rounded-2xl bg-card border border-border">
          <PixelAvatar :src="listing.seller?.avatar || undefined" :seed="listing.seller?.name || 's'" size="md" />
          <div>
            <div class="font-bold text-text-title">{{ listing.seller?.name || '卖家' }}</div>
            <NuxtLink :to="`/member/${listing.sellerId}`" class="text-xs text-primary">查看主页</NuxtLink>
          </div>
        </div>

        <div class="mt-6 whitespace-pre-wrap text-text-body leading-relaxed">{{ listing.description }}</div>

        <!-- 买家：加入购物车 / 立即购买（均走账单结算，PRD §12.1、§15） -->
        <div v-if="showBuy" class="mt-8 space-y-3">
          <PixelButton variant="primary" block :disabled="addingToCart" @click="addToCart">
            {{ addingToCart ? '加入中…' : '加入购物车' }}
          </PixelButton>
          <PixelButton variant="warning" block :disabled="addingToCart" @click="buyNow">立即购买</PixelButton>
        </div>

        <!-- 卖家：取消锁单（P6 起成交由链上对账自动触发下架） -->
        <div v-if="isSeller && listing.status === 'locked'" class="mt-8 space-y-3">
          <PixelButton variant="secondary" block @click="doCancelLock">取消锁单，重新上架</PixelButton>
        </div>

        <!-- 买家评价 -->
        <div v-if="listing.status === 'sold' && isBuyer && !existingReview" class="mt-10 p-4 rounded-2xl border border-border bg-card space-y-3">
          <h3 class="font-bold text-text-title">评价商品（0–5 分整数）</h3>
          <div class="flex flex-wrap gap-1">
            <button
              v-for="n in 6"
              :key="n"
              type="button"
              class="px-2 py-1 rounded-lg text-sm font-medium border-2"
              :class="reviewRating === n - 1 ? 'border-primary bg-primary/10' : 'border-border bg-input-bg'"
              @click="reviewRating = n - 1"
            >
              {{ n - 1 }} 分
            </button>
          </div>
          <textarea v-model="reviewText" rows="3" placeholder="写几句评价…" class="w-full rounded-xl border border-border px-3 py-2 bg-input-bg text-sm" />
          <PixelButton variant="primary" :disabled="reviewSubmitting" @click="submitReview">提交评价</PixelButton>
        </div>

        <!-- 本商品评价 -->
        <div v-if="existingReview" class="mt-10 p-4 rounded-2xl border border-border bg-input-bg">
          <div class="text-sm text-text-placeholder">我的评价</div>
          <div class="text-amber-500 mt-1">{{ '★'.repeat(existingReview.rating) }}{{ '☆'.repeat(5 - existingReview.rating) }}</div>
          <p class="mt-2 text-text-body">{{ existingReview.content }}</p>
        </div>

        <!-- 社区全部评价 -->
        <section class="mt-12 border-t border-border pt-8">
          <h3 class="text-lg font-bold text-text-title mb-4">本社区商品评价</h3>
          <div v-if="communityReviewsLoading" class="text-text-placeholder text-sm">加载中…</div>
          <ul v-else class="space-y-4">
            <li
              v-for="r in communityReviews"
              :key="r.id"
              class="p-4 rounded-2xl border border-border bg-card text-sm"
            >
              <div class="flex items-center gap-2 mb-2">
                <PixelAvatar :src="r.buyer?.avatar || undefined" :seed="r.buyer?.name || 'b'" size="sm" />
                <span class="font-medium">{{ r.buyer?.name || '买家' }}</span>
                <span class="text-text-placeholder">·</span>
                <span class="text-amber-500">{{ '★'.repeat(r.rating) }}</span>
              </div>
              <div class="text-xs text-primary mb-1">{{ r.productTitle }}</div>
              <p class="text-text-body">{{ r.content }}</p>
            </li>
          </ul>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PixelButton from '~/components/pixel/PixelButton.vue'
import PixelAvatar from '~/components/pixel/PixelAvatar.vue'
import {
  type MarketplaceListing,
  type MarketplaceReviewItem
} from '~/utils/api'
import { useCommunityStore } from '~/stores/community'

definePageMeta({ layout: 'default', middleware: 'auth' })

const route = useRoute()
const router = useRouter()
const api = useApi()
const toast = useToast()
const userStore = useUserStore()
const communityStore = useCommunityStore()

const communityId = computed(() => route.params.id as string)
const listingId = computed(() => route.params.listingId as string)

const loading = ref(true)
// 账单系统未开启时隐藏购买入口
const billingEnabled = ref(false)
const listing = ref<MarketplaceListing | null>(null)
const existingReview = ref<{ rating: number; content: string } | null>(null)
const imgIndex = ref(0)
const addingToCart = ref(false)

const communityReviews = ref<MarketplaceReviewItem[]>([])
const communityReviewsLoading = ref(false)

const reviewRating = ref(5)
const reviewText = ref('')
const reviewSubmitting = ref(false)

const gallery = computed(() => listing.value?.imageUrls || [])

const isSeller = computed(() => listing.value?.sellerId === userStore.user?.id)
const isBuyer = computed(() => listing.value?.buyerId === userStore.user?.id)
const showBuy = computed(() => {
  if (!billingEnabled.value) return false
  const u = userStore.user?.id
  if (!u || !listing.value) return false
  if (listing.value.status !== 'active') return false
  if (listing.value.sellerId === u) return false
  return true
})

function formatPrice(p: number) {
  return Number(p).toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
}

async function load() {
  loading.value = true
  try {
    const [res, community] = await Promise.all([
      api.getMarketplaceListing(communityId.value, listingId.value),
      getCommunityById(communityId.value).catch(() => null)
    ])
    billingEnabled.value = community?.billingEnabled === true
    const { listing: l, review } = res
    listing.value = l as MarketplaceListing
    if (review && (review as { rating?: number }).rating != null) {
      existingReview.value = {
        rating: (review as { rating: number }).rating,
        content: (review as { content?: string }).content || ''
      }
    } else {
      existingReview.value = null
    }
  } catch (e: any) {
    toast.add({ title: e?.message || '加载失败', color: 'red' })
    listing.value = null
  } finally {
    loading.value = false
  }
}

async function loadReviews() {
  communityReviewsLoading.value = true
  try {
    const { reviews } = await api.listMarketplaceCommunityReviews(communityId.value, { limit: 50, offset: 0 })
    communityReviews.value = reviews
  } catch (_) {
    communityReviews.value = []
  } finally {
    communityReviewsLoading.value = false
  }
}

/** 加入购物车（PRD §12.1）：走账单系统，加入后可长期挂单 */
async function addToCart() {
  if (!listing.value || addingToCart.value) return
  addingToCart.value = true
  try {
    const bill = await api.getCurrentBill(communityId.value)
    await api.addBillItem(bill.bill.id, {
      itemType: 'marketplace_listing',
      refId: listing.value.id,
    })
    toast.add({ title: '已加入购物车', description: '可继续挑选或前往购物车结算' })
    router.push(`/community/${communityId.value}/cart`)
  } catch (e) {
    toast.add({
      title: '加入购物车失败',
      description: (e as Error).message || '请稍后重试',
      color: 'red'
    })
  } finally {
    addingToCart.value = false
  }
}

/** 立即购买（PRD §15 `checkout?direct=true`）：加购后直跳结算页并自动发起付款 */
async function buyNow() {
  if (!listing.value || addingToCart.value) return
  addingToCart.value = true
  try {
    const bill = await api.getCurrentBill(communityId.value)
    await api.addBillItem(bill.bill.id, {
      itemType: 'marketplace_listing',
      refId: listing.value.id,
    })
    router.push(`/community/${communityId.value}/checkout?direct=true`)
  } catch (e) {
    toast.add({
      title: '立即购买失败',
      description: (e as Error).message || '请稍后重试',
      color: 'red'
    })
  } finally {
    addingToCart.value = false
  }
}

async function doCancelLock() {
  if (!listing.value) return
  try {
    await api.cancelMarketplaceLock(communityId.value, listing.value.id)
    toast.add({ title: '已重新上架', color: 'green' })
    await load()
  } catch (e: any) {
    toast.add({ title: e?.message || '操作失败', color: 'red' })
  }
}

async function submitReview() {
  if (!listing.value) return
  reviewSubmitting.value = true
  try {
    await api.submitMarketplaceReview(communityId.value, listing.value.id, {
      rating: reviewRating.value,
      content: reviewText.value.trim()
    })
    toast.add({ title: '评价已提交', color: 'green' })
    existingReview.value = { rating: reviewRating.value, content: reviewText.value.trim() }
    await loadReviews()
  } catch (e: any) {
    toast.add({ title: e?.message || '提交失败', color: 'red' })
  } finally {
    reviewSubmitting.value = false
  }
}

onMounted(async () => {
  await communityStore.setCurrentCommunity(communityId.value)
  await userStore.getUser()
  await load()
  await loadReviews()
})
</script>
