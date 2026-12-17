<template>
  <aside class="hidden lg:flex flex-col fixed inset-y-0 left-0 w-60 bg-card border-r border-border z-40">
    <!-- 社区切换 -->
    <div ref="switcherRef" class="relative p-3 border-b border-border">
      <button
        type="button"
        class="w-full flex items-center gap-2.5 p-2 rounded-lg hover:bg-muted transition-colors text-left"
        @click="toggleCommunityDropdown"
      >
        <div class="w-8 h-8 rounded-lg overflow-hidden bg-muted flex items-center justify-center shrink-0">
          <img
            v-if="communityStore.currentCommunity?.avatarUrl"
            :src="communityStore.currentCommunity.avatarUrl"
            :alt="communityStore.currentCommunity?.name"
            class="w-full h-full object-cover"
          />
          <img
            v-else
            src="/images/icons/myco-seed-logo.svg"
            alt="MycoSeed"
            class="w-5 h-5"
          />
        </div>
        <div class="flex-1 min-w-0">
          <div class="text-sm font-semibold text-text-title truncate">
            {{ currentCommunityName || '未选择社区' }}
          </div>
          <div class="text-xs text-primary font-medium leading-tight">切换</div>
        </div>
      </button>

      <Transition name="dropdown">
        <div
          v-if="showCommunityDropdown"
          class="absolute left-3 right-3 top-full mt-1 z-50 max-h-64 overflow-y-auto bg-card border border-border rounded-xl shadow-soft-lg py-1"
        >
          <div v-if="myCommunitiesLoading" class="px-3 py-2.5 text-xs text-text-placeholder">加载中...</div>
          <template v-else-if="myCommunities.length">
            <button
              v-for="c in myCommunities"
              :key="c.id"
              type="button"
              class="w-full px-3 py-2 text-left text-sm hover:bg-muted flex items-center gap-2 transition-colors"
              :class="{ 'bg-primary-soft text-primary': communityStore.currentCommunityId === c.id }"
              @click="selectCommunity(c.id)"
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
              @click="showCommunityDropdown = false"
            >
              前往社区广场
            </NuxtLink>
          </div>
        </div>
      </Transition>
    </div>

    <!-- 导航 -->
    <nav class="flex-1 overflow-y-auto px-3 py-3">
      <div v-for="group in navGroups" :key="group.label" class="mb-5 last:mb-0">
        <div class="px-3 mb-1.5 text-xs font-medium text-text-placeholder">{{ group.label }}</div>
        <NuxtLink
          v-for="item in group.items"
          :key="item.label"
          :to="item.to"
          class="flex items-center gap-2.5 h-10 px-3 rounded-lg text-sm font-medium transition-colors mb-0.5"
          :class="isActive(item) ? 'bg-primary-soft text-primary' : 'text-text-body hover:bg-muted hover:text-text-title'"
        >
          <Icon :name="item.icon" class="w-5 h-5 shrink-0" />
          <span class="truncate">{{ item.label }}</span>
        </NuxtLink>
      </div>
    </nav>

    <!-- 当前用户 -->
    <div class="border-t border-border p-2">
      <NuxtLink
        v-if="userStore.isAuthenticated"
        :to="profilePath"
        class="flex items-center gap-2.5 p-2 rounded-lg hover:bg-muted transition-colors"
      >
        <PixelAvatar
          :src="userStore.user?.avatar || ''"
          :seed="userStore.user?.name || userStore.user?.id || 'user'"
          size="sm"
        />
        <div class="flex-1 min-w-0">
          <div class="text-sm font-medium text-text-title truncate">{{ userStore.user?.name || '未设置昵称' }}</div>
          <div class="text-xs text-text-placeholder truncate">{{ shortUserId }}</div>
        </div>
      </NuxtLink>
      <PixelButton v-else size="sm" block @click="router.push('/auth/login')">登录</PixelButton>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PixelAvatar from '~/components/pixel/PixelAvatar.vue'
import PixelButton from '~/components/pixel/PixelButton.vue'
import { useCommunityStore } from '~/stores/community'
import { useUserStore } from '~/stores/user'

interface NavItem {
  label: string
  to: string
  icon: string
  match: (path: string) => boolean
}

const route = useRoute()
const router = useRouter()
const communityStore = useCommunityStore()
const userStore = useUserStore()

const currentCommunityName = computed(() => communityStore.currentCommunity?.name || null)
const currentCommunityId = computed(() => communityStore.currentCommunityId)

const profilePath = computed(() => {
  const id = userStore.user?.id
  return id ? `/member/${id}` : '/auth/login'
})

const shortUserId = computed(() => {
  const id = userStore.user?.id || ''
  return id ? id.slice(0, 8) : '未登录'
})

const navGroups = computed(() => {
  const cid = currentCommunityId.value
  const eventsPath = cid ? `/community/${cid}/events` : '/communities'
  const mallPath = cid ? `/community/${cid}/marketplace` : '/communities'
  const groups: { label: string; items: NavItem[] }[] = [
    {
      label: '社区',
      items: [
        { label: '社区首页', to: '/', icon: 'heroicons:home', match: (p) => p === '/' },
        { label: '社区广场', to: '/communities', icon: 'heroicons:squares-2x2', match: (p) => p.startsWith('/communities') },
      ],
    },
    {
      label: '协作',
      items: [
        { label: '任务', to: '/tasks', icon: 'heroicons:clipboard-document-list', match: (p) => p.startsWith('/tasks') },
        { label: '活动', to: eventsPath, icon: 'heroicons:calendar-days', match: (p) => p.startsWith('/community/') && p.includes('/events') || p.startsWith('/activities') },
        { label: '商城', to: mallPath, icon: 'heroicons:shopping-bag', match: (p) => p.startsWith('/community/') && p.includes('/marketplace') },
      ],
    },
    {
      label: '我的',
      items: [
        { label: '消息', to: '/messages', icon: 'heroicons:bell', match: (p) => p.startsWith('/messages') },
        { label: '个人主页', to: profilePath.value, icon: 'heroicons:user', match: (p) => p.startsWith('/member/') },
        { label: '设置', to: '/settings', icon: 'heroicons:cog-6-tooth', match: (p) => p.startsWith('/settings') },
      ],
    },
  ]
  return groups
})

function isActive(item: NavItem) {
  return item.match(route.path)
}

const communitiesPathWithFrom = computed(() => {
  const from = route.fullPath && route.fullPath !== '/communities' ? encodeURIComponent(route.fullPath) : ''
  return from ? `/communities?from=${from}` : '/communities'
})

const switcherRef = ref<HTMLElement | null>(null)
const showCommunityDropdown = ref(false)
const myCommunities = ref<Awaited<ReturnType<typeof communityStore.getAllCommunities>>>([])
const myCommunitiesLoading = ref(false)

function toggleCommunityDropdown() {
  showCommunityDropdown.value = !showCommunityDropdown.value
}

async function loadMyCommunities() {
  myCommunitiesLoading.value = true
  try {
    myCommunities.value = await communityStore.getAllCommunities()
  } catch {
    myCommunities.value = []
  } finally {
    myCommunitiesLoading.value = false
  }
}

async function selectCommunity(id: string) {
  await communityStore.setCurrentCommunity(id)
  showCommunityDropdown.value = false
}

function onDocumentClick(e: MouseEvent) {
  if (showCommunityDropdown.value && switcherRef.value && !switcherRef.value.contains(e.target as Node)) {
    showCommunityDropdown.value = false
  }
}

watch(showCommunityDropdown, (open) => {
  if (open) loadMyCommunities()
})

onMounted(() => {
  if (typeof document !== 'undefined') {
    document.addEventListener('click', onDocumentClick)
  }
})

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.removeEventListener('click', onDocumentClick)
  }
})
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
