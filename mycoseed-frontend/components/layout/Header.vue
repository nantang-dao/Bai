<template>
  <header class="relative flex h-14 sticky top-0 z-30 bg-card border-b border-border items-center justify-between px-4 lg:px-6 gap-3 flex-shrink-0">
    <!-- 移动端社区切换（桌面端使用左侧栏的切换器） -->
    <div ref="mobileSwitcherRef" class="flex items-center gap-2 flex-1 min-w-0 lg:hidden">
      <button
        type="button"
        class="flex items-center gap-2 min-w-0 rounded-lg -ml-1 px-1 py-1 text-left hover:bg-muted transition-colors"
        aria-haspopup="listbox"
        :aria-expanded="showMobileCommunityDropdown"
        @click="toggleMobileCommunityDropdown"
      >
        <div class="w-8 h-8 rounded-lg overflow-hidden bg-muted flex items-center justify-center shrink-0">
          <img
            v-if="communityStore.currentCommunity?.avatarUrl"
            :src="communityStore.currentCommunity.avatarUrl"
            :alt="communityStore.currentCommunity?.name"
            class="w-full h-full object-cover"
          />
          <img v-else src="/images/icons/myco-seed-logo.svg" alt="MycoSeed" class="w-5 h-5" />
        </div>
        <div class="min-w-0">
          <div class="text-sm font-semibold text-text-title truncate">
            {{ mobileCurrentCommunityName || '未选择社区' }}
          </div>
          <span class="flex items-center gap-0.5 text-xs text-primary font-medium leading-tight">
            切换社区
            <svg
              class="w-3 h-3 transition-transform duration-150"
              :class="{ 'rotate-180': showMobileCommunityDropdown }"
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fill-rule="evenodd"
                d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                clip-rule="evenodd"
              />
            </svg>
          </span>
        </div>
      </button>

      <Transition name="dropdown">
        <div
          v-if="showMobileCommunityDropdown"
          ref="mobileDropdownEl"
          class="absolute left-3 right-3 top-full mt-1 z-50 max-h-72 overflow-y-auto bg-card border border-border rounded-xl shadow-soft-lg py-1 lg:hidden"
        >
          <div v-if="mobileCommunitiesLoading" class="px-3 py-2.5 text-xs text-text-placeholder">加载中...</div>
          <template v-else-if="mobileCommunities.length">
            <button
              v-for="c in mobileCommunities"
              :key="c.id"
              type="button"
              class="w-full px-3 py-2 text-left text-sm hover:bg-muted flex items-center gap-2 transition-colors"
              :class="{ 'bg-primary-soft text-primary': communityStore.currentCommunityId === c.id }"
              @click="selectMobileCommunity(c.id)"
            >
              <div class="w-6 h-6 rounded-md overflow-hidden flex-shrink-0 bg-muted">
                <img v-if="c.avatarUrl" :src="c.avatarUrl" :alt="c.name" class="w-full h-full object-cover" />
                <span v-else class="w-full h-full flex items-center justify-center text-[10px] text-text-body">{{ (c.name || '?')[0] }}</span>
              </div>
              <span class="truncate font-medium">{{ c.name }}</span>
            </button>
          </template>
          <div v-else class="px-3 py-2.5 text-xs text-text-placeholder">暂无已加入社区</div>
          <div class="border-t border-border mt-1 pt-1">
            <NuxtLink
              :to="communitiesPathWithFrom"
              class="block px-3 py-2 text-xs text-primary font-medium hover:bg-muted"
              @click="showMobileCommunityDropdown = false"
            >
              前往社区广场
            </NuxtLink>
          </div>
        </div>
      </Transition>
    </div>

    <div class="hidden lg:block min-w-0">
      <span class="text-sm font-medium text-text-body truncate">{{ pageContext }}</span>
    </div>

    <div class="flex items-center gap-2 shrink-0">
      <NuxtLink
        v-if="userStore.isAuthenticated"
        to="/messages"
        class="relative w-9 h-9 flex items-center justify-center rounded-lg text-text-body hover:bg-muted hover:text-text-title transition-colors"
        title="消息"
        aria-label="消息"
        data-testid="header-notifications-link"
      >
        <Icon name="heroicons:bell" class="w-5 h-5" />
        <span
          v-if="unreadCount > 0"
          class="absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold leading-none text-white tabular-nums ring-2 ring-card"
          data-testid="header-notifications-badge"
          :aria-label="`${unreadCount} 条未读消息`"
        >
          {{ unreadDisplay }}
        </span>
      </NuxtLink>

      <button
        v-if="userStore.isAuthenticated"
        type="button"
        class="rounded-full transition-opacity hover:opacity-85"
        title="个人主页"
        aria-label="个人主页"
        @click="navigateToProfile"
      >
        <PixelAvatar
          :src="userStore.user?.avatar || ''"
          :seed="userStore.user?.name || userStore.user?.id || 'user'"
          size="sm"
        />
      </button>

      <PixelButton v-else size="sm" @click="router.push('/auth/login')">登录</PixelButton>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PixelAvatar from '~/components/pixel/PixelAvatar.vue'
import PixelButton from '~/components/pixel/PixelButton.vue'
import { useCommunityStore } from '~/stores/community'
import { useUserStore } from '~/stores/user'
import { useApi } from '~/composables/useApi'
import type { Community } from '~/utils/api'

const route = useRoute()
const router = useRouter()
const communityStore = useCommunityStore()
const userStore = useUserStore()
const api = useApi()
const unreadCount = ref(0)
const unreadDisplay = computed(() => (unreadCount.value > 99 ? '99+' : String(unreadCount.value)))
let refreshUnreadSeq = 0

// 移动端社区切换下拉（桌面端由 Sidebar 的切换器承担）
const mobileSwitcherRef = ref<HTMLElement | null>(null)
const mobileDropdownEl = ref<HTMLElement | null>(null)
const showMobileCommunityDropdown = ref(false)
const mobileCommunities = ref<Community[]>([])
const mobileCommunitiesLoading = ref(false)

const mobileCurrentCommunityName = computed(() => communityStore.currentCommunity?.name || null)

const communitiesPathWithFrom = computed(() => {
  const from = route.fullPath && route.fullPath !== '/communities' ? encodeURIComponent(route.fullPath) : ''
  return from ? `/communities?from=${from}` : '/communities'
})

function toggleMobileCommunityDropdown() {
  showMobileCommunityDropdown.value = !showMobileCommunityDropdown.value
}

async function loadMobileCommunities() {
  mobileCommunitiesLoading.value = true
  try {
    mobileCommunities.value = await communityStore.getAllCommunities()
  } catch {
    mobileCommunities.value = []
  } finally {
    mobileCommunitiesLoading.value = false
  }
}

async function selectMobileCommunity(id: string) {
  await communityStore.setCurrentCommunity(id)
  showMobileCommunityDropdown.value = false
}

function onMobileDocumentClick(e: MouseEvent) {
  if (!showMobileCommunityDropdown.value) return
  const target = e.target as Node
  if (mobileSwitcherRef.value?.contains(target)) return
  if (mobileDropdownEl.value?.contains(target)) return
  showMobileCommunityDropdown.value = false
}

watch(showMobileCommunityDropdown, (open) => {
  if (open) loadMobileCommunities()
})

const pageContext = computed(() => {
  const p = route.path
  if (p === '/') return communityStore.currentCommunity?.name || '社区首页'
  if (p.startsWith('/communities')) return '社区广场'
  if (p.startsWith('/tasks')) return '任务'
  if (p.includes('/events') || p.startsWith('/activities')) return '活动'
  if (p.includes('/marketplace')) return '商城'
  if (p.startsWith('/messages')) return '消息'
  if (p.startsWith('/settings')) return '设置'
  if (p.startsWith('/member/')) return '个人主页'
  return ''
})

async function refreshUnread() {
  if (!userStore.isAuthenticated) {
    refreshUnreadSeq++
    unreadCount.value = 0
    return
  }
  const seq = ++refreshUnreadSeq
  try {
    const summary = await api.getNotificationSummary({ communityId: communityStore.currentCommunityId })
    if (seq !== refreshUnreadSeq) return
    unreadCount.value = Number(summary.unreadTotal || 0)
  } catch {
    // 忽略错误，避免影响 header
  }
}

function onNotificationsRefresh() {
  void refreshUnread()
}

function navigateToProfile() {
  const user = userStore.user
  if (user?.id) {
    router.push(`/member/${user.id}`)
  } else {
    router.push('/auth/login')
  }
}

onMounted(async () => {
  if (typeof document !== 'undefined') {
    document.addEventListener('click', onMobileDocumentClick)
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('notifications:refresh', onNotificationsRefresh)
  }
  if (!userStore.user) {
    await userStore.getUser()
  }
  await refreshUnread()
})

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.removeEventListener('click', onMobileDocumentClick)
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('notifications:refresh', onNotificationsRefresh)
    refreshUnreadSeq++
  }
})

watch(
  () => [communityStore.currentCommunityId, userStore.isAuthenticated, userStore.user?.id, route.fullPath],
  () => refreshUnread()
)
</script>

<style scoped>
.dropdown-enter-active,
.dropdown-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.dropdown-enter-from,
.dropdown-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
