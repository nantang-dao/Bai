<template>
  <header class="hidden lg:flex h-14 sticky top-0 z-30 bg-card border-b border-border items-center justify-between px-6 gap-4 flex-shrink-0">
    <div class="min-w-0">
      <span class="text-sm font-medium text-text-body truncate">{{ pageContext }}</span>
    </div>

    <div class="flex items-center gap-2 shrink-0">
      <NuxtLink
        v-if="userStore.isAuthenticated"
        to="/messages"
        class="relative w-9 h-9 flex items-center justify-center rounded-lg text-text-body hover:bg-muted hover:text-text-title transition-colors"
        title="消息"
        aria-label="消息"
      >
        <Icon name="heroicons:bell" class="w-5 h-5" />
        <span
          v-if="hasUnread"
          class="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#B91C1C] ring-2 ring-card"
        />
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
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PixelAvatar from '~/components/pixel/PixelAvatar.vue'
import PixelButton from '~/components/pixel/PixelButton.vue'
import { useCommunityStore } from '~/stores/community'
import { useUserStore } from '~/stores/user'
import { useApi } from '~/composables/useApi'

const route = useRoute()
const router = useRouter()
const communityStore = useCommunityStore()
const userStore = useUserStore()
const api = useApi()
const hasUnread = ref(false)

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
    hasUnread.value = false
    return
  }
  try {
    const summary = await api.getNotificationSummary({ communityId: communityStore.currentCommunityId })
    hasUnread.value = !!summary.hasUnread
  } catch {
    // 忽略错误，避免影响 header
  }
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
  if (!userStore.user) {
    await userStore.getUser()
  }
  await refreshUnread()
})

watch(
  () => [communityStore.currentCommunityId, userStore.isAuthenticated],
  () => refreshUnread()
)
</script>
