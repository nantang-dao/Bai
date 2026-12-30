<template>
  <div class="w-full max-w-[820px] mx-auto pb-24" data-testid="marketplace-create-page">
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
          <h1 class="text-xl leading-7 font-semibold text-text-title">{{ editingId ? '编辑商品' : '发布商品' }}</h1>
          <p class="text-xs text-text-body mt-0.5">发布到{{ communityName }}社区商城，价格以{{ pointName }}标示</p>
        </div>
      </div>
      <NuxtLink
        :to="`/community/${communityId}/marketplace`"
        class="inline-flex items-center justify-center h-9 px-3.5 rounded-lg border border-border bg-card text-text-title text-[13px] font-medium hover:bg-muted hover:border-border-strong transition-colors shrink-0"
      >
        返回商城
      </NuxtLink>
    </div>

    <div class="rounded-xl bg-card border border-border shadow-soft p-5 space-y-5">
      <!-- Images -->
      <div>
        <label class="block text-[13px] font-semibold text-text-title mb-2">图片（可选，最多3张，首张为主图）</label>
        <input ref="fileRef" type="file" accept="image/*" multiple class="hidden" @change="onFiles" />
        <div class="flex gap-2.5 flex-wrap">
          <button
            type="button"
            class="w-24 h-24 rounded-xl border-2 border-dashed border-border bg-input-bg flex items-center justify-center text-text-placeholder hover:border-primary hover:text-primary transition-colors disabled:opacity-50"
            :disabled="images.length >= 3 || uploading"
            aria-label="上传图片"
            @click="fileRef?.click()"
          >
            <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4.5v15m7.5-7.5h-15" /></svg>
          </button>
          <div v-for="(url, i) in images" :key="i" class="relative w-24 h-24 rounded-xl overflow-hidden border border-border">
            <img :src="url" alt="" class="w-full h-full object-cover" />
            <button
              type="button"
              class="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white inline-flex items-center justify-center hover:bg-black/75"
              aria-label="移除图片"
              @click="images.splice(i, 1)"
            >
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 18 18 6M6 6l12 12" /></svg>
            </button>
          </div>
        </div>
        <p v-if="uploading" class="text-xs text-text-placeholder mt-2">上传中…</p>
      </div>

      <!-- Title -->
      <div>
        <label class="block text-[13px] font-semibold text-text-title mb-1.5" for="mall-create-title">标题</label>
        <input
          id="mall-create-title"
          v-model="title"
          type="text"
          maxlength="200"
          placeholder="一句话说明你要出售的好物或服务"
          class="w-full h-10 px-3 rounded-lg border border-border bg-input-bg text-sm text-text-title outline-none focus:border-primary focus:bg-card focus:ring-[3px] focus:ring-primary/10"
        />
      </div>

      <!-- Description -->
      <div>
        <label class="block text-[13px] font-semibold text-text-title mb-1.5" for="mall-create-desc">详情描述</label>
        <textarea
          id="mall-create-desc"
          v-model="description"
          rows="5"
          placeholder="补充成色、规格、交易方式等信息"
          class="w-full px-3 py-2 rounded-lg border border-border bg-input-bg text-sm text-text-title outline-none focus:border-primary focus:bg-card focus:ring-[3px] focus:ring-primary/10 resize-none"
        />
      </div>

      <!-- Price -->
      <div>
        <label class="block text-[13px] font-semibold text-text-title mb-1.5" for="mall-create-price">价格（{{ pointName }}）</label>
        <div class="flex items-center gap-2 max-w-xs">
          <input
            id="mall-create-price"
            v-model.number="price"
            type="number"
            min="0"
            step="0.5"
            placeholder="0"
            class="w-full h-10 px-3 rounded-lg border border-border bg-input-bg text-sm text-text-title outline-none focus:border-primary focus:bg-card focus:ring-[3px] focus:ring-primary/10"
          />
          <span class="shrink-0 text-sm font-semibold text-text-body" data-testid="mall-create-price-unit">{{ pointName }}</span>
        </div>
      </div>

      <!-- Tags -->
      <div>
        <label class="block text-[13px] font-semibold text-text-title mb-2">标签</label>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="t in tagList.filter(t => !t.archived)"
            :key="t.id"
            type="button"
            class="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium border transition-colors"
            :class="selectedTagIds.has(t.id) ? 'border-primary' : 'border-border hover:bg-muted'"
            :style="selectedTagIds.has(t.id)
              ? { backgroundColor: `${normalizeHex(t.colorHex)}1F`, color: mixHex(t.colorHex, [26, 29, 46], 0.35), borderColor: normalizeHex(t.colorHex) }
              : { color: mixHex(t.colorHex, [26, 29, 46], 0.35) }"
            @click="toggleTag(t.id)"
          >
            <span class="w-1.5 h-1.5 rounded-full shrink-0" :style="{ backgroundColor: t.colorHex || '#64748b' }" />
            {{ t.name }}
          </button>
          <span v-if="!tagList.length" class="text-xs text-text-placeholder">暂无可用标签</span>
        </div>
      </div>

      <p v-if="err" class="text-destructive text-sm">{{ err }}</p>

      <div class="flex flex-col sm:flex-row gap-2.5 pt-1">
        <button
          type="button"
          class="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-hover transition-colors disabled:opacity-60"
          :disabled="saving || uploading"
          data-testid="marketplace-submit-btn"
          @click="submit"
        >
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4.5v15m7.5-7.5h-15" /></svg>
          {{ saving ? '保存中…' : (editingId ? '保存修改' : '发布') }}
        </button>
      </div>
    </div>

    <div v-if="canWithdraw" class="mt-4 rounded-xl bg-card border border-border shadow-soft p-5">
      <p class="text-sm text-text-body mb-3">仅「上架中」且无人预订时可撤回，删除后可在本页用原数据重新发布。</p>
      <button
        type="button"
        class="inline-flex items-center justify-center h-9 px-4 rounded-lg border border-red-200 bg-card text-destructive text-sm font-medium hover:bg-destructive-soft transition-colors disabled:opacity-60"
        :disabled="withdrawing"
        data-testid="marketplace-withdraw-btn"
        @click="doWithdraw"
      >
        {{ withdrawing ? '处理中…' : '撤回 / 删除商品' }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { MarketplaceTag } from '~/utils/api'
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
const communityName = computed(() => communityStore.currentCommunity?.name || '社区')
const pointName = computed(() => getPointLabel(communityStore.currentCommunity?.pointName))
const editId = computed(() => (route.query.edit as string) || '')
const fromWithdraw = computed(() => (route.query.fromWithdraw as string) || '')

const fileRef = ref<HTMLInputElement | null>(null)
const tagList = ref<MarketplaceTag[]>([])
const title = ref('')
const description = ref('')
const price = ref<number | null>(null)
const images = ref<string[]>([])
const selectedTagIds = ref<Set<string>>(new Set())
const draftListingId = ref('')
const editingId = ref<string | null>(null)

const uploading = ref(false)
const saving = ref(false)
const withdrawing = ref(false)
const err = ref('')

function normalizeHex(hex: string | undefined | null) {
  return hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#64748b'
}
function mixHex(hex: string | undefined | null, target: [number, number, number], ratio: number) {
  const h = normalizeHex(hex)
  const r = parseInt(h.slice(1, 3), 16)
  const g = parseInt(h.slice(3, 5), 16)
  const b = parseInt(h.slice(5, 7), 16)
  const m = (c: number, t: number) => Math.round(c + (t - c) * ratio)
  return `rgb(${m(r, target[0])}, ${m(g, target[1])}, ${m(b, target[2])})`
}

function safeUUID() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

function generateTitleImage(t: string) {
  const display = t.length > 12 ? t.slice(0, 12) + '…' : t
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
    <rect width="400" height="400" fill="#f1f5f9"/>
    <rect x="20" y="20" width="360" height="360" rx="16" fill="#e2e8f0"/>
    <text x="200" y="200" text-anchor="middle" dominant-baseline="central" font-family="system-ui,sans-serif" font-size="36" font-weight="bold" fill="#334155">${display}</text>
    <text x="200" y="340" text-anchor="middle" font-family="system-ui,sans-serif" font-size="14" fill="#94a3b8">商城商品</text>
  </svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

const canWithdraw = computed(() => {
  if (!editingId.value) return false
  return listingStatus.value === 'active'
})

const listingStatus = ref<string | null>(null)

function toggleTag(id: string) {
  const s = new Set(selectedTagIds.value)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  selectedTagIds.value = s
}

async function onFiles(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || []).slice(0, 3 - images.value.length)
  input.value = ''
  if (!files.length) return
  if (!draftListingId.value) draftListingId.value = safeUUID()
  uploading.value = true
  try {
    const res = await api.uploadMarketplaceImages({
      communityId: communityId.value,
      listingId: draftListingId.value,
      files
    })
    if (res.success && res.files?.length) {
      images.value = [...images.value, ...res.files.map((f) => f.url)].slice(0, 3)
    }
  } catch (e: any) {
    toast.add({ title: e?.message || '上传失败', color: 'red' })
  } finally {
    uploading.value = false
  }
}

async function submit() {
  err.value = ''
  if (!title.value.trim()) {
    err.value = '请填写标题'
    return
  }
  if (price.value == null || price.value < 0) {
    err.value = '请填写有效价格'
    return
  }
  const finalImages = images.value.length > 0
    ? images.value
    : [generateTitleImage(title.value.trim())]
  saving.value = true
  try {
    const tagIds = [...selectedTagIds.value]
    if (editingId.value) {
      await api.updateMarketplaceListing(communityId.value, editingId.value, {
        title: title.value.trim(),
        description: description.value,
        price: Number(price.value),
        imageUrls: finalImages,
        tagIds
      })
      toast.add({ title: '已保存', color: 'green' })
    } else {
      const id = draftListingId.value || safeUUID()
      await api.createMarketplaceListing(communityId.value, {
        id,
        title: title.value.trim(),
        description: description.value,
        price: Number(price.value),
        imageUrls: finalImages,
        tagIds
      })
      toast.add({ title: '发布成功', color: 'green' })
    }
    router.push(`/community/${communityId.value}/marketplace`)
  } catch (e: any) {
    err.value = e?.message || '保存失败'
  } finally {
    saving.value = false
  }
}

async function doWithdraw() {
  if (!editingId.value) return
  withdrawing.value = true
  try {
    await api.withdrawMarketplaceListing(communityId.value, editingId.value)
    toast.add({ title: '已撤回', color: 'green' })
    router.replace({
      path: `/community/${communityId.value}/marketplace/create`,
      query: {
        fromWithdraw: editingId.value
      }
    })
    editingId.value = null
    listingStatus.value = null
    draftListingId.value = safeUUID()
  } catch (e: any) {
    toast.add({ title: e?.message || '撤回失败', color: 'red' })
  } finally {
    withdrawing.value = false
  }
}

async function loadForEdit(id: string) {
  const { listing } = await api.getMarketplaceListing(communityId.value, id)
  if (listing.sellerId !== userStore.user?.id) {
    router.replace(`/community/${communityId.value}/marketplace`)
    return
  }
  if (listing.status !== 'active') {
    toast.add({ title: '当前状态不可编辑', color: 'red' })
    router.replace(`/community/${communityId.value}/marketplace/${id}`)
    return
  }
  editingId.value = listing.id
  listingStatus.value = listing.status
  draftListingId.value = listing.id
  title.value = listing.title
  description.value = listing.description
  price.value = listing.price
  images.value = [...listing.imageUrls]
  selectedTagIds.value = new Set(listing.tags.map((t) => t.id))
}

async function loadFromWithdraw(id: string) {
  try {
    const { listing } = await api.getMarketplaceListing(communityId.value, id)
    if (listing.sellerId !== userStore.user?.id) return
    title.value = listing.title
    description.value = listing.description
    price.value = listing.price
    images.value = [...listing.imageUrls]
    selectedTagIds.value = new Set(listing.tags.map((t) => t.id))
    draftListingId.value = safeUUID()
  } catch (_) {
    /* ignore */
  }
}

async function initPage() {
  await communityStore.setCurrentCommunity(communityId.value)
  tagList.value = await api.getMarketplaceTags(communityId.value)
  draftListingId.value = safeUUID()

  if (editId.value) {
    await loadForEdit(editId.value)
  } else if (fromWithdraw.value) {
    await loadFromWithdraw(fromWithdraw.value)
  }
}

onMounted(() => initPage())

watch(
  () => route.query.fromWithdraw,
  async (v) => {
    if (typeof v === 'string' && v) await loadFromWithdraw(v)
  }
)
</script>
