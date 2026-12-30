<template>
  <div class="w-full max-w-[820px] mx-auto pb-24" data-testid="marketplace-tag-settings-page">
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
          <h1 class="text-xl leading-7 font-semibold text-text-title">商城标签管理</h1>
          <p class="text-xs text-text-body mt-0.5">管理{{ communityName }}社区商城的商品标签与颜色</p>
        </div>
      </div>
      <NuxtLink
        :to="`/community/${communityId}/marketplace`"
        class="inline-flex items-center justify-center h-9 px-3.5 rounded-lg border border-border bg-card text-text-title text-[13px] font-medium hover:bg-muted hover:border-border-strong transition-colors shrink-0"
      >
        返回商城
      </NuxtLink>
    </div>

    <p v-if="!isSuperAdmin" class="rounded-xl border border-red-200 bg-destructive-soft text-destructive text-sm px-4 py-3">仅总管理员可编辑</p>

    <template v-else>
      <div class="rounded-xl bg-card border border-border shadow-soft p-4">
        <h2 class="text-sm font-semibold text-text-title mb-3">现有标签</h2>
        <div v-if="!tags.length" class="text-sm text-text-placeholder py-4 text-center">暂无标签</div>
        <ul v-else class="divide-y divide-[#EEF1F6]">
          <li
            v-for="t in tags"
            :key="t.id"
            class="py-2.5 flex items-center justify-between gap-3 first:pt-0 last:pb-0"
            data-testid="marketplace-tag-row"
          >
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-4 h-4 rounded-full shrink-0" :style="{ backgroundColor: t.colorHex }" />
              <span class="font-medium text-sm text-text-title truncate">{{ t.name }}</span>
            </div>
            <button type="button" class="text-sm text-primary font-medium shrink-0 hover:text-primary-hover" @click="openEdit(t)">修改</button>
          </li>
        </ul>
      </div>

      <div class="mt-4 rounded-xl bg-card border border-dashed border-border-strong p-5">
        <h2 class="text-sm font-semibold text-text-title mb-3">新建标签</h2>
        <div class="space-y-2.5">
          <input
            v-model="newName"
            placeholder="标签名称"
            class="w-full h-10 px-3 rounded-lg border border-border bg-input-bg text-sm text-text-title outline-none focus:border-primary focus:bg-card focus:ring-[3px] focus:ring-primary/10"
          />
          <div class="flex items-center gap-2">
            <label class="text-sm text-text-body">颜色</label>
            <input v-model="newColor" type="color" class="h-10 w-16 rounded-lg border border-border bg-card cursor-pointer" />
            <span class="text-xs text-text-placeholder">{{ newColor }}</span>
          </div>
          <button
            type="button"
            class="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-hover transition-colors disabled:opacity-60"
            :disabled="creating"
            data-testid="marketplace-create-tag-btn"
            @click="createTag"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4.5v15m7.5-7.5h-15" /></svg>
            添加
          </button>
        </div>
      </div>
    </template>

    <Teleport to="body">
      <div
        v-if="editing"
        class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        @click.self="editing = null"
      >
        <div class="bg-card rounded-xl border border-border shadow-soft-lg p-6 w-full max-w-sm space-y-3">
          <h3 class="font-semibold text-lg text-text-title">编辑标签</h3>
          <input
            v-model="editName"
            class="w-full h-10 px-3 rounded-lg border border-border bg-input-bg text-sm text-text-title outline-none focus:border-primary focus:bg-card"
          />
          <div class="flex items-center gap-2">
            <label class="text-sm text-text-body">颜色</label>
            <input v-model="editColor" type="color" class="h-10 w-16 rounded-lg border border-border bg-card cursor-pointer" />
          </div>
          <div class="flex gap-2 pt-2">
            <button
              type="button"
              class="flex-1 inline-flex items-center justify-center h-9 rounded-lg border border-border bg-card text-text-title text-sm font-medium hover:bg-muted"
              @click="editing = null"
            >取消</button>
            <button
              type="button"
              class="flex-1 inline-flex items-center justify-center h-9 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-hover disabled:opacity-60"
              :disabled="saving"
              @click="saveEdit"
            >{{ saving ? '保存中…' : '保存' }}</button>
          </div>
          <button type="button" class="text-sm text-destructive w-full pt-2.5 border-t border-border hover:opacity-80" @click="removeTag">
            删除标签
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { MarketplaceTag } from '~/utils/api'
import { useCommunityStore } from '~/stores/community'

definePageMeta({ layout: 'default', middleware: 'auth' })

const route = useRoute()
const router = useRouter()
const api = useApi()
const toast = useToast()
const communityStore = useCommunityStore()

const communityId = computed(() => route.params.id as string)
const communityName = computed(() => communityStore.currentCommunity?.name || '社区')
const isSuperAdmin = computed(() => communityStore.currentCommunity?.myRole === 'super_admin')

const tags = ref<MarketplaceTag[]>([])
const newName = ref('')
const newColor = ref('#22c55e')
const creating = ref(false)

const editing = ref<MarketplaceTag | null>(null)
const editName = ref('')
const editColor = ref('#000000')
const saving = ref(false)

function openEdit(t: MarketplaceTag) {
  editing.value = t
  editName.value = t.name
  editColor.value = t.colorHex
}

async function load() {
  tags.value = await api.getMarketplaceTags(communityId.value)
}

async function createTag() {
  if (!newName.value.trim()) return
  creating.value = true
  try {
    await api.createMarketplaceTag(communityId.value, { name: newName.value.trim(), colorHex: newColor.value })
    newName.value = ''
    toast.add({ title: '已添加', color: 'green' })
    await load()
  } catch (e: any) {
    toast.add({ title: e?.message || '失败', color: 'red' })
  } finally {
    creating.value = false
  }
}

async function saveEdit() {
  if (!editing.value) return
  saving.value = true
  try {
    await api.updateMarketplaceTag(communityId.value, editing.value.id, {
      name: editName.value.trim(),
      colorHex: editColor.value
    })
    toast.add({ title: '已保存', color: 'green' })
    editing.value = null
    await load()
  } catch (e: any) {
    toast.add({ title: e?.message || '失败', color: 'red' })
  } finally {
    saving.value = false
  }
}

async function removeTag() {
  if (!editing.value) return
  try {
    await api.deleteMarketplaceTag(communityId.value, editing.value.id)
    toast.add({ title: '已删除', color: 'green' })
    editing.value = null
    await load()
  } catch (e: any) {
    toast.add({ title: e?.message || '失败', color: 'red' })
  }
}

onMounted(async () => {
  await communityStore.setCurrentCommunity(communityId.value)
  const role = communityStore.currentCommunity?.myRole
  if (role !== 'super_admin') {
    router.replace(`/community/${communityId.value}/marketplace`)
    return
  }
  await load()
})
</script>
