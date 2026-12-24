<template>
  <div class="min-h-screen bg-background">
    <div class="mx-auto max-w-6xl px-3 md:px-6 py-4 md:py-6">
      <!-- 顶部：返回 + 任务摘要 -->
      <div class="flex items-center justify-between gap-2 mb-4">
        <button
          type="button"
          class="px-3 py-1.5 rounded-xl border border-border bg-card text-sm text-text-body hover:bg-input-bg"
          @click="goBack"
        >
          ← 返回任务详情
        </button>
        <div v-if="task.title" class="text-right min-w-0">
          <div class="text-sm font-bold text-text-title truncate">{{ task.title }}</div>
          <div class="text-xs text-text-placeholder">
            奖励 {{ itemReward(currentItem) ?? task.reward }} {{ taskRewardSymbol }}
            <span v-if="!isReviewer"> · 仅浏览</span>
          </div>
        </div>
      </div>

      <div v-if="loading" class="py-16 text-center text-text-placeholder">加载中...</div>

      <div v-else class="grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] gap-4 items-start">
        <!-- 左侧：审核人员分组（QQ 分组式） -->
        <aside class="bg-card border border-border rounded-2xl shadow-soft overflow-hidden">
          <div class="px-4 py-3 border-b border-border flex items-center justify-between">
            <div class="font-bold text-text-title">任务成员</div>
            <div class="text-xs text-text-placeholder">{{ items.length }} 人</div>
          </div>
          <div class="max-h-[70vh] overflow-y-auto">
            <div v-for="group in groups" :key="group.id" class="border-b border-border last:border-b-0">
              <button
                type="button"
                class="w-full px-3 py-2.5 flex items-center justify-between text-left hover:bg-input-bg"
                @click="toggleGroup(group.id)"
              >
                <span class="flex items-center gap-2 text-sm font-bold text-text-title">
                  <span class="text-xs text-text-placeholder">{{ collapsed[group.id] ? '▶' : '▼' }}</span>
                  {{ group.label }}
                </span>
                <span class="text-xs px-2 py-0.5 rounded-full bg-input-bg text-text-placeholder">{{ group.items.length }}</span>
              </button>
              <div v-show="!collapsed[group.id]" class="pb-2">
                <div v-if="group.items.length === 0" class="px-4 py-2 text-xs text-text-placeholder">暂无</div>
                <button
                  v-for="p in group.items"
                  :key="p.key"
                  type="button"
                  class="w-full px-3 py-2 flex items-center gap-2 text-left transition-colors"
                  :class="p.key === selectedKey ? 'bg-primary/10 border-l-4 border-primary' : 'border-l-4 border-transparent hover:bg-input-bg'"
                  @click="selectItem(p.key)"
                >
                  <div class="w-8 h-8 shrink-0 rounded-xl bg-input-bg border border-border flex items-center justify-center text-xs font-bold text-text-title">
                    {{ (p.submitter.name || '?').charAt(0).toUpperCase() }}
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="text-sm text-text-body truncate">{{ p.submitter.name || '未领取' }}</div>
                    <div class="text-[11px] text-text-placeholder">{{ statusText(p.status) }}</div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </aside>

        <!-- 右侧：任务进度 + 任务材料合并卡片 -->
        <main class="min-w-0">
          <div
            v-if="notice"
            class="mb-3 px-3 py-2 rounded-xl text-sm border"
            :class="noticeError ? 'bg-destructive/10 border-destructive text-destructive' : 'bg-success/20 border-success text-text-body'"
          >
            {{ notice }}
          </div>

          <div v-if="!currentItem" class="bg-card border border-border rounded-2xl shadow-soft p-10 text-center text-text-placeholder">
            暂无可显示的提交
          </div>

          <Transition v-else name="card-flip" mode="out-in">
            <div
              :key="currentItem.key"
              class="bg-card border border-border rounded-2xl shadow-soft overflow-hidden flex flex-col md:max-h-[calc(100vh-120px)]"
            >
              <!-- 卡片头 -->
              <div class="px-4 py-3 border-b border-border flex items-center justify-between gap-3 shrink-0">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-10 h-10 shrink-0 rounded-2xl bg-primary/10 border border-border flex items-center justify-center font-bold text-text-title">
                    {{ (currentItem.submitter.name || '?').charAt(0).toUpperCase() }}
                  </div>
                  <div class="min-w-0">
                    <div class="font-bold text-text-title truncate">{{ currentItem.submitter.name || '未领取' }}</div>
                    <div class="text-xs text-text-placeholder">
                      名额 #{{ currentItem.participantIndex }}
                      <span v-if="currentItem.timestamp"> · {{ formatDate(currentItem.timestamp) }}</span>
                    </div>
                  </div>
                </div>
                <span class="shrink-0 text-xs px-2 py-1 rounded-full border border-border" :class="statusBadgeClass(currentItem.status)">
                  {{ statusText(currentItem.status) }}
                </span>
              </div>

              <!-- 卡片滚动区：任务进度 + 任务材料 -->
              <div class="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-5">
                <!-- 任务进度（默认仅最新一条，可展开历史） -->
                <section>
                  <div class="flex items-center justify-between mb-2">
                    <h4 class="font-bold text-xs uppercase text-text-title">任务进度</h4>
                    <button
                      v-if="progressOf(currentItem).length > 1"
                      type="button"
                      class="text-xs text-primary font-medium"
                      @click="progressExpanded = !progressExpanded"
                    >
                      {{ progressExpanded ? '收起历史' : `展开全部 (${progressOf(currentItem).length})` }}
                    </button>
                  </div>
                  <div v-if="progressOf(currentItem).length === 0" class="text-sm text-text-placeholder">
                    {{ currentItem.status === 'unclaimed' ? '该名额尚未领取' : '暂无进度记录' }}
                  </div>
                  <div v-else class="space-y-3">
                    <div
                      v-for="(ev, idx) in displayedProgress(currentItem)"
                      :key="idx"
                      class="relative pl-6"
                    >
                      <div class="absolute left-1.5 top-2 w-2 h-2 rounded-full bg-primary"></div>
                      <div
                        v-if="idx < displayedProgress(currentItem).length - 1"
                        class="absolute left-2 top-4 w-0.5 h-full bg-border"
                      ></div>
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="font-bold text-xs text-text-title">{{ ev.title }}</span>
                        <span v-if="ev.timestamp" class="text-[11px] text-text-placeholder">{{ formatDate(ev.timestamp) }}</span>
                      </div>
                      <p v-if="ev.description" class="text-sm text-text-body mt-0.5 whitespace-pre-wrap">{{ ev.description }}</p>
                    </div>
                  </div>
                </section>

                <!-- 任务材料 -->
                <section class="border-t border-border pt-4">
                  <h4 class="font-bold text-xs uppercase text-text-title mb-2">任务材料</h4>

                  <div v-if="!hasMaterials(currentItem)" class="text-sm text-text-placeholder">
                    {{ currentItem.status === 'unclaimed' || currentItem.status === 'claimed' || currentItem.status === 'unsubmit'
                      ? '暂无提交材料'
                      : '未提交任何材料' }}
                  </div>

                  <template v-else>
                    <!-- 图片缩略图 -->
                    <div v-if="imageFiles(currentItem).length" class="grid grid-cols-3 sm:grid-cols-4 gap-2 mb-3">
                      <button
                        v-for="(file, i) in imageFiles(currentItem)"
                        :key="`img-${i}`"
                        type="button"
                        class="aspect-square rounded-xl border border-border overflow-hidden bg-input-bg"
                        @click="previewFile(file)"
                      >
                        <img :src="file.url" :alt="file.name" class="w-full h-full object-cover hover:scale-105 transition-transform" />
                      </button>
                    </div>

                    <!-- 非图片附件 -->
                    <div v-if="otherFiles(currentItem).length" class="space-y-2 mb-3">
                      <a
                        v-for="(file, i) in otherFiles(currentItem)"
                        :key="`file-${i}`"
                        :href="file.url"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="flex items-center gap-2 px-3 py-2 rounded-xl bg-input-bg border border-border hover:bg-primary/5"
                      >
                        <span class="text-lg">📎</span>
                        <span class="text-sm text-text-body truncate flex-1">{{ file.name || '附件' }}</span>
                      </a>
                    </div>

                    <!-- 位置信息 -->
                    <div v-if="currentItem.gpsLocation" class="p-3 rounded-xl bg-input-bg border border-border mb-3">
                      <div class="flex items-center gap-2 mb-1">
                        <span>📍</span>
                        <span class="font-bold text-xs text-text-title">位置信息</span>
                      </div>
                      <div class="text-xs text-text-body space-y-0.5">
                        <div>纬度：{{ currentItem.gpsLocation.latitude.toFixed(6) }}</div>
                        <div>经度：{{ currentItem.gpsLocation.longitude.toFixed(6) }}</div>
                        <div v-if="currentItem.gpsLocation.accuracy">精度：±{{ Math.round(currentItem.gpsLocation.accuracy) }} 米</div>
                        <a
                          v-if="currentItem.gpsLocation.latitude && currentItem.gpsLocation.longitude"
                          :href="`https://uri.amap.com/marker?position=${currentItem.gpsLocation.longitude},${currentItem.gpsLocation.latitude}&name=任务位置`"
                          target="_blank"
                          rel="noopener"
                          class="inline-block mt-1 text-primary underline"
                        >在地图中查看</a>
                      </div>
                    </div>

                    <!-- 文字说明 -->
                    <div v-if="currentItem.description" class="p-3 rounded-xl bg-input-bg border border-border">
                      <div class="font-bold text-xs text-text-title mb-1">文字说明</div>
                      <p class="text-sm text-text-body whitespace-pre-wrap">{{ currentItem.description }}</p>
                    </div>
                  </template>
                </section>

                <!-- 审核操作（仅任务发起人可见） -->
                <section
                  v-if="isReviewer && canReviewItem(currentItem)"
                  class="border-t border-border pt-4 space-y-3"
                >
                  <h4 class="font-bold text-xs uppercase text-text-title">审核结果</h4>
                  <textarea
                    v-model="reviewComments"
                    rows="3"
                    placeholder="请填写审核意见（通过或驳回都需要填写）"
                    class="w-full px-3 py-2 rounded-xl border border-border bg-input-bg text-sm text-text-body resize-none focus:outline-none focus:ring-2 focus:ring-primary/20"
                    :disabled="isSubmitting"
                  ></textarea>
                  <div class="flex gap-3">
                    <PixelButton
                      variant="danger"
                      :block="true"
                      :disabled="isSubmitting"
                      @click="openRejectModal"
                    >
                      驳回
                    </PixelButton>
                    <PixelButton
                      variant="primary"
                      :block="true"
                      :disabled="isSubmitting || !reviewComments.trim()"
                      @click="approveCurrent"
                    >
                      {{ isSubmitting ? '提交中...' : '审核通过' }}
                    </PixelButton>
                  </div>
                </section>

                <!-- 审核通过后的奖励发放 -->
                <section
                  v-if="isReviewer && currentItem.status === 'completed'"
                  class="border-t border-border pt-4 space-y-3"
                >
                  <div class="p-3 rounded-xl bg-success/10 border border-success/30 text-sm text-text-body">
                    <div class="font-medium text-success">审核已通过</div>
                    <p class="mt-1" data-testid="settle-reward-display">
                      奖励：{{ settleRewardLabel }} {{ taskRewardSymbol }}
                    </p>
                    <template v-if="isDbPointsMode">
                      <p v-if="currentItem.transferredAt" class="mt-1 text-xs text-success" data-testid="db-points-settled">
                        已到账（{{ formatBeijingTime(currentItem.transferredAt) }}）
                      </p>
                      <p v-else class="mt-1 text-xs text-warning" data-testid="db-points-pending">待发放</p>
                    </template>
                    <template v-else>
                      <p v-if="currentItem.transferredAt" class="mt-1 text-xs text-success">
                        已转账（{{ formatBeijingTime(currentItem.transferredAt) }}）
                      </p>
                      <p v-else class="mt-1 text-xs text-warning">待转账</p>
                    </template>
                  </div>

                  <!-- 链下确认发放 -->
                  <div
                    v-if="isDbPointsMode && !currentItem.transferredAt"
                    class="p-3 rounded-xl bg-warning-soft border border-warning/30 space-y-3"
                    data-testid="db-settle-panel"
                  >
                    <div v-if="isRangeReward">
                      <label class="block text-xs font-medium text-text-body mb-1.5">
                        最终积分（{{ taskRewardMin }}~{{ taskRewardMax }}）<span class="text-destructive">*</span>
                      </label>
                      <input
                        v-model="settleAmountInput"
                        type="number"
                        step="1"
                        :min="taskRewardMin ?? 1"
                        :max="taskRewardMax ?? undefined"
                        placeholder="请输入最终积分"
                        data-testid="settle-amount-input"
                        class="w-full h-10 px-3 rounded-xl bg-card border border-border text-sm text-text-title tabular-nums placeholder:text-text-placeholder focus:outline-none focus:ring-2 focus:ring-primary/20"
                      />
                      <p v-if="settleAmountInput !== '' && !settleAmountValid" class="mt-1.5 text-xs text-destructive">
                        请输入 {{ taskRewardMin }}~{{ taskRewardMax }} 之间的整数
                      </p>
                    </div>
                    <p v-else class="text-sm text-text-body">
                      确认发放固定积分：{{ Math.round(Number(currentItem.reward || task.reward || 0)) }} {{ taskRewardSymbol }}
                    </p>
                    <PixelButton
                      variant="primary"
                      :block="true"
                      :disabled="isMarkingTransfer || !canConfirmDbPayout"
                      data-testid="confirm-db-payout"
                      @click="handleConfirmDbPayout"
                    >
                      {{ isMarkingTransfer ? '发放中...' : '确认发放' }}
                    </PixelButton>
                  </div>

                  <!-- 链上转账 -->
                  <template v-if="!isDbPointsMode && !currentItem.transferredAt">
                    <div v-if="isRangeReward">
                      <label class="block text-xs font-medium text-text-body mb-1.5">
                        转账积分（{{ taskRewardMin }}~{{ taskRewardMax }}）<span class="text-destructive">*</span>
                      </label>
                      <input
                        v-model="settleAmountInput"
                        type="number"
                        step="1"
                        :min="taskRewardMin ?? 1"
                        :max="taskRewardMax ?? undefined"
                        placeholder="请输入最终积分"
                        data-testid="settle-amount-input-chain"
                        class="mb-2 w-full h-10 px-3 rounded-xl bg-card border border-border text-sm text-text-title tabular-nums placeholder:text-text-placeholder focus:outline-none focus:ring-2 focus:ring-primary/20"
                      />
                      <p v-if="settleAmountInput !== '' && !settleAmountValid" class="mb-2 text-xs text-destructive">
                        请输入 {{ taskRewardMin }}~{{ taskRewardMax }} 之间的整数
                      </p>
                    </div>
                    <div class="space-y-2">
                      <PixelButton
                        variant="primary"
                        :block="true"
                        :disabled="isTransferring || (isRangeReward && !settleAmountValid)"
                        @click="handleTransferToSemi"
                      >
                        {{ isTransferring ? '处理中...' : '跳转到 Semi 转账' }}
                      </PixelButton>
                      <PixelButton
                        variant="secondary"
                        :block="true"
                        :disabled="isMarkingTransfer || (isRangeReward && !settleAmountValid)"
                        @click="handleMarkTransferCompleted"
                      >
                        {{ isMarkingTransfer ? '标记中...' : '标记为已转账' }}
                      </PixelButton>
                    </div>
                  </template>
                  <PixelButton
                    v-else-if="!isDbPointsMode && currentItem.transferredAt"
                    variant="success"
                    :block="true"
                    :disabled="isMarkingTransfer"
                    @click="handleUnmarkTransfer"
                  >
                    {{ isMarkingTransfer ? '处理中...' : '已完成转账（点击取消标记）' }}
                  </PixelButton>
                </section>
              </div>
            </div>
          </Transition>
        </main>
      </div>
    </div>

    <!-- 驳回选项弹窗 -->
    <div
      v-if="showRejectModal"
      class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      @click.self="showRejectModal = false"
    >
      <div class="bg-card border border-border rounded-2xl shadow-soft-lg max-w-lg w-full" @click.stop>
        <div class="p-6">
          <h3 class="font-bold text-sm uppercase text-text-title mb-4">选择驳回选项</h3>
          <div class="space-y-3 mb-4">
            <label
              v-for="opt in rejectOptions"
              :key="opt.value"
              class="block p-3 border rounded-xl cursor-pointer transition-colors"
              :class="rejectOption === opt.value ? 'border-primary bg-primary/10' : 'border-border bg-input-bg'"
            >
              <div class="flex items-start gap-3">
                <input v-model="rejectOption" type="radio" :value="opt.value" class="mt-1 accent-primary" />
                <div>
                  <div class="text-sm font-medium text-text-title">{{ opt.label }}</div>
                  <div class="text-xs text-text-placeholder">{{ opt.desc }}</div>
                </div>
              </div>
            </label>
          </div>
          <p v-if="reviewComments.trim() === ''" class="text-xs text-destructive mb-2">请先在上方填写审核意见</p>
          <div class="flex gap-3">
            <PixelButton variant="secondary" :block="true" @click="showRejectModal = false">取消</PixelButton>
            <PixelButton
              variant="danger"
              :block="true"
              :disabled="!rejectOption || !reviewComments.trim() || isSubmitting"
              @click="confirmReject"
            >
              {{ isSubmitting ? '提交中...' : '确认驳回' }}
            </PixelButton>
          </div>
        </div>
      </div>
    </div>

    <!-- 图片大图预览 -->
    <Teleport to="body">
      <div
        v-if="previewImageUrl"
        class="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
        @click.self="previewImageUrl = null"
      >
        <div class="relative max-w-[90vw] max-h-[90vh] bg-card rounded-2xl shadow-soft overflow-hidden">
          <img :src="previewImageUrl" alt="预览" class="max-w-full max-h-[85vh] w-auto h-auto object-contain" />
          <button
            type="button"
            class="absolute top-2 right-2 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70"
            aria-label="关闭"
            @click="previewImageUrl = null"
          >
            ✕
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PixelButton from '~/components/pixel/PixelButton.vue'
import { useToast } from '~/composables/useToast'
import { useUserStore } from '~/stores/user'
import {
  getTaskById,
  approveTask,
  rejectTask,
  getApiBaseUrl,
  buildSemiTransferUrl,
  getWalletAddressByUserId,
  markTransferCompleted,
  unmarkTransferCompleted,
} from '~/utils/api'
import { getTaskRewardSymbol } from '~/utils/display'
import { formatBeijingTime, parseBeijingTime } from '~/utils/time'

type ItemStatus = 'unclaimed' | 'claimed' | 'unsubmit' | 'submitted' | 'under_review' | 'completed' | 'rejected'

interface ReviewFile {
  name: string
  size: number
  url: string
  type?: string
}

interface GpsLocation {
  latitude: number
  longitude: number
  accuracy?: number
  timestamp?: number
}

interface ProgressEvent {
  title: string
  description: string
  timestamp: string
}

interface ReviewItem {
  key: string
  taskId: string
  participantIndex: number
  submitter: { id: string; name: string }
  status: ItemStatus
  claimedAt?: string
  submittedAt?: string
  timestamp: string
  description: string
  files: ReviewFile[]
  gpsLocation: GpsLocation | null
  reward?: number
  transferredAt?: string
  receiverRemark?: string
  rejectReason?: string
  timelineRaw: any[]
}

const route = useRoute()
const router = useRouter()
const toast = useToast()
const userStore = useUserStore()

const taskId = (route.query.id || route.params.id) as string
const loading = ref(true)
const isSubmitting = ref(false)
const isTransferring = ref(false)
const isMarkingTransfer = ref(false)
const reviewComments = ref('')
const showRejectModal = ref(false)
const rejectOption = ref<'resubmit' | 'reclaim' | 'end' | ''>('')
const previewImageUrl = ref<string | null>(null)
const progressExpanded = ref(false)
const notice = ref('')
const noticeError = ref(false)
let noticeTimer: ReturnType<typeof setTimeout> | null = null

function showNotice(text: string, isError = false) {
  notice.value = text
  noticeError.value = isError
  if (noticeTimer) clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => { notice.value = '' }, 4000)
}

const rejectOptions = [
  { value: 'resubmit', label: '重新提交证明', desc: '由同一位参与者重新提交材料' },
  { value: 'reclaim', label: '重新发布任务', desc: '名额放回「可领取」，任何人可重新领取' },
  { value: 'end', label: '结束任务', desc: '关闭该提交，不再继续' },
] as const

const task = reactive({
  id: taskId,
  title: '',
  description: '',
  submissionInstructions: '',
  reward: 0,
  deadline: '',
  submitDeadline: '',
  creatorId: '',
  taskInfoId: '',
  pointsMode: '' as string,
  currency: '' as string,
  participantLimit: null as number | null,
  rewardMode: 'fixed' as 'fixed' | 'range',
  rewardMin: null as number | null,
  rewardMax: null as number | null,
})

const taskRewardSymbol = ref('积分')
const items = ref<ReviewItem[]>([])
const selectedKey = ref('')

const collapsed = reactive<Record<string, boolean>>({
  pending: false,
  approved: false,
  claimable: false,
  unfinished: false,
})

const isReviewer = computed(() => !!userStore.user?.id && userStore.user.id === task.creatorId)
const isDbPointsMode = computed(() => {
  const mode = task.pointsMode
  if (mode === 'db') return true
  if (mode === 'chain') return false
  return String(task.currency || '').toUpperCase() === 'PTS'
})

const currentItem = computed(() => items.value.find((i) => i.key === selectedKey.value) || null)

// ===== 积分区间发放 =====
const isRangeReward = computed(() => task.rewardMode === 'range')
const taskRewardMin = computed(() => (task.rewardMin != null ? Number(task.rewardMin) : null))
const taskRewardMax = computed(() => (task.rewardMax != null ? Number(task.rewardMax) : null))
const settleAmountInput = ref('')
const settleAmountValid = computed(() => {
  if (!isRangeReward.value) return true
  const n = parseInt(String(settleAmountInput.value), 10)
  const min = taskRewardMin.value
  const max = taskRewardMax.value
  return Number.isInteger(n) && min != null && max != null && n >= min && n <= max
})
const canConfirmDbPayout = computed(() => (isRangeReward.value ? settleAmountValid.value : true))
const settleRewardLabel = computed(() => {
  const item: any = currentItem.value
  if (item?.transferredAt && item.reward != null) {
    return String(Math.round(Number(item.reward)))
  }
  if (isRangeReward.value && taskRewardMin.value != null && taskRewardMax.value != null) {
    return `${taskRewardMin.value}~${taskRewardMax.value}`
  }
  return String(Math.round(Number(item?.reward ?? task.reward ?? 0)))
})
const resolveSettleAmountOption = (): { amount?: number } | undefined => {
  if (!isRangeReward.value) return undefined
  const n = parseInt(String(settleAmountInput.value), 10)
  if (!Number.isInteger(n)) return undefined
  return { amount: n }
}

const pendingStatuses: ItemStatus[] = ['submitted', 'under_review']
const unfinishedStatuses: ItemStatus[] = ['claimed', 'unsubmit', 'rejected']

const groups = computed(() => [
  { id: 'pending', label: '待审核', items: items.value.filter((i) => pendingStatuses.includes(i.status)) },
  { id: 'approved', label: '已通过', items: items.value.filter((i) => i.status === 'completed') },
  { id: 'claimable', label: '可领取', items: items.value.filter((i) => i.status === 'unclaimed') },
  { id: 'unfinished', label: '未提交', items: items.value.filter((i) => unfinishedStatuses.includes(i.status)) },
])

function statusText(status: ItemStatus | string) {
  const map: Record<string, string> = {
    unclaimed: '可领取',
    claimed: '已领取待提交',
    unsubmit: '待重新提交',
    submitted: '待审核',
    under_review: '审核中',
    completed: '已通过',
    rejected: '已驳回',
  }
  return map[String(status)] || String(status)
}

function statusBadgeClass(status: ItemStatus | string) {
  if (status === 'completed') return 'bg-success/20 text-text-title border-success'
  if (status === 'submitted' || status === 'under_review') return 'bg-primary/10 text-text-title border-primary'
  if (status === 'rejected') return 'bg-destructive/10 text-destructive border-destructive'
  return 'bg-input-bg text-text-placeholder'
}

function toggleGroup(id: string) {
  collapsed[id] = !collapsed[id]
}

function selectItem(key: string) {
  selectedKey.value = key
}

function itemReward(item: ReviewItem | null | undefined) {
  return item?.reward ?? task.reward
}

function canReviewItem(item: ReviewItem | null) {
  return !!item && pendingStatuses.includes(item.status)
}

// ===== 进度时间线 =====
function mapTimeline(timeline: any[]): ProgressEvent[] {
  if (!Array.isArray(timeline) || timeline.length === 0) return []
  const sorted = [...timeline].sort((a: any, b: any) => {
    const ta = new Date(a.timestamp || a.created_at || 0).getTime()
    const tb = new Date(b.timestamp || b.created_at || 0).getTime()
    return ta - tb
  })
  const deduped = sorted.filter((item: any, i: number) => {
    const prev = sorted[i - 1]
    if (!prev) return true
    return !(prev.status === item.status && String(prev.action || '').trim() === String(item.action || '').trim())
  })
  return deduped.map((ev: any) => {
    const actor = ev.actorName || ev.actor_name || ''
    const action = ev.action || ''
    const reason = ev.reason || ev.reject_reason || ''
    const timestamp = ev.timestamp || ev.created_at || ''
    let title = action
    let description = ''
    switch (ev.status) {
      case 'unclaimed':
        title = action || '任务创建'
        description = action === '创建任务'
          ? `任务已创建，等待领取${actor ? `（创建者：${actor}）` : ''}`
          : action === '重新发布'
            ? `任务已重新发布，等待领取${actor ? `（操作者：${actor}）` : ''}${reason ? `，原因：${reason}` : ''}`
            : '任务未领取'
        break
      case 'claimed':
        title = action || '领取任务'
        description = `任务已被${actor || '参与者'}领取`
        break
      case 'unsubmit':
        title = action || '任务待提交'
        description = action === '审核驳回'
          ? `审核未通过，需要重新提交${actor ? `（审核者：${actor}）` : ''}${reason ? `，驳回原因：${reason}` : ''}`
          : action === '撤回提交'
            ? `${actor || '参与者'}撤回了提交，可继续编辑后重新提交`
            : `任务已被${actor || '参与者'}领取，等待提交`
        break
      case 'submitted':
      case 'under_review':
        title = action || '凭证提交'
        description = `任务完成凭证已提交，等待审核${actor ? `（提交者：${actor}）` : ''}`
        break
      case 'completed':
        title = action || '审核通过'
        description = `任务审核通过，奖励已发放${actor ? `（审核者：${actor}）` : ''}${reason ? `，审核意见：${reason}` : ''}`
        break
      case 'resubmit':
        title = action || '审核驳回'
        description = `审核未通过，需要重新提交${actor ? `（审核者：${actor}）` : ''}${reason ? `，驳回原因：${reason}` : ''}`
        break
      case 'reclaim':
        title = action || '审核驳回'
        description = `审核未通过，名额已重新放出${actor ? `（审核者：${actor}）` : ''}${reason ? `，驳回原因：${reason}` : ''}`
        break
      case 'rejected':
        title = action || '审核驳回'
        description = `任务审核未通过，已驳回${actor ? `（审核者：${actor}）` : ''}${reason ? `，驳回原因：${reason}` : ''}`
        break
      default:
        title = action || '状态更新'
        description = reason || '状态已更新'
    }
    return { title, description, timestamp }
  })
}

function progressOf(item: ReviewItem): ProgressEvent[] {
  const fromTimeline = mapTimeline(item.timelineRaw)
  if (fromTimeline.length > 0) return fromTimeline
  const events: ProgressEvent[] = []
  if (item.status === 'unclaimed') {
    events.push({ title: '等待领取', description: '该名额尚未领取', timestamp: '' })
    return events
  }
  if (item.claimedAt) {
    events.push({ title: '领取任务', description: `${item.submitter.name || '参与者'} 领取了任务`, timestamp: item.claimedAt })
  }
  if (item.submittedAt) {
    events.push({ title: '提交凭证', description: '已提交完成凭证，等待审核', timestamp: item.submittedAt })
  }
  if (item.status === 'completed') {
    events.push({ title: '审核通过', description: '任务审核通过，奖励已发放', timestamp: item.timestamp })
  }
  if (item.status === 'rejected') {
    events.push({ title: '审核驳回', description: item.rejectReason || '任务审核未通过', timestamp: item.timestamp })
  }
  return events
}

function displayedProgress(item: ReviewItem): ProgressEvent[] {
  const list = progressOf(item)
  if (progressExpanded.value) return list
  return list.slice(-1)
}

// ===== 材料 =====
function hasMaterials(item: ReviewItem | null) {
  if (!item) return false
  return item.files.length > 0 || !!item.gpsLocation || !!item.description
}

function isImageFile(file: ReviewFile) {
  if (file.type?.startsWith('image/')) return true
  return /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(file.name || '')
}

function imageFiles(item: ReviewItem | null) {
  return item?.files.filter(isImageFile) || []
}

function otherFiles(item: ReviewItem | null) {
  return item?.files.filter((f) => !isImageFile(f)) || []
}

function previewFile(file: ReviewFile) {
  if (!file.url) {
    toast.add({ title: '无法预览', description: '文件地址不存在', color: 'red' })
    return
  }
  if (isImageFile(file)) {
    previewImageUrl.value = file.url
    return
  }
  window.open(file.url, '_blank')
}

// ===== 数据加载 =====
function parseProofContent(proofContent: string): { description: string; files: ReviewFile[]; gpsLocation: GpsLocation | null } {
  let description = ''
  let files: ReviewFile[] = []
  let gpsLocation: GpsLocation | null = null
  try {
    if (proofContent.trim().startsWith('{')) {
      const parsed = JSON.parse(proofContent)
      if (Array.isArray(parsed.files)) {
        files = parsed.files.map((file: any) => ({
          name: file.name || '未命名文件',
          size: file.size || 0,
          url: file.url || '',
          type: file.type || '',
        }))
      }
      if (parsed.gps) {
        gpsLocation = {
          latitude: parsed.gps.latitude || parsed.gps.lat || 0,
          longitude: parsed.gps.longitude || parsed.gps.lng || 0,
          accuracy: parsed.gps.accuracy,
          timestamp: parsed.gps.timestamp,
        }
      } else if (parsed.latitude && parsed.longitude) {
        gpsLocation = {
          latitude: parsed.latitude,
          longitude: parsed.longitude,
          accuracy: parsed.accuracy,
          timestamp: parsed.timestamp,
        }
      }
      description = parsed.description || ''
    } else if (proofContent.startsWith('位置:')) {
      const match = proofContent.match(/位置:\s*([\d.]+),\s*([\d.]+)/)
      if (match) {
        gpsLocation = { latitude: parseFloat(match[1]), longitude: parseFloat(match[2]) }
      } else {
        description = proofContent
      }
    } else {
      description = proofContent
    }
  } catch (_) {
    description = proofContent
  }
  return { description, files, gpsLocation }
}

function buildItemsFromParticipants(participants: any[]): ReviewItem[] {
  return participants.map((p: any, index: number) => {
    const parsed = parseProofContent(String(p.proof || ''))
    const status = (p.status || (p.claimedAt ? (p.submittedAt ? 'submitted' : 'claimed') : 'unclaimed')) as ItemStatus
    return {
      key: String(p.id || `participant-${index}`),
      taskId: String(p.id || task.id),
      participantIndex: Number(p.participantIndex || index + 1),
      submitter: { id: p.claimerId || '', name: p.name || '未领取' },
      status,
      claimedAt: p.claimedAt || undefined,
      submittedAt: p.submittedAt || undefined,
      timestamp: p.submittedAt || p.claimedAt || '',
      description: parsed.description,
      files: parsed.files,
      gpsLocation: parsed.gpsLocation,
      reward: p.reward ?? task.reward,
      transferredAt: p.transferredAt || undefined,
      receiverRemark: (p.receiver_remark || p.receiverRemark || '').trim().slice(0, 32),
      rejectReason: p.rejectReason || undefined,
      timelineRaw: Array.isArray(p.timeline) ? p.timeline : [],
    }
  })
}

function pickDefaultKey(list: ReviewItem[]) {
  const userId = userStore.user?.id
  if (isReviewer.value) {
    const pending = list.find((i) => pendingStatuses.includes(i.status))
    if (pending) return pending.key
  }
  if (userId) {
    const own = list.find((i) => i.submitter.id && i.submitter.id === userId)
    if (own) return own.key
  }
  const claimable = list.find((i) => i.status === 'unclaimed')
  if (claimable) return claimable.key
  const pending = list.find((i) => pendingStatuses.includes(i.status))
  if (pending) return pending.key
  return list[0]?.key || ''
}

async function loadTask(options: { preserveSelection?: boolean; silent?: boolean } = {}) {
  if (!options.silent) loading.value = true
  try {
    const taskData = await getTaskById(taskId, getApiBaseUrl(), false)
    if (!taskData) {
      toast.add({ title: '任务不存在', description: '无法找到该任务', color: 'red' })
      router.push('/tasks')
      return
    }

    task.title = taskData.title
    task.description = taskData.description || ''
    task.submissionInstructions = taskData.submissionInstructions || ''
    task.reward = taskData.reward
    task.deadline = taskData.deadline || ''
    task.submitDeadline = taskData.submitDeadline || taskData.deadline || ''
    task.creatorId = taskData.creatorId || ''
    task.taskInfoId = String((taskData as any).taskInfoId || (taskData as any).taskInfo?.id || '')
    task.pointsMode = (taskData as any).pointsMode || (taskData as any).taskInfo?.pointsMode || ''
    task.currency = (taskData as any).currency || ''
    task.participantLimit = taskData.participantLimit || null
    const rawRewardMode =
      (taskData as any).rewardMode ||
      (taskData as any).taskInfo?.rewardMode ||
      (Number((taskData as any).rewardMin) > 0 && Number((taskData as any).rewardMax) > 0 ? 'range' : 'fixed')
    task.rewardMode = rawRewardMode === 'range' ? 'range' : 'fixed'
    const rawMin = (taskData as any).rewardMin ?? (taskData as any).taskInfo?.rewardMin ?? null
    const rawMax = (taskData as any).rewardMax ?? (taskData as any).taskInfo?.rewardMax ?? null
    task.rewardMin = rawMin != null ? Number(rawMin) : null
    task.rewardMax = rawMax != null ? Number(rawMax) : null

    taskRewardSymbol.value = await getTaskRewardSymbol(taskData)

    const participants = Array.isArray(taskData.participantsList) ? taskData.participantsList : []
    if (participants.length > 0) {
      items.value = buildItemsFromParticipants(participants)
    } else if (taskData.claimerName || taskData.claimerId) {
      // 单人任务：向后兼容
      const parsed = parseProofContent(String(taskData.proof || ''))
      items.value = [{
        key: String(taskData.id),
        taskId: String(taskData.id),
        participantIndex: 1,
        submitter: { id: taskData.claimerId || '', name: taskData.claimerName || '参与者' },
        status: (taskData.status || 'submitted') as ItemStatus,
        claimedAt: (taskData as any).claimedAt || undefined,
        submittedAt: taskData.submittedAt || undefined,
        timestamp: taskData.submittedAt || (taskData as any).claimedAt || '',
        description: parsed.description,
        files: parsed.files,
        gpsLocation: parsed.gpsLocation,
        reward: taskData.reward,
        transferredAt: taskData.transferredAt || undefined,
        receiverRemark: ((taskData as any).receiverRemark || (taskData as any).receiver_remark || '').trim().slice(0, 32),
        rejectReason: (taskData as any).rejectReason || (taskData as any).reject_reason || undefined,
        timelineRaw: Array.isArray((taskData as any).timeline) ? (taskData as any).timeline : [],
      }]
    } else {
      // 单人任务无人领取：占位展示，仍可查看任务信息
      items.value = [{
        key: `placeholder-${taskData.id}`,
        taskId: String(taskData.id),
        participantIndex: 1,
        submitter: { id: '', name: '待领取' },
        status: 'unclaimed',
        timestamp: '',
        description: '',
        files: [],
        gpsLocation: null,
        reward: taskData.reward,
        timelineRaw: [],
      }]
    }

    const selectionStillExists = items.value.some((i) => i.key === selectedKey.value)
    if (!options.preserveSelection || !selectionStillExists) {
      selectedKey.value = pickDefaultKey(items.value)
    }
  } catch (error) {
    console.error('加载任务失败:', error)
    toast.add({ title: '加载失败', description: '无法加载任务详情，请稍后重试', color: 'red' })
  } finally {
    loading.value = false
  }
}

watch(selectedKey, () => {
  progressExpanded.value = false
  reviewComments.value = ''
  settleAmountInput.value = ''
})

// ===== 审核 =====
function nextPendingKey(excludeKey: string) {
  return items.value.find((i) => i.key !== excludeKey && pendingStatuses.includes(i.status))?.key || ''
}

async function approveCurrent() {
  if (!currentItem.value || isSubmitting.value) return
  if (!reviewComments.value.trim()) return
  const item = currentItem.value
  isSubmitting.value = true
  try {
    const result = await approveTask(item.taskId, getApiBaseUrl(), reviewComments.value)
    if (!result.success) {
      toast.add({ title: '审核失败', description: result.message, color: 'red' })
      return
    }
    toast.add({ title: '审核成功', description: result.message, color: 'green' })
    item.status = 'completed'
    if (result.data?.reward) item.reward = result.data.reward
    const next = nextPendingKey(item.key)
    if (next) selectedKey.value = next
    await loadTask({ preserveSelection: true, silent: true })
  } catch (error) {
    console.error('审核提交失败:', error)
    toast.add({ title: '审核失败', description: '网络错误，请稍后重试', color: 'red' })
  } finally {
    isSubmitting.value = false
  }
}

function openRejectModal() {
  if (!reviewComments.value.trim()) {
    toast.add({ title: '请填写审核意见', color: 'orange' })
    return
  }
  rejectOption.value = ''
  showRejectModal.value = true
}

async function confirmReject() {
  if (!currentItem.value || !rejectOption.value || !reviewComments.value.trim() || isSubmitting.value) return
  const item = currentItem.value
  const selectedOption = rejectOption.value
  isSubmitting.value = true
  try {
    const finalOption = (selectedOption === 'end' ? 'rejected' : selectedOption) as 'resubmit' | 'reclaim' | 'rejected'
    const result = await rejectTask(item.taskId, reviewComments.value, getApiBaseUrl(), finalOption)
    if (!result.success) {
      toast.add({ title: '审核失败', description: result.message, color: 'red' })
      showNotice(result.message || '驳回失败', true)
      return
    }
    toast.add({ title: '已驳回', description: result.message, color: 'green' })
    showNotice('已驳回该提交')
    item.status = selectedOption === 'resubmit' ? 'unsubmit' : selectedOption === 'reclaim' ? 'unclaimed' : 'rejected'
    showRejectModal.value = false
    rejectOption.value = ''
    const next = nextPendingKey(item.key)
    if (next) selectedKey.value = next
    await loadTask({ preserveSelection: true, silent: true })
  } catch (error) {
    console.error('审核驳回失败:', error)
    toast.add({ title: '审核失败', description: '网络错误，请稍后重试', color: 'red' })
    showNotice('网络错误，请稍后重试', true)
  } finally {
    isSubmitting.value = false
  }
}

// ===== 转账 =====
async function handleTransferToSemi() {
  const item = currentItem.value
  if (!item) return
  if (isRangeReward.value && !settleAmountValid.value) {
    toast.add({
      title: '请填写转账积分',
      description: `须在 ${taskRewardMin.value}~${taskRewardMax.value} 之间的整数`,
      color: 'orange',
    })
    return
  }
  const reward = isRangeReward.value
    ? parseInt(String(settleAmountInput.value), 10)
    : Number(item.reward || task.reward)
  const newWindow = window.open('about:blank', '_blank')
  if (!newWindow) {
    toast.add({ title: '无法打开转账页面', description: '浏览器阻止了弹窗，请允许弹窗后重试', color: 'orange' })
    return
  }
  isTransferring.value = true
  try {
    newWindow.document.title = '正在跳转…'
    const config = useRuntimeConfig()
    const baseUrl = getApiBaseUrl()
    const [creatorAddress, claimerAddress] = await Promise.all([
      getWalletAddressByUserId(task.creatorId, baseUrl),
      getWalletAddressByUserId(item.submitter.id, baseUrl),
    ])
    if (!creatorAddress || !claimerAddress) {
      toast.add({
        title: '无法转账',
        description: !creatorAddress ? '创建者未绑定钱包' : '参与者未绑定钱包',
        color: 'orange',
      })
      try { newWindow.close() } catch (_) {}
      return
    }
    const now = new Date()
    const mm = String(now.getMonth() + 1).padStart(2, '0')
    const dd = String(now.getDate()).padStart(2, '0')
    const hh = String(now.getHours()).padStart(2, '0')
    const mi = String(now.getMinutes()).padStart(2, '0')
    const memo = `任务：《${task.title || ''}》${mm}${dd}-${hh}:${mi}`.slice(0, 32)
    const transferUrl = buildSemiTransferUrl(claimerAddress, String(reward), {
      semiAppUrl: config.public.semiAppUrl as string,
      pool_uuid: task.taskInfoId || undefined,
      task_uuid: item.taskId,
      task_id: item.taskId,
      memo,
      receiver_remark: item.receiverRemark || undefined,
    })
    newWindow.location.href = transferUrl
    toast.add({ title: '已打开转账页面', description: '请在 Semi 完成转账后返回标记为已转账', color: 'green' })
  } catch (error) {
    console.error('获取钱包地址失败：', error)
    toast.add({ title: '无法转账', description: '获取钱包地址失败，请稍后重试', color: 'orange' })
    try { newWindow.close() } catch (_) {}
  } finally {
    isTransferring.value = false
  }
}

async function handleMarkTransferCompleted() {
  const item = currentItem.value
  if (!item) return
  if (isRangeReward.value && !settleAmountValid.value) {
    toast.add({
      title: '请填写转账积分',
      description: `须在 ${taskRewardMin.value}~${taskRewardMax.value} 之间的整数`,
      color: 'orange',
    })
    return
  }
  isMarkingTransfer.value = true
  try {
    const result = await markTransferCompleted(item.taskId, getApiBaseUrl(), resolveSettleAmountOption())
    if (!result.success) {
      toast.add({ title: '标记失败', description: result.message, color: 'red' })
      return
    }
    item.transferredAt = result.data?.transferredAt || new Date().toISOString()
    if (result.data?.reward != null) item.reward = result.data.reward
    toast.add({ title: '标记成功', description: result.message, color: 'green' })
  } catch (error) {
    console.error('标记转账完成失败：', error)
    toast.add({ title: '标记失败', description: '网络错误，请稍后重试', color: 'red' })
  } finally {
    isMarkingTransfer.value = false
  }
}

async function handleConfirmDbPayout() {
  const item = currentItem.value
  if (!item) return
  if (!canConfirmDbPayout.value) {
    toast.add({
      title: '请填写最终积分',
      description: `须在 ${taskRewardMin.value}~${taskRewardMax.value} 之间的整数`,
      color: 'orange',
    })
    return
  }
  isMarkingTransfer.value = true
  try {
    const result = await markTransferCompleted(item.taskId, getApiBaseUrl(), resolveSettleAmountOption())
    if (!result.success) {
      toast.add({ title: '发放失败', description: result.message, color: 'red' })
      return
    }
    item.transferredAt = result.data?.transferredAt || new Date().toISOString()
    if (result.data?.reward != null) item.reward = result.data.reward
    toast.add({ title: '已发放', description: result.message, color: 'green' })
  } catch (error) {
    console.error('确认发放失败：', error)
    toast.add({ title: '发放失败', description: '网络错误，请稍后重试', color: 'red' })
  } finally {
    isMarkingTransfer.value = false
  }
}

async function handleUnmarkTransfer() {
  const item = currentItem.value
  if (!item) return
  isMarkingTransfer.value = true
  try {
    await unmarkTransferCompleted(item.taskId, getApiBaseUrl())
    item.transferredAt = undefined
    toast.add({ title: '已取消标记', description: '转账标记已取消', color: 'green' })
  } catch (error) {
    console.error('取消标记失败：', error)
    toast.add({ title: '取消标记失败', description: '网络错误，请稍后重试', color: 'red' })
  } finally {
    isMarkingTransfer.value = false
  }
}

// ===== 工具 =====
function formatDate(dateString: string | undefined): string {
  if (!dateString) return ''
  const beijingTimeStr = formatBeijingTime(dateString)
  if (!beijingTimeStr) return ''
  const date = parseBeijingTime(beijingTimeStr)
  if (!date || isNaN(date.getTime())) return ''
  const beijingDate = new Date(date.getTime() + 8 * 60 * 60 * 1000)
  const year = beijingDate.getUTCFullYear()
  const month = beijingDate.getUTCMonth()
  const day = beijingDate.getUTCDate()
  const hour = beijingDate.getUTCHours()
  const minute = beijingDate.getUTCMinutes()
  const monthNames = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
  return `${year}年${monthNames[month]}${day}日 ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

function goBack() {
  router.push(`/tasks/${taskId}`)
}

onMounted(async () => {
  await userStore.getUser()
  await loadTask()
})
</script>

<style scoped>
/* 审核卡片翻转动画：旧卡片向侧后方翻走，新卡片从下方弹入 */
.card-flip-enter-active {
  transition: all 0.32s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.card-flip-leave-active {
  transition: all 0.28s ease-in;
  transform-origin: center left;
  backface-visibility: hidden;
}
.card-flip-enter-from {
  opacity: 0;
  transform: translateY(24px) rotateY(12deg) scale(0.96);
}
.card-flip-leave-to {
  opacity: 0;
  transform: translateX(60px) rotateY(-70deg) scale(0.94);
}
</style>
