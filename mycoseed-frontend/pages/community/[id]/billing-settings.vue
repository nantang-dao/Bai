<template>
  <div class="min-h-screen pb-24">
    <header class="sticky top-0 z-40 bg-card border-b border-border px-4 py-3 flex items-center gap-3">
      <button type="button" class="p-2 -ml-2 rounded-xl hover:bg-input-bg" @click="router.back()">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <h1 class="text-lg font-bold text-text-title flex-1">社区抽成设置</h1>
    </header>

    <div v-if="!isSuperAdmin" class="p-10 text-center text-text-placeholder">
      仅社区总管理员可访问该页面
    </div>

    <div v-else-if="loading" class="p-8 text-center text-text-placeholder">加载中…</div>

    <div v-else-if="settings" class="max-w-2xl mx-auto px-4 py-4 space-y-4">
      <p class="text-xs text-text-placeholder">
        服务费按类目独立设置，最高 {{ capPercent }}%。费率变更仅记录审计，不限修改次数。
      </p>

      <!-- 开关 -->
      <div class="rounded-2xl border border-border bg-card p-4 flex items-center justify-between">
        <div>
          <div class="font-bold text-text-title">启用社区服务费</div>
          <div class="text-xs text-text-placeholder">关闭后社区费按 0 计</div>
        </div>
        <input v-model="form.enabled" type="checkbox" class="w-5 h-5 accent-[var(--primary)]" />
      </div>

      <!-- 三类目费率 -->
      <div class="rounded-2xl border border-border bg-card p-4 space-y-4">
        <div v-for="s in scopes" :key="s.key" class="space-y-1">
          <label class="block text-sm font-bold text-text-body">{{ s.label }}服务费率（%）</label>
          <input
            v-model.number="form[s.key]"
            type="number"
            min="0"
            :max="capPercent"
            step="0.01"
            class="w-full h-11 px-3 bg-input-bg border border-border rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <div class="text-xs text-text-placeholder">对应 {{ toBps(form[s.key]) }} 基点（bps）</div>
        </div>

        <div>
          <label class="block text-sm font-bold text-text-body mb-1">社区收款地址</label>
          <input
            v-model.trim="form.payoutAddress"
            type="text"
            placeholder="0x…"
            class="w-full h-11 px-3 bg-input-bg border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <div class="text-xs text-text-placeholder mt-1">服务费结算时的收款地址</div>
        </div>
      </div>

      <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
      <p v-if="savedMessage" class="text-sm text-green-600">{{ savedMessage }}</p>

      <PixelButton variant="primary" block :disabled="saving" @click="save">
        {{ saving ? '保存中…' : '保存设置' }}
      </PixelButton>

      <!-- 变更记录 -->
      <section>
        <h2 class="text-sm font-bold text-text-body mb-2">最近变更记录</h2>
        <div v-if="!changes.length" class="text-sm text-text-placeholder p-4 rounded-2xl border border-border bg-card">
          暂无变更记录
        </div>
        <div v-else class="rounded-2xl border border-border bg-card divide-y divide-border">
          <div v-for="c in changes" :key="c.id" class="px-4 py-3 text-sm flex items-center justify-between">
            <div>
              <div class="text-text-title font-medium">{{ scopeLabel(c.scope) }}</div>
              <div class="text-xs text-text-placeholder">{{ formatDate(c.created_at) }}</div>
            </div>
            <div class="text-text-body">
              {{ c.old_rate_bps / 100 }}% → <span class="font-bold">{{ c.new_rate_bps / 100 }}%</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PixelButton from '~/components/pixel/PixelButton.vue'
import type { CommunityFeeSettings, FeeRateChange } from '~/utils/api'

definePageMeta({ layout: 'default', middleware: 'auth' })

const route = useRoute()
const router = useRouter()
const api = useApi()
const communityStore = useCommunityStore()

const communityId = computed(() => String(route.params.id))
const isSuperAdmin = computed(() => communityStore.currentCommunity?.myRole === 'super_admin')

const loading = ref(true)
const saving = ref(false)
const error = ref<string | null>(null)
const savedMessage = ref('')
const settings = ref<CommunityFeeSettings | null>(null)
const changes = ref<FeeRateChange[]>([])

const scopes = [
  { key: 'marketplaceRatePct', label: '商城', bps: 'marketplace' },
  { key: 'eventRatePct', label: '活动', bps: 'event' },
  { key: 'taskRatePct', label: '任务', bps: 'task' },
] as const

const form = reactive({
  enabled: false,
  marketplaceRatePct: 0,
  eventRatePct: 0,
  taskRatePct: 0,
  payoutAddress: '',
})

const capPercent = computed(() => Number(settings.value?.capBps ?? 2000) / 100)

function toBps(pct: number | string) {
  const n = Number(pct)
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 100)
}

function scopeLabel(scope: string) {
  return { marketplace: '商城', event: '活动', task: '任务' }[scope] ?? scope
}

function formatDate(iso: string) {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

async function load() {
  loading.value = true
  try {
    const [s, c] = await Promise.all([
      api.getCommunityFeeSettings(communityId.value),
      api.getCommunityFeeRateChanges(communityId.value, 20).catch(() => ({ changes: [] })),
    ])
    settings.value = s
    changes.value = c.changes ?? []
    form.enabled = s.community.enabled
    form.marketplaceRatePct = s.community.marketplace_rate_bps / 100
    form.eventRatePct = s.community.event_rate_bps / 100
    form.taskRatePct = s.community.task_rate_bps / 100
    form.payoutAddress = s.community.payout_address || ''
  } catch (e) {
    error.value = (e as Error).message || '加载失败'
  } finally {
    loading.value = false
  }
}

async function save() {
  if (saving.value) return
  error.value = null
  savedMessage.value = ''

  const cap = capPercent.value
  for (const s of scopes) {
    const pct = Number(form[s.key])
    if (!Number.isFinite(pct) || pct < 0 || pct > cap) {
      error.value = `${s.label}服务费率必须在 0 ~ ${cap}% 之间`
      return
    }
  }

  saving.value = true
  try {
    await api.updateCommunityFeeSettings(communityId.value, {
      enabled: form.enabled,
      marketplaceRateBps: toBps(form.marketplaceRatePct),
      eventRateBps: toBps(form.eventRatePct),
      taskRateBps: toBps(form.taskRatePct),
      payoutAddress: form.payoutAddress,
    })
    savedMessage.value = '已保存'
    await load()
  } catch (e) {
    error.value = (e as Error).message || '保存失败'
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  if (!communityStore.currentCommunityId) await communityStore.initialize()
  if (isSuperAdmin.value) await load()
  else loading.value = false
})
</script>
