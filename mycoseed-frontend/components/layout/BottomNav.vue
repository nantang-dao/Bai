<template>
  <!-- 手机端固定底部导航（桌面端隐藏） -->
  <nav class="fixed bottom-0 left-0 right-0 h-14 bg-card border-t border-border z-40 lg:hidden">
    <div class="flex justify-around items-center h-full">
      <NuxtLink
        v-for="item in navItems"
        :key="item.label"
        :to="item.path"
        class="flex flex-col items-center justify-center gap-0.5 w-full h-full transition-colors"
        :class="isActive(item) ? 'text-primary' : 'text-text-placeholder'"
      >
        <Icon :name="item.icon" class="w-5 h-5" />
        <span class="text-[11px] font-medium leading-none">{{ item.label }}</span>
      </NuxtLink>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useUserStore } from '~/stores/user'
import { useCommunityStore } from '~/stores/community'

const route = useRoute()
const userStore = useUserStore()
const communityStore = useCommunityStore()

const getMyProfilePath = () => {
  const user = userStore.user
  if (user?.id) {
    return `/member/${user.id}`
  }
  return '/auth/login'
}

const eventsPath = computed(() => {
  const id = communityStore.currentCommunityId
  if (!id) return '/communities'
  return `/community/${id}/events`
})

const navItems = computed(() => [
  { label: '社区', path: '/', icon: 'heroicons:home', match: (p: string) => p === '/' },
  { label: '任务', path: '/tasks', icon: 'heroicons:clipboard-document-list', match: (p: string) => p.startsWith('/tasks') },
  { label: '活动', path: eventsPath.value, icon: 'heroicons:calendar-days', match: (p: string) => p.startsWith('/activities') || (p.startsWith('/community/') && p.includes('/events')) },
  { label: '我的', path: getMyProfilePath(), icon: 'heroicons:user', match: (p: string) => p.startsWith('/member/') },
])

function isActive(item: { path: string; match: (p: string) => boolean }) {
  return item.match(route.path)
}
</script>
