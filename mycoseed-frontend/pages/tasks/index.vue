<template>
  <div class="min-h-screen bg-background py-8">
    <div class="mx-auto w-full min-w-0 max-w-[1536px] px-0 sm:px-6">
      <!-- 页头：标题 + 创建任务 -->
      <div class="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div class="min-w-0">
          <h1 class="text-2xl font-semibold leading-8 text-text-title">任务广场</h1>
          <p class="mt-0.5 text-[13px] leading-5 text-text-body">发现社区里的好任务，用行动兑换积分与认可</p>
        </div>
        <PixelButton
          v-if="isAuthenticated && canPublishTask"
          variant="primary"
          size="lg"
          class="ml-auto shrink-0"
          @click="navigateTo('/tasks/create')"
        >
          <span class="inline-flex items-center gap-1.5 whitespace-nowrap">
            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            <span>创建任务</span>
          </span>
        </PixelButton>
      </div>

      <!-- 统一工具栏：状态分段 + 搜索排序 + 标签筛选 -->
      <div class="mb-6 rounded-xl border border-border bg-card p-3 shadow-soft sm:p-4">
        <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <!-- 状态分段控件 -->
          <div
            class="flex w-full min-w-0 flex-wrap items-center gap-0.5 rounded-[10px] bg-muted p-1 ring-1 ring-inset ring-border sm:inline-flex sm:w-auto"
            role="group"
            aria-label="任务状态"
          >
            <button
              v-for="tab in statusTabs"
              :key="tab.id"
              type="button"
              :aria-pressed="activeStatusTab === tab.id"
              @click="activeStatusTab = tab.id"
              :class="[
                'inline-flex h-8 items-center rounded-lg px-3 text-[13px] font-medium whitespace-nowrap transition-all',
                activeStatusTab === tab.id
                  ? 'bg-card font-semibold text-primary'
                  : 'text-text-body hover:text-text-title'
              ]"
            >
              {{ tab.label }}
            </button>
          </div>

          <!-- 搜索框 + 排序下拉 -->
          <div class="flex w-full min-w-0 flex-col items-stretch gap-2 sm:w-auto sm:flex-none sm:flex-row sm:items-center">
            <div class="relative w-full min-w-0 sm:w-[248px] sm:flex-none">
              <svg class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-placeholder" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
              </svg>
              <input
                v-model="searchQuery"
                type="text"
                placeholder="搜索任务..."
                class="h-9 w-full rounded-lg border border-border bg-input-bg pl-9 pr-3 text-[13px] text-text-title placeholder:text-text-placeholder transition-colors hover:border-border-strong hover:bg-card focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/10"
              />
            </div>
            <select
              v-model="sortBy"
              aria-label="排序方式"
              class="h-9 w-full shrink-0 rounded-lg border border-border bg-input-bg px-3 text-[13px] font-medium text-text-body transition-colors hover:border-border-strong hover:bg-card focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/10 sm:w-auto"
            >
              <option value="createdAt">最新发布</option>
              <option value="deadline">即将截止</option>
              <option value="reward">积分最高</option>
            </select>
          </div>
        </div>

        <!-- 标签筛选 -->
        <div
          v-if="availableTags.length > 0"
          class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3"
        >
          <span class="inline-flex shrink-0 items-center gap-1.5 text-[13px] leading-none text-text-placeholder">
            <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M9.568 3H5.25A2.25 2.25 0 0 0 3 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 0 0 5.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 0 0 9.568 3Z" />
              <path d="M6.5 6.5h.01" />
            </svg>
            <span>标签</span>
          </span>
          <div class="flex min-w-0 flex-wrap items-center gap-1.5" role="group" aria-label="标签筛选">
            <button
              type="button"
              @click="activeTagId = ''"
              :class="[
                'inline-flex h-7 items-center rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-all',
                !activeTagId
                  ? 'bg-primary text-white border-primary'
                  : 'bg-card text-text-body border-border hover:border-border-strong hover:bg-input-bg hover:text-text-title'
              ]"
            >
              全部标签
            </button>
            <button
              v-for="tag in availableTags"
              :key="tag.id"
              type="button"
              @click="activeTagId = activeTagId === tag.id ? '' : tag.id"
              :class="[
                'inline-flex h-7 items-center rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-all',
                activeTagId === tag.id
                  ? 'text-white border-transparent'
                  : 'bg-card text-text-body border-border hover:border-border-strong hover:bg-input-bg hover:text-text-title'
              ]"
              :style="activeTagId === tag.id ? { backgroundColor: tag.colorHex, borderColor: tag.colorHex } : {}"
            >
              {{ tag.name }}
            </button>
          </div>
          <span
            v-if="!loading && !hasMore && taskItems.length > 0"
            class="ml-auto shrink-0 text-xs leading-none text-text-placeholder tabular-nums"
          >
            共 {{ taskItems.length }} 个任务
          </span>
        </div>
      </div>

      <!-- 加载状态 -->
      <div v-if="loading" class="text-center py-12">
        <div class="text-xl text-text-body animate-pulse">加载中...</div>
      </div>

      <!-- 内容列表 -->
      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <!-- 任务卡片 -->
        <PixelCard
          v-for="item in taskItems"
          :key="`task-${item.id}`"
          hover
          class="cursor-pointer task-card-container w-full min-w-0"
          @click="navigateTo(`/tasks/${item.id}`)"
        >
          <template #header>
            <div class="flex flex-wrap justify-between items-center gap-2 w-full min-w-0">
              <!-- 左侧：头像 + 名字在上，发布时间在下 -->
              <div class="flex items-start gap-2 min-w-0 flex-1">
                <div class="flex-shrink-0">
                  <PixelAvatar
                    v-if="item.creatorAvatar"
                    :src="item.creatorAvatar"
                    size="sm"
                    class="rounded-full"
                  />
                  <PixelAvatar
                    v-else
                    :seed="item.creator || '系统'"
                    size="sm"
                    class="rounded-full"
                  />
                </div>
                <div class="flex flex-col min-w-0">
                  <span class="text-text-body text-sm font-medium truncate">{{ item.creator || '系统' }}</span>
                  <span class="text-xs text-text-placeholder mt-0.5">发布于 {{ formatTimeAgo(item.createdAt || item.deadline) }}</span>
                </div>
              </div>
              <!-- 右侧：状态标签 -->
              <div class="flex-shrink-0">
                <span
                  v-if="item.status === 'completed' && taskChainMap[item.id]?.length"
                  class="text-xs bg-success-soft text-success px-2 py-1 rounded-xl font-medium"
                >
                  已转账 {{ weiToToken(taskChainMap[item.id][0]?.actual_amount || taskChainMap[item.id][0]?.amount) || item.reward || 0 }} {{ pointName }}
                </span>
                <span
                  v-else-if="item.status === 'completed' && item._task?.transferredAt && isDbTask(item)"
                  class="text-xs bg-success-soft text-success px-2 py-1 rounded-xl font-medium"
                >
                  已到账 {{ formatItemReward(item) }} {{ pointName }}
                </span>
                <span
                  v-else-if="item.status === 'completed' && item._task?.transferredAt"
                  class="text-xs bg-warning-soft text-warning px-2 py-1 rounded-xl font-medium"
                >
                  已标记转账 {{ formatItemReward(item) }} {{ pointName }}
                </span>
                <span
                  v-else-if="item.status === 'completed' && isDbTask(item)"
                  class="text-xs bg-warning-soft text-warning px-2 py-1 rounded-xl font-medium"
                >
                  待发放 {{ formatItemReward(item) }} {{ pointName }}
                </span>
                <span
                  v-else-if="item.status === 'completed'"
                  class="text-xs bg-warning-soft text-warning px-2 py-1 rounded-xl font-medium"
                >
                  待转账 {{ formatItemReward(item) }} {{ pointName }}
                </span>
                <span v-else class="text-xs bg-input-bg text-text-body px-2 py-1 rounded-xl font-medium">
                  {{ getTaskStatusText(item.status, item._task) }}
                </span>
              </div>
            </div>
          </template>
          
          <div class="task-card-content">
            <h3 class="font-bold text-lg text-text-title line-clamp-1">{{ item.title }}</h3>
            <p class="text-text-body text-sm line-clamp-2 mt-1 whitespace-pre-wrap">{{ item.description }}</p>
            <!-- 标签 -->
            <div v-if="item.tags && item.tags.length > 0" class="mt-2 flex gap-1.5 flex-wrap">
              <span
                v-for="tag in item.tags"
                :key="tag.id"
                class="text-[10px] px-2 py-0.5 rounded-lg text-white font-medium"
                :style="{ backgroundColor: tag.colorHex }"
              >{{ tag.name }}</span>
            </div>
            <!-- 多人任务标签 -->
            <div v-if="Number(item._task?.participantLimit) > 1" class="mt-2 flex gap-2">
              <span class="text-xs bg-muted text-text-body px-2 py-1 rounded-lg border border-border">多人任务</span>
            </div>
          </div>

          <template #footer>
            <div class="flex flex-wrap items-center justify-between gap-2 w-full min-w-0">
              <!-- 左侧：积分 -->
              <div class="text-primary font-bold flex items-center gap-1">
                <div class="w-3 h-3 bg-primary rounded-full"></div>
                {{ formatItemReward(item) }} {{ pointName }}
              </div>
              <!-- 右侧：倒计时 + 右箭头按钮（固定在右下角） -->
              <div class="flex items-center gap-2 flex-shrink-0">
                <div v-if="item.deadline" class="flex items-center gap-1 text-xs text-text-body">
                  <!-- 灰色极简时钟图标 -->
                  <svg class="w-3.5 h-3.5 text-text-placeholder" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="10" stroke-width="1.5" stroke="currentColor" fill="none"/>
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 6v6l4 2" stroke="currentColor"/>
                  </svg>
                  <span>{{ formatDeadlineCountdown(item.deadline || '') }}</span>
                </div>
                <button
                  class="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center hover:bg-primary/80 transition-colors flex-shrink-0"
                  @click.stop="navigateTo(`/tasks/${item.id}`)"
                  aria-label="查看详情"
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path>
                  </svg>
                </button>
              </div>
            </div>
          </template>
        </PixelCard>
      </div>

      <!-- 空状态 -->
      <div v-if="!loading && taskItems.length === 0" class="text-center py-12">
        <div class="text-xl text-text-body mb-4">暂无内容</div>
      </div>

      <!-- 加载更多 -->
      <div v-if="taskItems.length > 0" class="mt-8 text-center">
        <div v-if="loadingMore" class="text-text-body animate-pulse py-4">加载更多...</div>
        <button
          v-else-if="hasMore"
          type="button"
          class="px-6 py-2 rounded-2xl bg-card border border-border text-sm text-text-body hover:bg-input-bg transition-colors"
          @click="loadMore"
        >
          加载更多
        </button>
        <div v-else class="text-sm text-text-placeholder py-4">已加载全部任务</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import PixelCard from '~/components/pixel/PixelCard.vue'
import PixelButton from '~/components/pixel/PixelButton.vue'
import PixelAvatar from '~/components/pixel/PixelAvatar.vue'
import { useUserStore } from '~/stores/user'
import { useCommunityStore } from '~/stores/community'
import { getPlazaTasksPage, getApiBaseUrl, getTaskTransactions, type Task, type TaskTag } from '~/utils/api'
import { parseBeijingTime, getCurrentBeijingDate } from '~/utils/time'
import { weiToToken, formatTaskRewardDisplay, getPointLabel } from '~/utils/display'
import { getTaskStatusText } from '~/utils/taskStatus'

const formatItemReward = (item: any) => {
  const t = item?._task || item
  return formatTaskRewardDisplay({
    reward: item?.reward ?? t?.reward,
    transferredAt: item?.transferredAt ?? t?.transferredAt,
    rewardMode: item?.rewardMode || t?.rewardMode || t?.taskInfo?.rewardMode,
    rewardMin: item?.rewardMin ?? t?.rewardMin ?? t?.taskInfo?.rewardMin,
    rewardMax: item?.rewardMax ?? t?.rewardMax ?? t?.taskInfo?.rewardMax,
  })
}
const isDbTask = (item: any) => {
  const t = item?._task || item
  const mode = item?.pointsMode || t?.pointsMode || t?.taskInfo?.pointsMode
  if (mode === 'db') return true
  if (mode === 'chain') return false
  return String(item?.currency || t?.currency || '').toUpperCase() === 'PTS'
}
definePageMeta({
  layout: 'default'
})

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const communityStore = useCommunityStore()
const pointName = computed(() => getPointLabel(communityStore.currentCommunity?.pointName))

// 判断用户是否已登录
const isAuthenticated = computed(() => {
  return !!userStore.user
})

// 社区发布权限：总管理员可收紧「谁可以发任务」
const canPublishTask = ref(false)
async function loadPublishPermission() {
  const cid = communityStore.currentCommunityId
  if (!cid) {
    canPublishTask.value = false
    return
  }
  try {
    const perm = await getCommunityPublishPermissions(cid)
    canPublishTask.value = perm.canPublishTask === true
  } catch (_) {
    // 接口异常时不阻断入口，后端仍会校验
    canPublishTask.value = true
  }
}

const navigateTo = (path: string) => {
  router.push(path)
}

// 状态筛选标签
const activeStatusTab = ref('all')
const statusTabs = [
  { id: 'all', label: '全部' },
  { id: 'pending', label: '可领取' }, // 包含"未领取"和"未领完"（多人项目没领完的）
  { id: 'unsubmit', label: '待审核' }, // 包含"待提交"（claimed/unsubmit）和"审核中"（submitted/under_review）
  { id: 'completed', label: '已完成' },
  { id: 'expired', label: '已失效' }
]

// 搜索、排序、标签筛选
const searchQuery = ref('')
const sortBy = ref<'createdAt' | 'deadline' | 'reward'>('createdAt')
const activeTagId = ref('')
const availableTags = ref<TaskTag[]>([])

// 加载状态
const loading = ref(false)
const loadingMore = ref(false)
const hasMore = ref(false)
const nextCursor = ref<string | null>(null)

// 任务列表
const tasks = ref<Task[]>([])

// 链上交易记录：taskId -> transactions[]
const taskChainMap = ref<Record<string, any[]>>({})

const plazaQueryParams = () => ({
  communityId: communityStore.currentCommunityId || undefined,
  sort: sortBy.value,
  status: activeStatusTab.value as 'all' | 'pending' | 'unsubmit' | 'completed' | 'expired',
  tagId: activeTagId.value || undefined,
  search: searchQuery.value.trim() || undefined,
  limit: 20,
})

const enrichCompletedTaskChain = async (newTasks: Task[]) => {
  const baseUrl = getApiBaseUrl()
  const completedTasks = newTasks.filter(t => t.status === 'completed')
  if (completedTasks.length === 0) return
  await Promise.all(
    completedTasks.map(async (t) => {
      try {
        const txs = await getTaskTransactions(t.id, baseUrl)
        if (txs?.length) {
          taskChainMap.value = { ...taskChainMap.value, [t.id]: txs }
        }
      } catch { /* ignore */ }
    })
  )
}

const loadPage = async (append: boolean) => {
  const baseUrl = getApiBaseUrl()
  const page = await getPlazaTasksPage(baseUrl, {
    ...plazaQueryParams(),
    cursor: append ? nextCursor.value : null,
  })
  tasks.value = append ? [...tasks.value, ...page.items] : page.items
  nextCursor.value = page.nextCursor
  hasMore.value = page.hasMore
  await enrichCompletedTaskChain(page.items)
}

// 从 API 加载数据（按当前社区 + 筛选分页）
const loadData = async () => {
  loading.value = true
  nextCursor.value = null
  hasMore.value = false
  try {
    const communityId = communityStore.currentCommunityId || undefined
    if (communityId) {
      try {
        const api = useApi()
        availableTags.value = await api.listTaskTags(communityId)
      } catch { /* ignore */ }
    } else {
      availableTags.value = []
    }
    await loadPage(false)
  } catch (error) {
    console.error('加载数据失败:', error)
    tasks.value = []
  } finally {
    loading.value = false
  }
}

const loadMore = async () => {
  if (!hasMore.value || loadingMore.value || loading.value) return
  loadingMore.value = true
  try {
    await loadPage(true)
  } catch (error) {
    console.error('加载更多失败:', error)
  } finally {
    loadingMore.value = false
  }
}

// 任务数据项类型
interface TaskItem {
  id: string | number
  title: string
  description: string
  status: string
  reward?: number
  deadline?: string
  submitDeadline?: string
  createdAt?: string
  creator?: string
  creatorId?: string
  creatorAvatar?: string
  tags?: { id: string; name: string; colorHex: string }[]
  _task?: Task // 原始任务对象，用于判断是否失效
}

// 任务列表（服务端已筛选排序）
const taskItems = computed<TaskItem[]>(() => {
  return tasks.value.map(task => ({
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    reward: task.reward,
    deadline: task.deadline || task.completedAt || task.updatedAt || task.createdAt || '',
    submitDeadline: task.submitDeadline || '',
    createdAt: task.createdAt,
    creator: task.creatorName || '系统',
    creatorId: task.creatorId,
    creatorAvatar: task.creatorAvatar,
    tags: task.tags || [],
    _task: task
  }))
})

// 筛选/排序变更时重新请求第一页
let filterDebounce: ReturnType<typeof setTimeout> | null = null
const scheduleReload = () => {
  if (filterDebounce) clearTimeout(filterDebounce)
  filterDebounce = setTimeout(() => {
    if (route.path === '/tasks') loadData()
  }, 300)
}

watch([activeStatusTab, sortBy, activeTagId], () => scheduleReload())
watch(searchQuery, () => scheduleReload())

// 格式化时间差（统一使用 UTC+8 北京时间，不受机器时区影响）
const formatTimeAgo = (dateString: string): string => {
  if (!dateString) return ''
  
  // 使用统一的时间解析函数，将 YYYY-MM-DDTHH:mm 当作北京时间（UTC+8）处理
  const date = parseBeijingTime(dateString)
  if (!date) {
    console.warn(`[formatTimeAgo] 无法解析时间格式: ${dateString}`)
    return ''
  }
  
  // 获取当前北京时间（UTC+8）
  const now = getCurrentBeijingDate()
  
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)
  
  if (diffMins < 60) {
    return `${Math.max(0, diffMins)}分钟前`
  } else if (diffHours < 24) {
    return `${diffHours}小时前`
  } else {
    return `${diffDays}天前`
  }
}

// 格式化提交截止时间（用于卡片展示，显示为北京时间）
const formatSubmitDeadline = (dateString: string): string => {
  if (!dateString) return ''
  const date = parseBeijingTime(dateString)
  if (!date || isNaN(date.getTime())) return ''
  const beijing = new Date(date.getTime() + 8 * 60 * 60 * 1000)
  const month = beijing.getUTCMonth() + 1
  const day = beijing.getUTCDate()
  const hour = beijing.getUTCHours()
  const minute = beijing.getUTCMinutes()
  return `${month}月${day}日 ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

// 格式化领取截止时间倒计时（显示为"X年后"、"X天后"、"X小时后"）
const formatDeadlineCountdown = (deadlineString: string): string => {
  if (!deadlineString) return ''
  
  const deadline = parseBeijingTime(deadlineString)
  if (!deadline) return ''
  
  const now = getCurrentBeijingDate()
  const diffMs = deadline.getTime() - now.getTime()
  
  if (diffMs <= 0) {
    return '已截止'
  }
  
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)
  const diffYears = Math.floor(diffMs / (365.25 * 86400000))
  
  if (diffYears > 0) {
    return `${diffYears}年后`
  } else if (diffDays > 0) {
    return `${diffDays}天后`
  } else if (diffHours > 0) {
    return `${diffHours}小时后`
  } else {
    return diffMins > 0 ? `${diffMins}分钟后` : '即将截止'
  }
}

// 组件挂载时加载数据
onMounted(async () => {
  // 确保用户信息已加载
  await userStore.getUser()
  loadPublishPermission()
  loadData()
})

// 监听路由变化，当从创建页面返回时重新加载
watch(() => communityStore.currentCommunityId, () => {
  loadPublishPermission()
  if (route.path === '/tasks') loadData()
})
watch(() => route.fullPath, () => {
  if (route.path === '/tasks') {
    loadData()
  }
}, { immediate: false })
</script>

<style scoped>
/* 任务卡片容器：使用flex布局，header在顶部，footer在底部 */
.task-card-container {
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
}

.task-card-container :deep(.relative) {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.task-card-container :deep([class*="border-b"]) {
  flex-shrink: 0;
}

.task-card-content {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.task-card-container :deep([class*="border-t"]) {
  flex-shrink: 0;
  margin-top: auto;
}

.line-clamp-1 {
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-clamp: 1;
}

.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-clamp: 2;
}
</style>




