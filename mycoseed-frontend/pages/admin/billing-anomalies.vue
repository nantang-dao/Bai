<template>
  <div class="min-h-screen pb-24">
    <header class="sticky top-0 z-40 bg-card border-b border-border px-4 py-3 flex items-center gap-3">
      <button type="button" class="p-2 -ml-2 rounded-xl hover:bg-input-bg" @click="router.back()">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <h1 class="text-lg font-bold text-text-title flex-1">账单异常与代币白名单</h1>
    </header>

    <div v-if="!isSystemAdmin" class="p-10 text-center text-text-placeholder">
      仅平台超级管理员可访问该页面
    </div>

    <div v-else class="max-w-2xl mx-auto px-4 py-4 space-y-6">
      <!-- 异常队列 -->
      <section>
        <div class="flex items-center justify-between mb-2">
          <h2 class="text-sm font-bold text-text-body">异常队列</h2>
          <div class="flex gap-1">
            <button
              v-for="t in statusTabs"
              :key="t.value"
              type="button"
              class="px-3 py-1 rounded-full text-xs border"
              :class="status === t.value ? 'bg-primary text-white border-primary' : 'border-border bg-card text-text-body'"
              @click="switchStatus(t.value)"
            >
              {{ t.label }}
            </button>
          </div>
        </div>

        <div v-if="loadingAnomalies" class="p-6 text-center text-text-placeholder">加载中…</div>
        <div v-else-if="!anomalies.length" class="p-6 text-center text-text-placeholder rounded-2xl border border-border bg-card">
          暂无异常记录
        </div>
        <div v-else class="space-y-3">
          <div v-for="a in anomalies" :key="a.id" class="rounded-2xl border border-border bg-card p-4 space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-xs px-2 py-0.5 rounded-full" :class="severityClass(a.severity)">
                {{ a.reason }}
              </span>
              <span class="text-xs text-text-placeholder">{{ formatDate(a.created_at) }}</span>
            </div>
            <div class="text-xs text-text-placeholder">
              {{ a.entity_type }} · {{ a.entity_id }}
            </div>
            <pre v-if="a.detail" class="text-xs bg-input-bg rounded-xl p-2 overflow-x-auto whitespace-pre-wrap">{{ pretty(a.detail) }}</pre>
            <div class="flex gap-2 pt-1">
              <PixelButton
                v-if="a.entity_type === 'payment_split'"
                variant="secondary"
                size="sm"
                :disabled="busyId === a.id"
                @click="reverify(a)"
              >
                手动重试验证
              </PixelButton>
            </div>
            <p v-if="actionMessage[a.id]" class="text-xs text-green-600">{{ actionMessage[a.id] }}</p>
          </div>
        </div>
        <p v-if="error" class="text-sm text-destructive mt-2">{{ error }}</p>
      </section>

      <!-- 代币白名单 -->
      <section>
        <h2 class="text-sm font-bold text-text-body mb-2">代币白名单</h2>
        <div class="rounded-2xl border border-border bg-card p-4 space-y-3">
          <div v-for="t in tokens" :key="`${t.chain_id}-${t.token_address}`" class="text-sm flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-text-title font-medium">
                {{ t.symbol || '（未命名）' }}
                <span v-if="!t.enabled" class="text-xs text-destructive">· 已停用</span>
              </div>
              <div class="text-xs text-text-placeholder truncate">
                chain {{ t.chain_id }} · {{ t.token_address }} · {{ t.decimals }} 位精度
              </div>
            </div>
            <button type="button" class="text-xs text-primary shrink-0" @click="editToken(t)">编辑</button>
          </div>
          <div v-if="!tokens.length" class="text-sm text-text-placeholder">暂无白名单代币</div>
        </div>

        <div class="rounded-2xl border border-border bg-card p-4 mt-3 space-y-3">
          <div class="font-bold text-text-title text-sm">{{ tokenForm.editing ? '编辑代币' : '新增代币' }}</div>
          <div class="grid grid-cols-2 gap-2">
            <input v-model.number="tokenForm.chainId" type="number" placeholder="chainId" class="h-11 px-3 bg-input-bg border border-border rounded-xl text-sm" />
            <input v-model.number="tokenForm.decimals" type="number" placeholder="decimals" class="h-11 px-3 bg-input-bg border border-border rounded-xl text-sm" />
          </div>
          <input v-model.trim="tokenForm.tokenAddress" type="text" placeholder="token 合约地址 0x…" class="w-full h-11 px-3 bg-input-bg border border-border rounded-xl text-sm" />
          <input v-model.trim="tokenForm.symbol" type="text" placeholder="符号，如 NT" class="w-full h-11 px-3 bg-input-bg border border-border rounded-xl text-sm" />
          <label class="flex items-center gap-2 text-sm text-text-body">
            <input v-model="tokenForm.enabled" type="checkbox" class="w-4 h-4" /> 启用
          </label>
          <div class="flex gap-2">
            <PixelButton variant="primary" block :disabled="savingToken" @click="saveToken">
              {{ savingToken ? '保存中…' : '保存' }}
            </PixelButton>
            <PixelButton v-if="tokenForm.editing" variant="secondary" block @click="resetTokenForm">取消</PixelButton>
          </div>
          <p v-if="tokenMessage" class="text-sm text-green-600">{{ tokenMessage }}</p>
          <p v-if="tokenError" class="text-sm text-destructive">{{ tokenError }}</p>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import PixelButton from '~/components/pixel/PixelButton.vue'
import type { PaymentAnomaly, TokenWhitelistEntry } from '~/utils/api'

definePageMeta({ layout: 'default', middleware: 'auth' })

type AnomalyStatus = 'open' | 'resolved' | 'ignored'

const router = useRouter()
const api = useApi()
const userStore = useUserStore()

const isSystemAdmin = computed(() => userStore.isSystemAdmin)

const statusTabs: Array<{ value: AnomalyStatus; label: string }> = [
  { value: 'open', label: '待处理' },
  { value: 'resolved', label: '已解决' },
  { value: 'ignored', label: '已忽略' },
]

const status = ref<AnomalyStatus>('open')
const loadingAnomalies = ref(true)
const anomalies = ref<PaymentAnomaly[]>([])
const busyId = ref<string | null>(null)
const actionMessage = reactive<Record<string, string>>({})
const error = ref<string | null>(null)

const tokens = ref<TokenWhitelistEntry[]>([])
const savingToken = ref(false)
const tokenMessage = ref('')
const tokenError = ref<string | null>(null)

const tokenForm = reactive({
  editing: false,
  chainId: 10,
  tokenAddress: '',
  symbol: '',
  decimals: 18,
  enabled: true,
})

function severityClass(severity: string) {
  const map: Record<string, string> = {
    high: 'bg-red-100 text-red-700',
    medium: 'bg-amber-100 text-amber-700',
    low: 'bg-input-bg text-text-body',
  }
  return map[severity] ?? 'bg-input-bg text-text-body'
}

function formatDate(iso: string) {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

function pretty(detail: Record<string, unknown>) {
  try {
    return JSON.stringify(detail, null, 2)
  } catch {
    return String(detail)
  }
}

async function loadAnomalies() {
  loadingAnomalies.value = true
  error.value = null
  try {
    const res = await api.listBillingAnomalies({ status: status.value, limit: 50 })
    anomalies.value = res.anomalies
  } catch (e) {
    error.value = (e as Error).message || '加载异常队列失败'
  } finally {
    loadingAnomalies.value = false
  }
}

function switchStatus(s: AnomalyStatus) {
  status.value = s
  loadAnomalies()
}

async function reverify(a: PaymentAnomaly) {
  if (busyId.value) return
  busyId.value = a.id
  error.value = null
  try {
    const res = await api.reverifySplit(a.entity_id)
    actionMessage[a.id] = `重验完成：${res.result.status}${res.result.changed ? '（状态已更新）' : '（无变化）'}`
    await loadAnomalies()
  } catch (e) {
    error.value = (e as Error).message || '重验失败'
  } finally {
    busyId.value = null
  }
}

async function loadTokens() {
  try {
    const res = await api.getTokenWhitelist()
    tokens.value = res.tokens
  } catch (e) {
    tokenError.value = (e as Error).message || '加载白名单失败'
  }
}

function editToken(t: TokenWhitelistEntry) {
  tokenForm.editing = true
  tokenForm.chainId = t.chain_id
  tokenForm.tokenAddress = t.token_address
  tokenForm.symbol = t.symbol
  tokenForm.decimals = t.decimals
  tokenForm.enabled = t.enabled
  tokenMessage.value = ''
  tokenError.value = null
}

function resetTokenForm() {
  tokenForm.editing = false
  tokenForm.tokenAddress = ''
  tokenForm.symbol = ''
  tokenForm.enabled = true
}

async function saveToken() {
  if (savingToken.value) return
  tokenError.value = null
  tokenMessage.value = ''
  if (!tokenForm.tokenAddress || !Number.isFinite(Number(tokenForm.chainId))) {
    tokenError.value = '请填写 chainId 与代币地址'
    return
  }
  savingToken.value = true
  try {
    await api.updateTokenWhitelist({
      chainId: Number(tokenForm.chainId),
      tokenAddress: tokenForm.tokenAddress,
      symbol: tokenForm.symbol,
      decimals: Number(tokenForm.decimals),
      enabled: tokenForm.enabled,
    })
    tokenMessage.value = '已保存'
    resetTokenForm()
    await loadTokens()
  } catch (e) {
    tokenError.value = (e as Error).message || '保存失败'
  } finally {
    savingToken.value = false
  }
}

onMounted(async () => {
  await userStore.getUser()
  if (!isSystemAdmin.value) return
  await Promise.all([loadAnomalies(), loadTokens()])
})
</script>
