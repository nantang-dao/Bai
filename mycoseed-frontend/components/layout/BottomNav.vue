<template>
  <!-- 手机端固定底部导航（桌面端隐藏） -->
  <nav
    class="fixed bottom-0 left-0 right-0 z-40 bg-card border-t border-border lg:hidden"
    style="padding-bottom: env(safe-area-inset-bottom)"
    aria-label="底部导航"
    data-testid="bottom-nav"
  >
    <div class="flex items-stretch justify-around h-14">
      <NuxtLink
        v-for="item in navItems"
        :key="item.key"
        :to="item.path"
        class="flex flex-1 flex-col items-center justify-center gap-0.5 min-w-0 transition-colors"
        :class="isActive(item) ? 'text-primary' : 'text-text-placeholder'"
        :aria-current="isActive(item) ? 'page' : undefined"
        :data-testid="`bottom-nav-${item.key}`"
      >
        <span
          class="flex items-center justify-center w-10 h-6 rounded-lg transition-colors"
          :class="isActive(item) ? 'bg-primary-soft text-primary' : 'text-text-placeholder'"
        >
          <svg
            class="w-[18px] h-[18px]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path v-for="(d, i) in item.iconPaths" :key="i" :d="d" />
          </svg>
        </span>
        <span
          class="text-[11px] leading-none truncate"
          :class="isActive(item) ? 'font-semibold' : 'font-medium'"
        >{{ item.label }}</span>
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
  {
    key: 'home',
    label: '社区',
    path: '/',
    iconPaths: [
      'm2.25 12 8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25',
    ],
    match: (p: string) => p === '/',
  },
  {
    key: 'tasks',
    label: '任务',
    path: '/tasks',
    iconPaths: [
      'M9 12h3.75M9 15h3.75M9 18h3.75m3-6v7.5M7.5 3h9a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-9a2.25 2.25 0 0 1-2.25-2.25V5.25A2.25 2.25 0 0 1 7.5 3Z',
    ],
    match: (p: string) => p.startsWith('/tasks'),
  },
  {
    key: 'events',
    label: '活动',
    path: eventsPath.value,
    iconPaths: [
      'M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5',
    ],
    match: (p: string) =>
      p.startsWith('/activities') || (p.startsWith('/community/') && p.includes('/events')),
  },
  {
    key: 'profile',
    label: '我的',
    path: getMyProfilePath(),
    iconPaths: [
      'M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z',
    ],
    match: (p: string) => p.startsWith('/member/'),
  },
])

function isActive(item: { path: string; match: (p: string) => boolean }) {
  return item.match(route.path)
}
</script>
