<template>
  <div class="min-h-screen bg-background pb-24">
    <header class="sticky top-0 z-40 bg-card border-b border-border px-4 py-3 flex items-center justify-between">
      <button type="button" class="p-2 -ml-2 rounded-xl hover:bg-input-bg" @click="router.back()">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/></svg>
      </button>
      <h1 class="text-lg font-bold text-text-title">社区发布权限管理</h1>
      <div class="w-9" />
    </header>

    <div class="max-w-2xl mx-auto px-4 py-6 space-y-6">
      <p v-if="loading" class="text-text-placeholder">加载中...</p>
      <p v-else-if="!isSuperAdmin" class="text-red-600">无权限，仅总管理员可设置</p>

      <template v-else>
        <section
          v-for="block in permissionBlocks"
          :key="block.kind"
          class="bg-card rounded-2xl border border-border p-4 space-y-3"
        >
          <div>
            <h2 class="font-bold text-text-title">{{ block.title }}</h2>
            <p class="text-sm text-text-placeholder mt-1">{{ block.hint }}</p>
          </div>

          <div class="space-y-2">
            <label
              v-for="opt in scopeOptions"
              :key="opt.value"
              class="flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors"
              :class="scopeOf(block.kind) === opt.value ? 'border-primary bg-primary/5' : 'border-border bg-input-bg'"
            >
              <input
                type="radio"
                class="mt-1 accent-primary"
                :name="`scope-${block.kind}`"
                :value="opt.value"
                :checked="scopeOf(block.kind) === opt.value"
                @change="setScope(block.kind, opt.value)"
              />
              <div>
                <div class="font-medium text-text-title">{{ opt.label }}</div>
                <div class="text-xs text-text-placeholder">{{ opt.desc }}</div>
              </div>
            </label>
          </div>

          <div v-if="scopeOf(block.kind) === 'custom'" class="pt-1 space-y-3">
            <div class="relative">
              <input
                :value="searchOf(block.kind)"
                type="text"
                placeholder="搜索本社区成员（昵称 / ID）"
                class="w-full px-4 py-2 rounded-xl border border-border bg-input-bg text-text-body"
                @input="onSearchInput(block.kind, $event)"
                @focus="syncResults(block.kind)"
              />
              <div
                v-if="resultsOf(block.kind).length > 0"
                class="absolute z-10 w-full mt-1 bg-card border border-border rounded-xl shadow-lg max-h-48 overflow-y-auto"
              >
                <button
                  v-for="m in resultsOf(block.kind)"
                  :key="m.userId"
                  type="button"
                  class="w-full px-4 py-2 text-left hover:bg-input-bg text-text-body text-sm border-b border-border last:border-0"
                  @click="addMember(block.kind, m)"
                >
                  <div class="font-medium">{{ m.name || '未命名' }}</div>
                  <div class="text-xs text-text-placeholder font-mono">{{ m.userId }}</div>
                </button>
              </div>
            </div>

            <div v-if="selectedOf(block.kind).length === 0" class="text-sm text-text-placeholder">
              尚未添加指定成员（管理员始终可以发布）
            </div>
            <ul v-else class="space-y-2">
              <li
                v-for="m in selectedOf(block.kind)"
                :key="m.userId"
                class="flex items-center justify-between px-3 py-2 rounded-xl bg-input-bg"
              >
                <div class="flex items-center gap-2 min-w-0">
                  <PixelAvatar :seed="m.avatar || m.name || m.userId" size="sm" />
                  <span class="text-sm text-text-body truncate">{{ m.name || m.userId }}</span>
                </div>
                <button type="button" class="text-xs text-red-600 px-2 py-1" @click="removeMember(block.kind, m.userId)">
                  移除
                </button>
              </li>
            </ul>
          </div>
        </section>

        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>

        <button
          type="button"
          class="w-full py-3 rounded-2xl bg-primary text-white font-medium disabled:opacity-50"
          :disabled="saving"
          @click="save"
        >
          {{ saving ? '保存中...' : '保存权限设置' }}
        </button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PixelAvatar from '~/components/pixel/PixelAvatar.vue'
import {
  getApiBaseUrl,
  getCommunityById,
  getCommunityMembers,
  getCommunityPublishPermissions,
  updateCommunityPublishPermissions,
  type CommunityMemberItem,
  type PublishScope,
  type CommunityPublishPermissions,
} from '~/utils/api'

definePageMeta({ layout: 'default', middleware: 'auth' })

type Kind = 'task' | 'event'

const route = useRoute()
const router = useRouter()
const id = route.params.id as string

const loading = ref(true)
const saving = ref(false)
const error = ref('')
const myRole = ref<string | null>(null)
const members = ref<(CommunityMemberItem & { id: string; avatarSeed?: string })[]>([])

const taskScope = ref<PublishScope>('everyone')
const eventScope = ref<PublishScope>('admins')
const taskUserIds = ref<string[]>([])
const eventUserIds = ref<string[]>([])

const taskSearch = ref('')
const eventSearch = ref('')
const taskResults = ref<CommunityMemberItem[]>([])
const eventResults = ref<CommunityMemberItem[]>([])

const isSuperAdmin = computed(() => myRole.value === 'super_admin')

const scopeOptions: Array<{ value: PublishScope; label: string; desc: string }> = [
  { value: 'admins', label: '仅管理员', desc: '总管理员 + 分管理员' },
  { value: 'everyone', label: '所有人', desc: '本社区全体成员' },
  { value: 'custom', label: '指定人', desc: '管理员 + 下方指定的成员' },
]

const permissionBlocks = [
  { kind: 'task' as Kind, title: '成员任务权限管理', hint: '设置谁可以在本社区发布任务，默认所有人' },
  { kind: 'event' as Kind, title: '成员活动权限管理', hint: '设置谁可以在本社区发布活动，默认仅管理员' },
]

function scopeOf(kind: Kind) {
  return kind === 'task' ? taskScope.value : eventScope.value
}

function setScope(kind: Kind, scope: PublishScope) {
  if (kind === 'task') taskScope.value = scope
  else eventScope.value = scope
  if (scope === 'custom') syncResults(kind)
}

function searchOf(kind: Kind) {
  return kind === 'task' ? taskSearch.value : eventSearch.value
}

function resultsOf(kind: Kind) {
  return kind === 'task' ? taskResults.value : eventResults.value
}

function selectedIdsOf(kind: Kind) {
  return kind === 'task' ? taskUserIds.value : eventUserIds.value
}

function selectedOf(kind: Kind) {
  const ids = selectedIdsOf(kind)
  return ids
    .map((uid) => members.value.find((m) => m.userId === uid))
    .filter(Boolean) as (CommunityMemberItem & { id: string; avatarSeed?: string })[]
}

function onSearchInput(kind: Kind, e: Event) {
  const value = (e.target as HTMLInputElement).value
  if (kind === 'task') taskSearch.value = value
  else eventSearch.value = value
  syncResults(kind)
}

function syncResults(kind: Kind) {
  const q = searchOf(kind).trim().toLowerCase()
  const selected = new Set(selectedIdsOf(kind))
  const base = members.value.filter((m) => !selected.has(m.userId))
  const filtered = q
    ? base.filter(
        (m) =>
          (m.name && m.name.toLowerCase().includes(q)) ||
          m.userId.toLowerCase().includes(q)
      )
    : base
  const list = filtered.slice(0, 10)
  if (kind === 'task') taskResults.value = list
  else eventResults.value = list
}

function addMember(kind: Kind, m: CommunityMemberItem) {
  const ids = selectedIdsOf(kind)
  if (!ids.includes(m.userId)) ids.push(m.userId)
  if (kind === 'task') taskSearch.value = ''
  else eventSearch.value = ''
  syncResults(kind)
}

function removeMember(kind: Kind, userId: string) {
  const ids = selectedIdsOf(kind)
  const idx = ids.indexOf(userId)
  if (idx >= 0) ids.splice(idx, 1)
  syncResults(kind)
}

function applyConfig(config: CommunityPublishPermissions) {
  taskScope.value = config.taskScope
  eventScope.value = config.eventScope
  taskUserIds.value = [...config.taskUserIds]
  eventUserIds.value = [...config.eventUserIds]
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [community, memberList, permissions] = await Promise.all([
      getCommunityById(id),
      getCommunityMembers(id, getApiBaseUrl()),
      getCommunityPublishPermissions(id, getApiBaseUrl()).catch(() => null),
    ])
    myRole.value = community?.myRole || null
    members.value = memberList || []
    if (permissions) applyConfig(permissions)
  } catch (e: any) {
    error.value = e.message || '加载失败'
  } finally {
    loading.value = false
  }
}

async function save() {
  if (saving.value) return
  saving.value = true
  error.value = ''
  try {
    const res = await updateCommunityPublishPermissions(
      id,
      {
        taskScope: taskScope.value,
        eventScope: eventScope.value,
        taskUserIds: taskUserIds.value,
        eventUserIds: eventUserIds.value,
      },
      getApiBaseUrl()
    )
    applyConfig(res)
    savedTip.value = '保存成功'
    setTimeout(() => { savedTip.value = '' }, 3000)
  } catch (e: any) {
    savedTip.value = ''
    error.value = e.message || '保存失败'
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>
