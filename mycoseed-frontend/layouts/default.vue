<template>
  <div class="min-h-screen bg-background">
    <!-- 桌面侧栏 -->
    <LayoutSidebar />

    <div class="lg:pl-60 min-h-screen flex flex-col">
      <!-- 桌面顶栏 -->
      <LayoutHeader />

      <!-- 移动顶栏 -->
      <div class="lg:hidden h-14 bg-card border-b border-border flex items-center justify-between gap-2 sticky top-0 z-40 px-4">
        <div class="flex items-center gap-2.5 flex-1 min-w-0">
          <div class="w-8 h-8 rounded-lg overflow-hidden flex-shrink-0 bg-muted flex items-center justify-center">
            <img
              v-if="communityStore.currentCommunity?.avatarUrl"
              :src="communityStore.currentCommunity.avatarUrl"
              :alt="communityStore.currentCommunity?.name"
              class="w-full h-full object-cover"
            />
            <img v-else src="/images/icons/myco-seed-logo.svg" alt="MycoSeed" class="w-5 h-5" />
          </div>
          <div class="flex-1 min-w-0">
            <div class="font-semibold text-text-title text-sm truncate">
              {{ currentCommunityName || '未选择社区' }}
            </div>
            <NuxtLink :to="communitiesPathWithFrom" class="text-xs text-primary font-medium leading-tight">
              切换
            </NuxtLink>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <NuxtLink
            :to="mallPath"
            class="w-9 h-9 flex items-center justify-center rounded-lg bg-muted text-text-body hover:text-text-title transition-colors"
            title="社区商城"
            aria-label="社区商城"
          >
            <Icon name="heroicons:shopping-bag" class="w-5 h-5" />
          </NuxtLink>
          <NuxtLink
            v-if="userStore.isAuthenticated"
            to="/messages"
            class="relative w-9 h-9 flex items-center justify-center rounded-lg bg-muted text-text-body hover:text-text-title transition-colors"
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
            class="cursor-pointer rounded-full hover:opacity-85 transition-opacity"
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
      </div>

      <!-- 主内容区域 -->
      <main class="relative flex-grow w-full px-4 lg:px-6 py-4 lg:py-6 pb-[72px] lg:pb-6">
        <NuxtPage />
      </main>
    </div>

    <!-- 移动底栏 -->
    <LayoutBottomNav />

    <UNotifications />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import LayoutSidebar from '~/components/layout/Sidebar.vue'
import LayoutHeader from '~/components/layout/Header.vue'
import LayoutBottomNav from '~/components/layout/BottomNav.vue'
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

const currentCommunityName = computed(() => communityStore.currentCommunity?.name || null)

const communitiesPathWithFrom = computed(() => {
  const from = route.fullPath && route.fullPath !== '/communities' ? encodeURIComponent(route.fullPath) : ''
  return from ? `/communities?from=${from}` : '/communities'
})

const mallPath = computed(() => {
  const id = communityStore.currentCommunityId
  if (!id) return '/communities'
  return `/community/${id}/marketplace`
})

onMounted(async () => {
  await communityStore.initialize()
  await refreshMobileUnread()
})

async function refreshMobileUnread() {
  if (!userStore.isAuthenticated) {
    hasUnread.value = false
    return
  }
  try {
    const summary = await api.getNotificationSummary({ communityId: communityStore.currentCommunityId })
    hasUnread.value = !!summary.hasUnread
  } catch {
    // 忽略错误，避免影响布局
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

watch(
  () => [communityStore.currentCommunityId, userStore.isAuthenticated],
  () => refreshMobileUnread()
)
</script>
