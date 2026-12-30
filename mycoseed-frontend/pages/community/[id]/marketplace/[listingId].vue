<template>
  <div class="w-full max-w-[1120px] mx-auto pb-24" data-testid="marketplace-detail-page">
    <!-- Non-sticky local header (global shell header provides page context) -->
    <div class="flex items-center justify-between gap-3 mb-4">
      <div class="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          class="w-9 h-9 rounded-lg border border-border bg-card text-text-body inline-flex items-center justify-center hover:bg-muted hover:text-text-title transition-colors shrink-0"
          aria-label="返回"
          data-testid="detail-back-btn"
          @click="router.back()"
        >
          <svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M15.75 19.5 8.25 12l7.5-7.5" />
          </svg>
        </button>
        <div class="min-w-0">
          <h1 class="text-xl leading-7 font-semibold text-text-title truncate">商品详情</h1>
          <NuxtLink
            :to="`/community/${communityId}/marketplace`"
            class="inline-flex items-center gap-0.5 text-xs text-primary font-medium mt-0.5"
          >
            <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.75 19.5 8.25 12l7.5-7.5" /></svg>
            返回商城
          </NuxtLink>
        </div>
      </div>
      <NuxtLink
        v-if="isSeller && listing?.status === 'active'"
        :to="`/community/${communityId}/marketplace/create?edit=${listingId}`"
        class="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-border bg-card text-text-title text-[13px] font-medium hover:bg-muted hover:border-border-strong transition-colors shrink-0"
        data-testid="detail-edit-link"
      >
        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125" />
        </svg>
        编辑商品
      </NuxtLink>
    </div>

    <div v-if="loading" class="rounded-xl bg-card border border-border shadow-soft p-10 text-center text-text-placeholder text-sm">加载中…</div>

    <template v-else-if="listing">
      <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] gap-5 items-start">
        <!-- Gallery -->
        <div class="rounded-xl bg-card border border-border shadow-soft overflow-hidden">
          <div class="relative aspect-square bg-input-bg flex items-center justify-center">
            <img
              v-if="gallery.length"
              :src="gallery[imgIndex]"
              :alt="listing.title"
              class="w-full h-full object-contain"
              data-testid="detail-gallery-img"
            />
            <div v-else class="flex flex-col items-center justify-center text-text-placeholder gap-2">
              <svg class="w-16 h-16 opacity-40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="m21 15-5-5L5 21" />
              </svg>
              <span class="text-xs">暂无图片</span>
            </div>
            <button
              v-if="gallery.length > 1"
              type="button"
              class="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 text-white inline-flex items-center justify-center hover:bg-black/55 transition-colors"
              aria-label="上一张"
              @click="imgIndex = (imgIndex - 1 + gallery.length) % gallery.length"
            >
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.75 19.5 8.25 12l7.5-7.5" /></svg>
            </button>
            <button
              v-if="gallery.length > 1"
              type="button"
              class="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 text-white inline-flex items-center justify-center hover:bg-black/55 transition-colors"
              aria-label="下一张"
              @click="imgIndex = (imgIndex + 1) % gallery.length"
            >
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
            </button>
          </div>
          <div v-if="gallery.length > 1" class="flex items-center gap-2 p-3 border-t border-[#EEF1F6] overflow-x-auto">
            <button
              v-for="(url, i) in gallery"
              :key="i"
              type="button"
              class="w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0"
              :class="i === imgIndex ? 'border-primary' : 'border-transparent opacity-70'"
              :aria-label="`查看第 ${i + 1} 张图片`"
              @click="imgIndex = i"
            >
              <img :src="url" alt="" class="w-full h-full object-cover" />
            </button>
          </div>
        </div>

        <!-- Info -->
        <div class="rounded-xl bg-card border border-border shadow-soft p-5 space-y-4">
          <div class="flex flex-wrap items-center gap-1.5 min-h-[22px]">
            <span
              v-for="t in listing.tags"
              :key="t.id"
              class="inline-flex items-center gap-1 h-5 px-1.5 rounded-md text-[11px] font-semibold leading-none whitespace-nowrap"
              :style="tagChipStyle(t)"
              data-testid="detail-tag"
            >
              <span class="w-1.5 h-1.5 rounded-full shrink-0" :style="{ backgroundColor: t.colorHex || '#64748b' }" />
              {{ t.name }}
            </span>
            <span v-if="!listing.tags?.length" class="text-xs text-text-placeholder">未设置标签</span>
          </div>

          <div>
            <h2 class="text-xl leading-7 font-semibold text-text-title" data-testid="detail-title">{{ listing.title }}</h2>
            <div class="mt-2.5 flex flex-wrap items-center gap-2.5">
              <p
                class="inline-flex items-baseline gap-0.5 text-2xl leading-8 font-bold tracking-tight tabular-nums"
                :class="listing.status === 'sold' ? 'text-text-placeholder line-through decoration-[#C5CBDA]' : 'text-primary'"
                data-testid="detail-price"
              >
                {{ formatPrice(listing.price) }} <span class="text-sm font-semibold">{{ pointName }}</span>
              </p>
              <span
                class="inline-flex items-center h-[22px] px-2 rounded-full text-[11.5px] font-semibold leading-none whitespace-nowrap"
                :class="statusBadgeClass"
                data-testid="detail-status"
              >
                {{ statusText }}
              </span>
            </div>
          </div>

          <!-- Seller -->
          <div class="flex items-center gap-3 p-3 rounded-xl border border-[#EEF1F6] bg-input-bg">
            <PixelAvatar :src="listing.seller?.avatar || undefined" :seed="listing.seller?.name || 's'" size="md" />
            <div class="min-w-0 flex-1">
              <div class="font-semibold text-sm text-text-title truncate" data-testid="detail-seller">{{ listing.seller?.name || '卖家' }}</div>
              <NuxtLink :to="`/member/${listing.sellerId}`" class="text-xs text-primary font-medium">查看主页</NuxtLink>
            </div>
            <span class="text-[11.5px] text-text-placeholder whitespace-nowrap">{{ formatDate(listing.createdAt) }}</span>
          </div>

          <!-- Description -->
          <div>
            <h3 class="text-[13px] font-semibold text-text-title mb-1.5">商品描述</h3>
            <div class="whitespace-pre-wrap text-sm leading-relaxed text-text-body" data-testid="detail-description">{{ listing.description || '卖家暂未填写描述' }}</div>
          </div>

          <!-- Buyer: buy now (bill settlement) -->
          <div v-if="showBuy" class="space-y-2.5 pt-1">
            <div class="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                class="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-hover transition-colors disabled:opacity-60"
                :disabled="buying"
                data-testid="detail-buy-now"
                @click="buyNow"
              >
                {{ buying ? '处理中…' : '立即购买' }}
              </button>
            </div>
            <p class="text-[11.5px] text-text-placeholder">立即购买后将前往确认结算页，金额以结算页为准。</p>
          </div>
          <p
            v-else-if="!billingEnabled && listing.status === 'active' && !isSeller"
            class="flex items-start gap-2 text-xs leading-5 text-text-placeholder p-3 rounded-lg bg-input-bg border border-[#EEF1F6]"
            data-testid="detail-billing-disabled-note"
          >
            <svg class="w-3.5 h-3.5 mt-0.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="8.25" />
              <path d="M11.25 11.25h.75v5.25h.75M9.75 16.5h4.5M12 7.5h.008v.008H12V7.5Z" />
            </svg>
            <span>该社区暂未开启账单结算，当前仅可浏览商品详情，开启后即可立即购买。</span>
          </p>

          <!-- Seller: cancel lock -->
          <div v-if="isSeller && listing.status === 'locked'" class="pt-1">
            <button
              type="button"
              class="w-full inline-flex items-center justify-center h-10 px-4 rounded-lg border border-border bg-card text-text-title text-sm font-medium hover:bg-muted hover:border-border-strong transition-colors"
              data-testid="detail-cancel-lock"
              @click="doCancelLock"
            >
              取消锁单，重新上架
            </button>
          </div>
        </div>
      </div>

      <!-- Buyer review form -->
      <div
        v-if="listing.status === 'sold' && isBuyer && !existingReview"
        class="mt-5 rounded-xl bg-card border border-border shadow-soft p-5 space-y-3"
        data-testid="detail-review-form"
      >
        <h3 class="font-semibold text-text-title">评价商品（0–5 分整数）</h3>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="n in 6"
            :key="n"
            type="button"
            class="px-2.5 py-1.5 rounded-lg text-sm font-medium border transition-colors"
            :class="reviewRating === n - 1 ? 'border-primary bg-primary-soft text-primary' : 'border-border bg-input-bg text-text-body hover:bg-muted'"
            @click="reviewRating = n - 1"
          >
            {{ n - 1 }} 分
          </button>
        </div>
        <textarea
          v-model="reviewText"
          rows="3"
          placeholder="写几句评价…"
          class="w-full rounded-lg border border-border px-3 py-2 bg-input-bg text-sm text-text-title outline-none focus:border-primary focus:bg-card"
        />
        <button
          type="button"
          class="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-hover transition-colors disabled:opacity-60"
          :disabled="reviewSubmitting"
          data-testid="detail-submit-review"
          @click="submitReview"
        >{{ reviewSubmitting ? '提交中…' : '提交评价' }}</button>
      </div>

      <!-- Existing review -->
      <div
        v-if="existingReview"
        class="mt-5 rounded-xl bg-card border border-border shadow-soft p-5"
        data-testid="detail-my-review"
      >
        <div class="text-sm text-text-placeholder">我的评价</div>
        <div class="flex items-center gap-0.5 mt-1.5 text-warning">
          <svg
            v-for="n in 5"
            :key="n"
            class="w-4 h-4"
            viewBox="0 0 24 24"
            :fill="n <= existingReview.rating ? 'currentColor' : 'none'"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M11.48 3.5a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.5.04.702.674.32 1.006l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.563.563 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .32-1.006l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z" />
          </svg>
        </div>
        <p class="mt-2 text-sm text-text-body">{{ existingReview.content }}</p>
      </div>

      <!-- Community reviews -->
      <section class="mt-8 border-t border-border pt-6" data-testid="detail-community-reviews">
        <h3 class="text-base font-semibold text-text-title mb-3">本社区商品评价</h3>
        <div v-if="communityReviewsLoading" class="text-text-placeholder text-sm">加载中…</div>
        <div v-else-if="!communityReviews.length" class="rounded-xl bg-card border border-[#EEF1F6] p-6 text-center text-sm text-text-placeholder">
          暂无商品评价
        </div>
        <ul v-else class="space-y-3">
          <li
            v-for="r in communityReviews"
            :key="r.id"
            class="rounded-xl border border-border bg-card shadow-soft p-4 text-sm"
          >
            <div class="flex items-center gap-2 mb-1.5">
              <PixelAvatar :src="r.buyer?.avatar || undefined" :seed="r.buyer?.name || 'b'" size="sm" />
              <span class="font-medium text-text-title">{{ r.buyer?.name || '买家' }}</span>
              <span class="text-text-placeholder">·</span>
              <span class="inline-flex items-center gap-0.5 text-warning">
                <svg
                  v-for="n in 5"
                  :key="n"
                  class="w-3.5 h-3.5"
                  viewBox="0 0 24 24"
                  :fill="n <= r.rating ? 'currentColor' : 'none'"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M11.48 3.5a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.5.04.702.674.32 1.006l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.563.563 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .32-1.006l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z" />
                </svg>
              </span>
            </div>
            <div class="text-xs text-primary mb-1">{{ r.productTitle }}</div>
            <p class="text-text-body">{{ r.content }}</p>
          </li>
        </ul>
      </section>
    </template>

    <div v-else class="rounded-xl bg-card border border-border shadow-soft p-10 text-center">
      <p class="text-text-placeholder text-sm mb-4">商品不存在或已下架</p>
      <NuxtLink
        :to="`/community/${communityId}/marketplace`"
        class="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-hover transition-colors"
      >
        返回商城
      </NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PixelAvatar from '~/components/pixel/PixelAvatar.vue'
import {
  getCommunityById,
  type MarketplaceListing,
  type MarketplaceReviewItem,
  type MarketplaceTag
} from '~/utils/api'
import { getPointLabel } from '~/utils/display'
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
const communityPointName = ref<string | undefined>(undefined)
const pointName = computed(() =>
  getPointLabel(communityStore.currentCommunity?.pointName || communityPointName.value)
)

const loading = ref(true)
// 账单系统未开启时隐藏购买入口
const billingEnabled = ref(false)
const listing = ref<MarketplaceListing | null>(null)
const existingReview = ref<{ rating: number; content: string } | null>(null)
const imgIndex = ref(0)
const buying = ref(false)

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

const statusText = computed(() => {
  const s = listing.value?.status
  if (s === 'locked') return '已预订'
  if (s === 'sold') return '已售出'
  if (s === 'active') return '在售'
  return ''
})
const statusBadgeClass = computed(() => {
  const s = listing.value?.status
  if (s === 'locked') return 'bg-warning-soft text-warning border border-[#FDE3BE]'
  if (s === 'sold') return 'bg-[#EEF1F6] text-text-body border border-border'
  return 'bg-primary-soft text-primary'
})

function formatPrice(p: number) {
  return Number(p).toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
}
function formatDate(iso: string | null | undefined) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
function normalizeHex(hex: string | undefined | null) {
  return hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#64748b'
}
function mixHex(hex: string, target: [number, number, number], ratio: number) {
  const h = normalizeHex(hex)
  const r = parseInt(h.slice(1, 3), 16)
  const g = parseInt(h.slice(3, 5), 16)
  const b = parseInt(h.slice(5, 7), 16)
  const m = (c: number, t: number) => Math.round(c + (t - c) * ratio)
  return `rgb(${m(r, target[0])}, ${m(g, target[1])}, ${m(b, target[2])})`
}
function tagChipStyle(tag: MarketplaceTag) {
  const h = normalizeHex(tag.colorHex)
  return { backgroundColor: `${h}1F`, color: mixHex(h, [26, 29, 46], 0.35) }
}

async function load() {
  loading.value = true
  try {
    const [res, community] = await Promise.all([
      api.getMarketplaceListing(communityId.value, listingId.value),
      getCommunityById(communityId.value).catch(() => null)
    ])
    billingEnabled.value = community?.billingEnabled === true
    communityPointName.value = community?.pointName
    const { listing: l, review } = res
    listing.value = l as MarketplaceListing
    imgIndex.value = 0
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

/** 立即购买（PRD §15 `checkout?direct=true`）：写入当前账单后直跳结算页并自动发起付款 */
async function buyNow() {
  if (!listing.value || buying.value) return
  buying.value = true
  try {
    const bill = await api.getCurrentBill(communityId.value)
    await api.addBillItem(bill.bill.id, {
      itemType: 'marketplace_listing',
      refId: listing.value.id
    })
    router.push(`/community/${communityId.value}/checkout?direct=true`)
  } catch (e) {
    toast.add({
      title: '立即购买失败',
      description: (e as Error).message || '请稍后重试',
      color: 'red'
    })
  } finally {
    buying.value = false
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
