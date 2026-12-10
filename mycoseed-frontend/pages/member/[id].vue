<template>
  <div class="min-h-screen pb-24">
    <!-- 顶部个人信息区域 -->
    <div class="mx-4 mt-4 relative">
      <NuxtLink
        v-if="isMyProfile"
        to="/settings"
        class="absolute top-2 right-2 z-10 w-10 h-10 flex items-center justify-center rounded-xl bg-input-bg border border-border text-text-title transition-all hover:scale-105 shadow-soft"
        title="设置"
      >
        ⚙️
      </NuxtLink>
      <!-- 翻转卡片容器 -->
      <div
        data-testid="member-flip-card"
        class="flip-card-container"
        :class="{ 'is-flipped': isFlipped, 'cursor-default': !canFlip, 'cursor-pointer': canFlip }"
        @click="toggleFlip()"
      >
        <div class="flip-card-inner">
          <!-- 卡片正面 -->
          <div class="flip-card-face flip-card-front bg-white border border-border rounded-2xl shadow-soft p-6 pb-8 relative min-h-[340px] flex items-center justify-center">
            <div class="flex flex-col items-center gap-4">
        <!-- 头像 -->
        <div class="relative">
          <PixelAvatar
            v-if="member?.avatar"
            :src="member.avatar"
            size="xl"
          />
          <PixelAvatar
            v-else
            :seed="member?.name || member?.avatarSeed || 'user'"
            size="xl"
          />
        </div>

        <!-- 姓名与简介 -->
        <div class="text-center w-full max-w-xs">
          <h1 class="font-bold text-2xl mb-1">{{ member?.name }}</h1>
          <div v-if="member?.bio" class="text-sm text-gray-600 mt-2 px-4 max-w-xs mx-auto">
            {{ member.bio }}
          </div>
          <div v-if="flipHintText" class="text-xs text-gray-400 mt-3 px-4">
            {{ flipHintText }}
          </div>
        </div>
            </div>
          </div>

          <!-- 卡片背面：整面阻止点击冒泡，避免误触翻转；需点击「返回」才翻回正面 -->
          <div class="flip-card-face flip-card-back bg-white border border-border rounded-2xl shadow-soft p-6 pt-14 pb-8 relative" @click.stop>
            <div class="flex flex-col gap-4">
              <!-- 钱包地址（有地址才显示） -->
              <div
                v-if="walletAddress"
                data-testid="member-wallet-bar"
                class="flex items-center gap-2 px-3 py-1.5 bg-gray-100 border border-border rounded-2xl shadow-soft-sm w-full min-w-0"
              >
                <PixelAvatar :seed="walletAddress || 'user'" size="sm" :fallback-text="currentChain.shortName" class="flex-shrink-0" />
                <span class="text-base truncate flex-1">{{ truncatedAddress }}</span>
                <button
                  @click.stop="copyAddress"
                  class="text-gray-400 hover:text-black transition-colors cursor-pointer flex-shrink-0"
                  title="复制地址"
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </button>
              </div>

              <div class="flex flex-col items-center gap-3" :class="walletAddress ? 'mt-2' : ''">
                <!-- 二维码（有地址才显示） -->
                <div v-if="walletAddress" class="relative" data-testid="member-qr">
                  <div v-if="qrCodeUrl" class="w-32 h-32 bg-white border-4 border-black p-2">
                    <img :src="qrCodeUrl" alt="QR Code" class="w-full h-full image-pixelated" />
                  </div>
                  <div v-else class="w-32 h-32 bg-gray-100 border-4 border-black flex items-center justify-center">
                    <span class="text-gray-400 text-sm">加载中...</span>
                  </div>
                </div>

                <!-- 仅自己可见：积分汇总 -->
                <div
                  v-if="isMyProfile"
                  data-testid="member-points"
                  class="w-full max-w-xs text-center space-y-1.5"
                >
                  <template v-if="hasAnyPoints">
                    <div
                      v-if="showNt"
                      data-testid="member-nt"
                      class="text-xs text-text-body"
                    >
                      <span class="text-text-placeholder">NT</span>
                      <span class="ml-1 font-medium">{{ ntBalanceDisplay }}</span>
                    </div>
                    <div
                      v-for="row in offchainPoints"
                      :key="row.communityId"
                      class="text-xs text-text-body"
                      data-testid="member-offchain-row"
                    >
                      <span class="text-text-placeholder">{{ row.communityName }} · {{ row.pointName }}</span>
                      <span class="ml-1 font-medium">{{ formatPoints(row.balance) }}</span>
                    </div>
                  </template>
                  <div
                    v-else
                    data-testid="member-points-empty"
                    class="text-xs text-gray-400"
                  >
                    暂时还没有任何积分
                  </div>
                </div>

                <!-- 返回正面 -->
                <button type="button" @click.stop="toggleFlip" class="text-xs text-gray-400 hover:text-black mt-2">
                  返回
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 商城付款提示（从预订跳转而来，默认在买家本人主页展示付款金额与备注） -->
    <div v-if="marketPayHint" class="mx-4 mt-4 p-4 rounded-2xl border-2 border-amber-500 bg-amber-50">
      <div class="text-sm font-bold text-amber-900 mb-2">商城付款信息</div>
      <p v-if="marketPayToId" class="text-sm text-amber-900 mb-2">
        请将款项转至
        <NuxtLink :to="`/member/${marketPayToId}`" class="underline font-bold text-primary">卖家主页</NuxtLink>
        展示的钱包地址。
      </p>
      <p v-else class="text-sm text-amber-900">请在钱包转账时填写以下金额与备注。</p>
      <ul class="mt-2 text-sm text-amber-900 space-y-1">
        <li>金额：<span class="font-mono font-bold">{{ marketPayHint.amount }}</span></li>
        <li>备注：<span class="font-mono break-all">{{ marketPayHint.remark }}</span></li>
      </ul>
      <button
        type="button"
        class="mt-3 text-xs text-amber-800 underline"
        @click="copyMarketPaySummary"
      >
        复制金额与备注
      </button>
    </div>

    <!-- 下方 Tab 区域 -->
    <div class="mt-4 px-4">
      <!-- 顶级 Tab：我参与的 / 我发布的 / 待付款 -->
      <div class="flex items-center justify-between border-b-2 border-black mb-4 gap-4">
        <div class="flex overflow-x-auto scrollbar-hide flex-1">
          <button
            v-for="tab in visibleTabs"
            :key="tab.id"
            @click="activeTab = tab.id; activeFilter = 'all'"
            :class="[
              'px-3 py-2 font-bold text-sm whitespace-nowrap transition-colors',
              activeTab === tab.id ? 'bg-black text-white' : 'text-gray-500 hover:bg-gray-100'
            ]"
          >
            {{ tab.label }}
            <span
              v-if="isMyProfile && tab.id === 'PAYMENT' && pendingPaymentCount > 0"
              class="ml-1 text-orange-500"
            >({{ pendingPaymentCount }})</span>
          </button>
        </div>
      </div>

      <!-- 二级筛选（待付款 Tab 不显示） -->
      <div v-if="activeTab !== 'PAYMENT'" class="flex gap-2 mb-4 overflow-x-auto scrollbar-hide">
        <button
          v-for="filter in currentFilterTabs"
          :key="filter.id"
          @click="activeFilter = filter.id"
          :class="[
            'px-3 py-1 text-xs font-bold whitespace-nowrap rounded-full transition-colors',
            activeFilter === filter.id ? 'bg-black text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          ]"
        >
          {{ filter.label }}
        </button>
      </div>

      <!-- Tab 内容 -->
      <div class="min-h-[300px]">
        <!-- 加载状态 -->
        <div v-if="loadingTasks || loadingPending || loadingEvents" class="text-center py-8 text-gray-500">
          加载中...
        </div>

        <template v-else>
          <!-- 任务列表加载失败 -->
          <div
            v-if="tasksLoadError && activeTab !== 'PAYMENT'"
            class="text-center py-12"
          >
            <div class="text-4xl mb-4">⚠️</div>
            <div class="text-gray-500 mb-4">{{ tasksLoadError }}</div>
            <button
              type="button"
              class="px-4 py-2 rounded-xl bg-black text-white text-sm font-bold hover:opacity-90"
              @click="retryLoadTasks"
            >
              点击重试
            </button>
          </div>

          <!-- 待付款 Tab -->
          <div v-else-if="activeTab === 'PAYMENT'" class="space-y-3">
            <div
              v-for="item in pendingFeed"
              :key="item.id"
              class="bg-white border border-orange-200 rounded-2xl p-4 shadow-soft-sm hover:shadow-soft transition-shadow cursor-pointer"
              @click="navigateTo(item.sourceUrl)"
            >
              <div class="flex justify-between items-start gap-2">
                <div class="min-w-0">
                  <span class="text-[10px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded">{{ item.typeLabel }}</span>
                  <div class="font-bold text-lg leading-tight mt-1">{{ item.title }}</div>
                </div>
                <span class="font-bold text-xs text-orange-600 bg-orange-50 px-2 py-0.5 rounded shrink-0">
                  {{ getEventPaymentStatusLabel(item.status) }}
                </span>
              </div>
              <div class="text-sm text-gray-600 mt-2">{{ item.amount }} 积分</div>
            </div>
            <div v-if="pendingFeed.length === 0" class="text-center py-12">
              <div class="text-4xl mb-4">✅</div>
              <div class="text-gray-500">暂无待付款项</div>
            </div>
          </div>

          <!-- 我参与的 / 我发布的：任务+活动混排 -->
          <div v-else-if="currentFeed.length > 0" class="space-y-4">
            <div
              v-for="item in currentFeed"
              :key="item.id"
              class="bg-white border border-border rounded-2xl p-4 shadow-soft-sm hover:shadow-soft transition-shadow cursor-pointer"
              @click="navigateTo(item.sourceUrl)"
            >
              <div class="flex justify-between items-start gap-2 mb-1">
                <div class="min-w-0 flex-1">
                  <span class="text-[10px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded mr-1">
                    {{ item.kind === 'event' ? '📅 活动' : '📋 任务' }}
                  </span>
                  <span
                    v-if="item.needsPayment && activeTab === 'ACCEPTED'"
                    class="text-[10px] font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded"
                  >待付款</span>
                  <div class="font-bold text-lg leading-tight mt-1">{{ item.title }}</div>
                </div>
                <div
                  v-if="item.kind === 'task' && item.task?.status === 'completed' && activeTab === 'ACCEPTED'"
                  class="font-bold text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded shrink-0"
                >
                  +{{ item.task.reward }} {{ taskRewardSymbols[item.task.id] || '积分' }}
                </div>
              </div>
              <div v-if="item.kind === 'task' && item.task" class="flex items-center gap-2 mb-2 flex-wrap">
                <span
                  v-if="item.statusText"
                  :class="item.statusBadgeClass"
                >{{ item.statusText }}</span>
                <template v-if="item.task.status === 'completed' && activeTab === 'PUBLISHED'">
                  <span v-if="taskChainMap[item.task.id]?.length" class="font-bold text-[10px] text-green-600 bg-green-50 px-2 py-0.5 rounded">
                    已转账 {{ weiToToken(taskChainMap[item.task.id][0]?.actual_amount || taskChainMap[item.task.id][0]?.amount) || item.task.reward }} 积分
                  </span>
                  <span v-else-if="item.task.transferredAt" class="font-bold text-[10px] text-orange-600 bg-orange-50 px-2 py-0.5 rounded">
                    已标记转账 {{ item.task.reward }} 积分
                  </span>
                  <span v-else class="font-bold text-[10px] text-orange-600 bg-orange-50 px-2 py-0.5 rounded">
                    待转账 {{ item.task.reward }} 积分
                  </span>
                </template>
              </div>
              <div class="text-xs text-gray-500">{{ item.dateLabel }}</div>
              <div v-if="item.amountLabel" class="text-sm text-gray-600 mt-1">{{ item.amountLabel }}</div>
              <div v-if="item.description" class="text-xs text-gray-600 mt-1 line-clamp-2">{{ item.description }}</div>
            </div>
          </div>

          <!-- 空状态 -->
          <div v-else class="text-center py-12">
            <div class="text-4xl mb-4">📋</div>
            <div class="text-gray-500">{{ emptyTabMessage }}</div>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onActivated } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '~/stores/user'
import PixelAvatar from '~/components/pixel/PixelAvatar.vue'
import {
  getMemberById,
  getCommunities,
  getMyTasks,
  getMyPaymentsPending,
  getMyParticipatedEvents,
  getMyPublishedEvents,
  getWalletAddressByMemberId,
  getMyPointsSummary,
  getApiBaseUrl,
  getTaskTransactions,
  type Task,
  type MyPaymentsPendingResponse,
  type EventParticipationItem,
  type EventPublicationItem,
  type PointsSummaryOffchain,
} from '~/utils/api'
import { getTaskRewardSymbol, weiToToken } from '~/utils/display'
import {
  getTaskStatusText,
  getTaskStatusBadgeClass,
  getEventPaymentStatusLabel,
} from '~/utils/taskStatus'
import {
  buildAcceptedFeed,
  buildPublishedFeed,
  buildPendingPaymentFeed,
  filterPublishedTasks,
  filterAcceptedTasks,
} from '~/utils/participationFeed'

definePageMeta({
  layout: 'default'
})

const route = useRoute()
const router = useRouter()
const memberId = route.params.id as string  // UUID是字符串，不需要parseInt

const marketPayHint = computed(() => {
  const amount = route.query.marketAmount as string | undefined
  const remark = route.query.marketRemark as string | undefined
  if (!amount && !remark) return null
  return { amount: amount || '—', remark: remark || '—' }
})

const marketPayToId = computed(() => (route.query.marketPayTo as string) || '')

async function copyMarketPaySummary() {
  const amount = route.query.marketAmount as string | undefined
  const remark = route.query.marketRemark as string | undefined
  const text = `金额：${amount || ''}\n备注：${remark || ''}`
  try {
    await navigator.clipboard.writeText(text)
    toast.add({ title: '已复制', color: 'green' })
  } catch {
    toast.add({ title: '请手动复制：' + text, color: 'red' })
  }
}
const activeTab = ref('ACCEPTED')
const isFlipped = ref(false)
const userStore = useUserStore()
const toast = useToast()

// 钱包相关状态
const walletAddress = ref('')

// 自己的积分汇总（仅 isMyProfile 加载）
const offchainPoints = ref<PointsSummaryOffchain[]>([])
const ntBalance = ref<string | null>(null)
const currentChain = ref({
  id: 10,
  name: 'OP Mainnet',
  shortName: 'OP',
  nativeCurrency: {
    symbol: 'ETH'
  }
})

// 截断的钱包地址
const truncatedAddress = computed(() => {
  if (walletAddress.value.length <= 10) return walletAddress.value
  return `${walletAddress.value.slice(0, 6)}...${walletAddress.value.slice(-4)}`
})

// 二维码URL
const qrCodeUrl = computed(() => {
  if (!walletAddress.value) return ''
  return `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${walletAddress.value}`
})

// 判断是否是当前用户自己的页面
const isMyProfile = computed(() => {
  return userStore.user?.id === memberId
})

const canFlip = computed(() => isMyProfile.value || !!walletAddress.value)

const flipHintText = computed(() => {
  if (isMyProfile.value) return '点击查看积分'
  if (walletAddress.value) return '点击卡片查看数字身份'
  return ''
})

const showNt = computed(() => {
  const n = Number(ntBalance.value)
  return ntBalance.value != null && Number.isFinite(n) && n > 0
})

const ntBalanceDisplay = computed(() => {
  if (!showNt.value || ntBalance.value == null) return ''
  const n = Number(ntBalance.value)
  if (!Number.isFinite(n)) return ntBalance.value
  return n.toLocaleString('zh-CN', { maximumFractionDigits: 6 })
})

const hasAnyPoints = computed(() => showNt.value || offchainPoints.value.length > 0)

const tabs = [
  { id: 'ACCEPTED', label: '我参与的' },
  { id: 'PUBLISHED', label: '我发布的' },
  { id: 'PAYMENT', label: '待付款' },
]

const visibleTabs = computed(() => {
  if (isMyProfile.value) return tabs
  return tabs.filter((t) => t.id !== 'PAYMENT')
})

const publishedFilterTabs = [
  { id: 'all', label: '全部' },
  { id: 'pending_payment', label: '待付款' },
  { id: 'pending', label: '可领取' },
  { id: 'unsubmit', label: '待审核' },
  { id: 'completed', label: '已完成' },
  { id: 'expired', label: '已失效' },
]

const claimedFilterTabs = [
  { id: 'all', label: '全部' },
  { id: 'to_submit', label: '待提交' },
  { id: 'reviewing', label: '审核中' },
  { id: 'completed', label: '已完成' },
  { id: 'rejected', label: '已驳回' },
  { id: 'expired', label: '已过期' },
]

const currentFilterTabs = computed(() => {
  if (activeTab.value === 'PAYMENT') return []
  return activeTab.value === 'PUBLISHED' ? publishedFilterTabs : claimedFilterTabs
})

// Mock Data
const member = ref<any>(null)
const history = ref<any[]>([])
const communities = ref<any[]>([])
const allTasks = ref<Task[]>([])
const tasksLoadError = ref<string | null>(null)
const loadingTasks = ref(false)
const loadingPending = ref(false)
const loadingEvents = ref(false)
const pendingPayments = ref<MyPaymentsPendingResponse | null>(null)
const participatedEvents = ref<EventParticipationItem[]>([])
const publishedEvents = ref<EventPublicationItem[]>([])
const taskRewardSymbols = ref<Record<number, string>>({})
const taskChainMap = ref<Record<string, any[]>>({})
const activeFilter = ref('all')

const navigateTo = (path: string) => {
  router.push(path)
}

// 翻转卡片切换（别人无地址时不可翻）
const toggleFlip = () => {
  if (!canFlip.value && !isFlipped.value) return
  isFlipped.value = !isFlipped.value
}

// 复制地址
const copyAddress = async () => {
  const text = walletAddress.value
  
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      toast.add({ title: '地址已复制到剪贴板', color: 'green' })
      return
    } catch (err) {
      console.error('Clipboard API 失败:', err)
    }
  }
  
  try {
    const textArea = document.createElement('textarea')
    textArea.value = text
    textArea.style.position = 'fixed'
    textArea.style.left = '-999999px'
    textArea.style.top = '-999999px'
    document.body.appendChild(textArea)
    textArea.focus()
    textArea.select()
    
    const successful = document.execCommand('copy')
    document.body.removeChild(textArea)
    
    if (successful) {
      toast.add({ title: '地址已复制到剪贴板', color: 'green' })
    } else {
      throw new Error('execCommand 失败')
    }
  } catch (err) {
    console.error('复制失败:', err)
    toast.add({ title: `请手动复制: ${text}`, color: 'red' })
  }
}

const formatPoints = (points: number): string => {
  return points.toLocaleString('zh-CN')
}

const loadMyPointsSummary = async () => {
  if (!isMyProfile.value) {
    offchainPoints.value = []
    ntBalance.value = null
    return
  }
  try {
    const summary = await getMyPointsSummary()
    offchainPoints.value = (summary.offchain || []).filter((r) => Number(r.balance) > 0)
    const n = summary.nt != null ? Number(summary.nt) : 0
    ntBalance.value = summary.nt != null && Number.isFinite(n) && n > 0 ? summary.nt : null
  } catch (error) {
    console.error('Failed to load points summary:', error)
    offchainPoints.value = []
    ntBalance.value = null
  }
}

// 发布的任务（我是创建者）
const filteredPublishedTasks = computed(() => {
  const userId = userStore.user?.id
  if (!userId) return []
  const mine = allTasks.value.filter((t) => t.creatorId === userId)
  const chainMap: Record<string, boolean> = {}
  for (const [id, txs] of Object.entries(taskChainMap.value)) {
    chainMap[id] = !!(txs as unknown[])?.length
  }
  return filterPublishedTasks(mine, activeFilter.value, chainMap)
})

// 领取的任务（我是领取者）
const filteredAcceptedTasks = computed(() => {
  const userId = userStore.user?.id
  if (!userId) return []
  const mine = allTasks.value.filter((t) => t.claimerId === userId)
  return filterAcceptedTasks(mine, activeFilter.value)
})

const hasChainTxMap = computed(() => {
  const map: Record<string, boolean> = {}
  for (const [id, txs] of Object.entries(taskChainMap.value)) {
    map[id] = !!(txs as unknown[])?.length
  }
  return map
})

const acceptedFeed = computed(() =>
  buildAcceptedFeed(
    filteredAcceptedTasks.value,
    participatedEvents.value,
    activeFilter.value,
    getTaskStatusText,
    getTaskStatusBadgeClass,
    formatTaskDate
  )
)

const publishedFeed = computed(() =>
  buildPublishedFeed(
    filteredPublishedTasks.value,
    publishedEvents.value,
    activeFilter.value,
    hasChainTxMap.value,
    getTaskStatusText,
    getTaskStatusBadgeClass,
    formatTaskDate
  )
)

const currentFeed = computed(() => {
  if (activeTab.value === 'ACCEPTED') return acceptedFeed.value
  if (activeTab.value === 'PUBLISHED') return publishedFeed.value
  return []
})

const pendingFeed = computed(() => {
  if (!pendingPayments.value) return []
  return buildPendingPaymentFeed(
    pendingPayments.value.asPublisher,
    pendingPayments.value.asParticipant
  )
})

const pendingPaymentCount = computed(() => pendingFeed.value.length)

const emptyTabMessage = computed(() => {
  if (activeTab.value === 'PAYMENT') return '暂无待付款项'
  if (activeTab.value === 'PUBLISHED') {
    if (activeFilter.value === 'pending_payment') return '暂无待付款的任务'
    return '还没有发布任何内容'
  }
  if (activeFilter.value !== 'all') return '暂无符合条件的任务'
  return '还没有参与任何内容'
})

async function loadParticipatedEvents() {
  if (!isMyProfile.value) {
    participatedEvents.value = []
    return
  }
  try {
    const res = await getMyParticipatedEvents(getApiBaseUrl())
    participatedEvents.value = res.events
  } catch (error) {
    console.error('Failed to load participated events:', error)
    participatedEvents.value = []
  }
}

async function loadPublishedEventsList() {
  if (!isMyProfile.value) {
    publishedEvents.value = []
    return
  }
  try {
    const res = await getMyPublishedEvents(getApiBaseUrl())
    publishedEvents.value = res.events
  } catch (error) {
    console.error('Failed to load published events:', error)
    publishedEvents.value = []
  }
}

async function loadEventsData() {
  loadingEvents.value = true
  try {
    await Promise.all([loadParticipatedEvents(), loadPublishedEventsList()])
  } finally {
    loadingEvents.value = false
  }
}

async function refreshProfileLists() {
  await Promise.all([loadClaimedTasks(), loadPendingPayments(), loadEventsData()])
}

async function loadPendingPayments() {
  if (!isMyProfile.value) {
    pendingPayments.value = null
    return
  }
  loadingPending.value = true
  try {
    pendingPayments.value = await getMyPaymentsPending(getApiBaseUrl())
  } catch (error) {
    console.error('Failed to load pending payments:', error)
    pendingPayments.value = { counts: { asPublisher: 0, asParticipant: 0 }, asPublisher: [], asParticipant: [] }
  } finally {
    loadingPending.value = false
  }
}

async function retryLoadTasks() {
  tasksLoadError.value = null
  await loadClaimedTasks()
}

// 加载任务列表
const loadClaimedTasks = async () => {
  loadingTasks.value = true
  tasksLoadError.value = null
  try {
    const baseUrl = getApiBaseUrl()
    const tasks = await getMyTasks(baseUrl)
    allTasks.value = tasks

    // 为每个任务获取对应的积分符号
    const allCommunities = await getCommunities()
    for (const task of allTasks.value) {
      const symbol = await getTaskRewardSymbol(task, allCommunities)
      taskRewardSymbols.value[task.id] = symbol
    }

    // 查询已完成任务的链上交易记录
    const completedTasks = tasks.filter(t => t.status === 'completed')
    if (completedTasks.length > 0) {
      const chainMap: Record<string, any[]> = {}
      await Promise.all(
        completedTasks.map(async (t) => {
          try {
            const txs = await getTaskTransactions(t.id, baseUrl)
            if (txs && txs.length > 0) chainMap[t.id] = txs
          } catch { /* ignore */ }
        })
      )
      taskChainMap.value = chainMap
    }
  } catch (error: any) {
    console.error('Failed to load tasks:', error)
    allTasks.value = []
    tasksLoadError.value = error?.message || '加载失败，请稍后重试'
  } finally {
    loadingTasks.value = false
  }
}

// 格式化任务日期
const formatTaskDate = (task: Task): string => {
  let dateStr = ''
  let action = ''
  
  if (task.completedAt) {
    dateStr = task.completedAt
    action = '完成于'
  } else if (task.submittedAt) {
    dateStr = task.submittedAt
    action = '提交于'
  } else if (task.claimedAt) {
    dateStr = task.claimedAt
    action = '领取于'
  } else {
    dateStr = task.createdAt
    action = '创建于'
  }
  
  const date = new Date(dateStr)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  const hours = Math.floor(diff / (1000 * 60 * 60))
  const minutes = Math.floor(diff / (1000 * 60))
  
  let timeStr = ''
  if (days > 0) {
    timeStr = `${days}天前`
  } else if (hours > 0) {
    timeStr = `${hours}小时前`
  } else if (minutes > 0) {
    timeStr = `${minutes}分钟前`
  } else {
    timeStr = '刚刚'
  }
  
  return `${action} ${timeStr}`
}


onMounted(async () => {
  // 确保用户信息已加载
  await userStore.getUser()
  
  // 从 API 获取成员数据
  try {
    member.value = await getMemberById(memberId)
    
    // 获取钱包地址
    try {
      walletAddress.value = await getWalletAddressByMemberId(memberId)
    } catch (error) {
      console.error('Failed to load wallet address:', error)
    }

    // 仅自己加载积分汇总
    await loadMyPointsSummary()
    
    if (member.value) {
      // 获取成员所属的社群信息
      const allCommunities = await getCommunities()
      communities.value = allCommunities
        .filter(c => member.value.communities.includes(c.id))
        .map(c => ({
          id: c.id,
          name: c.name,
          points: member.value.reputation, // 使用成员的声誉值作为在该社群的积分
          pointName: c.pointName // 添加社区积分名称
        }))
      
      // 生成历史记录（基于成员的贡献）
      history.value = [
        { 
          id: 1, 
          title: `完成了 ${member.value.completedTasks} 个任务`, 
          date: '最近', 
          community: communities.value[0]?.name || '社群', 
          points: member.value.totalReward * 100, 
          icon: '✅' 
        },
        { 
          id: 2, 
          title: `贡献了 ${member.value.totalContributions} 次`, 
          date: '最近', 
          community: communities.value[0]?.name || '社群', 
          points: member.value.totalContributions * 10, 
          icon: '🌟' 
        },
      ]
      
      // 加载任务、活动与待付款
      await refreshProfileLists()
    }
  } catch (error) {
    console.error('Failed to load member data:', error)
  }
})

onActivated(() => {
  if (isMyProfile.value) {
    refreshProfileLists()
  }
})
</script>

<style scoped>
.scrollbar-hide::-webkit-scrollbar {
    display: none;
}
.scrollbar-hide {
    -ms-overflow-style: none;
    scrollbar-width: none;
}

.image-pixelated {
  image-rendering: pixelated;
}

/* 翻转卡片：翻开后背面相对定位，高度随积分列表自适应拉长 */
.flip-card-container {
  width: 100%;
  perspective: 1000px;
}

.flip-card-inner {
  position: relative;
  width: 100%;
  min-height: 340px;
  transform-style: preserve-3d;
  transition: transform 0.6s cubic-bezier(0.4, 0, 0.2, 1);
}

.flip-card-container.is-flipped .flip-card-inner {
  transform: rotateY(180deg);
}

.flip-card-face {
  width: 100%;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

.flip-card-front {
  position: relative;
}

.flip-card-back {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  min-height: 100%;
  transform: rotateY(180deg);
}

.flip-card-container.is-flipped .flip-card-front {
  position: absolute;
  top: 0;
  left: 0;
}

.flip-card-container.is-flipped .flip-card-back {
  position: relative;
  height: auto;
}
</style>
