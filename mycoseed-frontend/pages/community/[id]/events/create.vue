<template>
  <div class="max-w-[1120px] mx-auto pb-16">
    <header class="max-w-2xl flex items-center gap-3 mb-6">
      <button
        type="button"
        class="w-8 h-8 rounded-lg border border-border bg-card flex items-center justify-center text-text-body hover:bg-input-bg shrink-0"
        aria-label="返回"
        @click="router.back()"
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <div>
        <h1 class="text-2xl font-semibold text-text-title leading-8">发布活动</h1>
        <p class="text-[13px] text-text-body mt-0.5">填写活动信息并发布到社区</p>
      </div>
    </header>

    <div class="max-w-2xl space-y-4">
      <div>
        <label class="text-sm font-bold text-text-body">类型</label>
        <div class="flex flex-wrap gap-2 mt-1">
          <button
            v-for="k in kinds"
            :key="k.v"
            type="button"
            class="px-3 py-1.5 rounded-xl text-sm border-2"
            :class="kind === k.v ? 'border-primary bg-primary/10' : 'border-border'"
            @click="kind = k.v as any"
          >
            {{ k.l }}
          </button>
        </div>
      </div>

      <div>
        <label class="text-sm font-bold text-text-body">标题 *</label>
        <input v-model="title" class="w-full h-11 px-3 rounded-xl border border-border bg-input-bg mt-1" />
      </div>
      <div>
        <label class="text-sm font-bold text-text-body">简介</label>
        <textarea v-model="description" rows="3" class="w-full px-3 py-2 rounded-xl border border-border bg-input-bg mt-1 resize-none" />
      </div>

      <div>
        <label class="text-sm font-bold text-text-body">活动地点</label>
        <input
          v-model="locationText"
          placeholder="如：社区中心三楼 / XX 公园北门（可留空）"
          class="w-full h-11 px-3 rounded-xl border border-border bg-input-bg mt-1"
        />
        <div class="flex items-center justify-between mt-2">
          <span class="text-xs text-text-placeholder">坐标可选，填了便于地图导航</span>
          <button type="button" class="text-primary text-xs" @click="toggleCoordPanel">
            {{ showCoordPanel ? '收起坐标' : '填写坐标' }}
          </button>
        </div>
        <div v-if="showCoordPanel" class="mt-2 space-y-2">
          <div class="grid grid-cols-2 gap-2">
            <input
              v-model="latInput"
              inputmode="decimal"
              placeholder="纬度 31.2304"
              class="h-10 px-2 rounded-xl border border-border bg-input-bg text-sm"
            />
            <input
              v-model="lngInput"
              inputmode="decimal"
              placeholder="经度 121.4737"
              class="h-10 px-2 rounded-xl border border-border bg-input-bg text-sm"
            />
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="px-3 py-1.5 rounded-xl text-xs border border-border bg-input-bg" @click="useMyLocation">
              使用当前位置
            </button>
            <button type="button" class="px-3 py-1.5 rounded-xl text-xs border border-border bg-input-bg" @click="toggleMapPreview">
              {{ showMap ? '收起地图' : '地图预览' }}
            </button>
            <button type="button" class="px-3 py-1.5 rounded-xl text-xs border border-border bg-input-bg" @click="clearCoords">
              清除坐标
            </button>
          </div>
          <p v-if="locHint" class="text-xs text-text-placeholder">{{ locHint }}</p>
          <iframe
            v-if="showMap && mapEmbedUrl"
            :src="mapEmbedUrl"
            class="w-full h-48 rounded-xl border border-border"
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
          ></iframe>
        </div>
      </div>

      <div>
        <label class="text-sm font-bold text-text-body">报名人数上限</label>
        <div class="flex gap-2 mt-1">
          <button
            type="button"
            class="px-3 py-1.5 rounded-xl text-sm border-2"
            :class="capacityMode === 'unlimited' ? 'border-primary bg-primary/10' : 'border-border'"
            @click="capacityMode = 'unlimited'"
          >
            不限
          </button>
          <button
            type="button"
            class="px-3 py-1.5 rounded-xl text-sm border-2"
            :class="capacityMode === 'limited' ? 'border-primary bg-primary/10' : 'border-border'"
            @click="capacityMode = 'limited'"
          >
            限制人数
          </button>
        </div>
        <div v-if="capacityMode === 'limited'" class="mt-2">
          <input
            v-model.number="capacityInput"
            type="number"
            min="1"
            step="1"
            placeholder="如 30"
            class="w-full h-11 px-3 rounded-xl border border-border bg-input-bg"
          />
          <p v-if="capacityHint" class="text-xs mt-1" :class="capacityTooLarge ? 'text-destructive' : 'text-amber-600'">
            {{ capacityHint }}
          </p>
        </div>
      </div>

      <div>
        <label class="text-sm font-bold text-text-body">日历标签（单选）</label>
        <select v-model="tagId" class="w-full h-11 px-3 rounded-xl border border-border bg-input-bg mt-1">
          <option value="">不选</option>
          <option v-for="t in tags.filter(t => !t.archived)" :key="t.id" :value="t.id">{{ t.name }}</option>
        </select>
      </div>

      <div class="flex items-center gap-2">
        <input id="ne" v-model="noteEnabled" type="checkbox" class="rounded" />
        <label for="ne" class="text-sm">报名需填写备注</label>
      </div>

      <div>
        <label class="text-sm font-bold text-text-body">收款地址（Semi）</label>
        <p class="text-xs text-text-placeholder mt-0.5">
          存在付费选项时必填。报名人付款将转入此地址（可为社区公共地址），不会使用发布人个人钱包。
        </p>
        <input
          v-model="paymentAddress"
          placeholder="链上收款地址"
          autocomplete="off"
          class="w-full h-11 px-3 rounded-xl border border-border bg-input-bg mt-1 font-mono text-sm"
        />
      </div>

      <div v-if="kind !== 'pack'" class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label class="text-sm font-bold">报名开始</label>
          <input v-model="registrationStart" type="datetime-local" class="w-full h-10 px-2 rounded-xl border border-border bg-input-bg mt-1" />
        </div>
        <div>
          <label class="text-sm font-bold">报名结束</label>
          <input v-model="registrationEnd" type="datetime-local" class="w-full h-10 px-2 rounded-xl border border-border bg-input-bg mt-1" />
        </div>
      </div>

      <template v-if="kind === 'single'">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label class="text-sm font-bold">活动开始</label>
            <input v-model="actStart" type="datetime-local" class="w-full h-10 px-2 rounded-xl border border-border bg-input-bg mt-1" />
          </div>
          <div>
            <label class="text-sm font-bold">活动结束</label>
            <input v-model="actEnd" type="datetime-local" class="w-full h-10 px-2 rounded-xl border border-border bg-input-bg mt-1" />
          </div>
        </div>
        <div>
          <label class="text-sm font-bold">费用（{{ pointName }}，可为 0）</label>
          <input v-model.number="singlePrice" type="number" min="0" step="0.5" class="w-full h-11 px-3 rounded-xl border border-border bg-input-bg mt-1" />
        </div>
      </template>

      <template v-if="kind === 'composite'">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label class="text-sm font-bold">活动开始</label>
            <input v-model="actStart" type="datetime-local" class="w-full h-10 px-2 rounded-xl border border-border bg-input-bg mt-1" />
          </div>
          <div>
            <label class="text-sm font-bold">活动结束</label>
            <input v-model="actEnd" type="datetime-local" class="w-full h-10 px-2 rounded-xl border border-border bg-input-bg mt-1" />
          </div>
        </div>
        <div class="space-y-2">
          <div class="flex justify-between items-center">
            <label class="text-sm font-bold">子选项</label>
            <button type="button" class="text-primary text-sm" @click="subOptions.push({ title: '', price: 0 })">+ 添加</button>
          </div>
          <div v-for="(o, i) in subOptions" :key="i" class="flex gap-2 items-center">
            <input v-model="o.title" placeholder="名称" class="flex-1 h-10 px-2 rounded-xl border border-border bg-input-bg" />
            <input v-model.number="o.price" type="number" min="0" step="0.5" class="w-24 h-10 px-2 rounded-xl border border-border bg-input-bg" />
            <span class="text-xs text-text-placeholder whitespace-nowrap">{{ pointName }}</span>
            <button type="button" class="text-red-500" @click="subOptions.splice(i, 1)">×</button>
          </div>
        </div>
      </template>

      <template v-if="kind === 'pack'">
        <div>
          <label class="text-sm font-bold">重复</label>
          <select v-model="packFrequency" class="w-full h-11 px-3 rounded-xl border border-border bg-input-bg mt-1">
            <option value="daily">每天</option>
            <option value="weekly">每周（勾选星期）</option>
          </select>
        </div>
        <div v-if="packFrequency === 'weekly'" class="flex flex-wrap gap-2">
          <label v-for="(d, i) in weekLabels" :key="i" class="flex items-center gap-1 text-sm">
            <input v-model="weekPick[i]" type="checkbox" />
            {{ d }}
          </label>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="text-sm font-bold">日期范围起</label>
            <input v-model="packRangeStart" type="date" class="w-full h-10 px-2 rounded-xl border border-border bg-input-bg mt-1" />
          </div>
          <div>
            <label class="text-sm font-bold">日期范围止</label>
            <input v-model="packRangeEnd" type="date" class="w-full h-10 px-2 rounded-xl border border-border bg-input-bg mt-1" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="text-sm font-bold">每场开始时刻</label>
            <input v-model="slotTimeStart" type="time" class="w-full h-10 px-2 rounded-xl border border-border bg-input-bg mt-1" />
          </div>
          <div>
            <label class="text-sm font-bold">每场结束时刻</label>
            <input v-model="slotTimeEnd" type="time" class="w-full h-10 px-2 rounded-xl border border-border bg-input-bg mt-1" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="text-sm font-bold">每场报名开始时刻</label>
            <input v-model="slotRegTimeStart" type="time" class="w-full h-10 px-2 rounded-xl border border-border bg-input-bg mt-1" />
          </div>
          <div>
            <label class="text-sm font-bold">每场报名结束时刻</label>
            <input v-model="slotRegTimeEnd" type="time" class="w-full h-10 px-2 rounded-xl border border-border bg-input-bg mt-1" />
          </div>
        </div>
        <p class="text-xs text-text-placeholder">每场报名窗口 = 当天日期 + 对应时刻。例如报名开始 08:00、报名结束 09:30，则每场在活动当天 08:00–09:30 开放报名。</p>
        <p class="text-xs text-text-placeholder">将生成 {{ generatedOccurrences.length }} 个期次（预览）：每期需单独报名。</p>
        <div class="space-y-2">
          <label class="text-sm font-bold">活动包选项（只填一个选项为单一活动）</label>
          <button type="button" class="text-primary text-sm" @click="packOptions.push({ title: '', price: 0 })">+ 添加选项</button>
          <div v-for="(o, i) in packOptions" :key="i" class="flex gap-2 items-center">
            <input v-model="o.title" placeholder="名称" class="flex-1 h-10 px-2 rounded-xl border border-border bg-input-bg" />
            <input v-model.number="o.price" type="number" min="0" step="0.5" class="w-24 h-10 px-2 rounded-xl border border-border bg-input-bg" />
            <span class="text-xs text-text-placeholder whitespace-nowrap">{{ pointName }}</span>
            <button type="button" class="text-red-500" @click="packOptions.splice(i, 1)">×</button>
          </div>
        </div>
      </template>

      <p v-if="err" class="text-destructive text-sm">{{ err }}</p>
      <PixelButton variant="primary" block :disabled="saving" @click="submit">{{ saving ? '提交中…' : '发布' }}</PixelButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PixelButton from '~/components/pixel/PixelButton.vue'
import type { CalendarTag } from '~/utils/api'
import { getPointLabel } from '~/utils/display'
import { useCommunityStore } from '~/stores/community'

definePageMeta({ layout: 'default', middleware: 'auth' })

const EVENT_DELETE_DRAFT_KEY = 'mycoseed_community_event_delete_draft'

const kinds = [
  { v: 'single', l: '单一活动' },
  { v: 'composite', l: '复合活动' },
  { v: 'pack', l: '活动包' }
]

const route = useRoute()
const router = useRouter()
const api = useApi()
const toast = useToast()
const communityStore = useCommunityStore()

const communityId = computed(() => route.params.id as string)
const pointName = computed(() => getPointLabel(communityStore.currentCommunity?.pointName))

const kind = ref<'single' | 'composite' | 'pack'>('single')
const title = ref('')
const description = ref('')
const tagId = ref('')
const noteEnabled = ref(false)
const paymentAddress = ref('')
const registrationStart = ref('')
const registrationEnd = ref('')
const actStart = ref('')
const actEnd = ref('')
const singlePrice = ref(0)
const subOptions = ref<{ title: string; price: number }[]>([{ title: '', price: 0 }])
const packFrequency = ref<'daily' | 'weekly'>('daily')
const packRangeStart = ref('')
const packRangeEnd = ref('')
const slotTimeStart = ref('09:00')
const slotTimeEnd = ref('11:00')
const slotRegTimeStart = ref('08:00')
const slotRegTimeEnd = ref('09:30')
const weekPick = ref([false, false, false, false, false, false, false])
const weekLabels = ['日', '一', '二', '三', '四', '五', '六']
const packOptions = ref<{ title: string; price: number }[]>([{ title: '', price: 0 }])

const tags = ref<CalendarTag[]>([])
const saving = ref(false)
const err = ref('')

// 活动地点：文字地址 + 可选坐标（手输 / 浏览器定位 / OpenStreetMap 预览，均无需地图 Key）
const locationText = ref('')
const latInput = ref('')
const lngInput = ref('')
const showCoordPanel = ref(false)
const showMap = ref(false)
const locHint = ref('')

function parseCoord(raw: string, limit: number): number | null {
  const s = String(raw ?? '').trim()
  if (!s) return null
  const n = Number(s)
  if (!Number.isFinite(n) || Math.abs(n) > limit) return null
  return n
}

const parsedLat = computed(() => parseCoord(latInput.value, 90))
const parsedLng = computed(() => parseCoord(lngInput.value, 180))

const mapEmbedUrl = computed(() => {
  const lat = parsedLat.value
  const lng = parsedLng.value
  if (lat == null || lng == null) return ''
  const d = 0.008
  const bbox = [lng - d, lat - d, lng + d, lat + d].map((x) => x.toFixed(6)).join('%2C')
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(6)}%2C${lng.toFixed(6)}`
})

function toggleCoordPanel() {
  showCoordPanel.value = !showCoordPanel.value
  if (!showCoordPanel.value) showMap.value = false
}

function useMyLocation() {
  locHint.value = ''
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    locHint.value = '当前浏览器不支持定位，请手动填写坐标'
    return
  }
  locHint.value = '定位中…'
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      latInput.value = pos.coords.latitude.toFixed(6)
      lngInput.value = pos.coords.longitude.toFixed(6)
      showMap.value = true
      locHint.value = '已填入当前位置，可通过地图预览确认'
    },
    () => {
      locHint.value = '无法获取当前位置（需 HTTPS 或已授权），请手动填写坐标'
    },
    { enableHighAccuracy: true, timeout: 8000 }
  )
}

function toggleMapPreview() {
  if (parsedLat.value == null || parsedLng.value == null) {
    locHint.value = '请先填写有效的经纬度'
    return
  }
  showMap.value = !showMap.value
  locHint.value = ''
}

function clearCoords() {
  latInput.value = ''
  lngInput.value = ''
  showMap.value = false
  locHint.value = ''
}

// 报名人数上限
const capacityMode = ref<'unlimited' | 'limited'>('unlimited')
const capacityInput = ref<number | null>(null)

const capacityTooLarge = computed(() => {
  const n = Number(capacityInput.value)
  return Number.isFinite(n) && n > 100000
})

const capacityHint = computed(() => {
  if (capacityInput.value == null || String(capacityInput.value) === '') return ''
  const n = Number(capacityInput.value)
  if (!Number.isFinite(n) || n <= 0) return '请填写大于 0 的正整数'
  if (!Number.isInteger(n)) return '人数上限需为整数'
  if (n > 100000) return '人数上限过大，最多 100000'
  if (n > 500) return `当前设定 ${n} 人，已超过常见的 500 人规模，请确认是否合理`
  return ''
})

function parseTimeMinutes(t: string) {
  const [h, m] = t.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

function padLocal(dt: Date) {
  const y = dt.getFullYear()
  const m = String(dt.getMonth() + 1).padStart(2, '0')
  const d = String(dt.getDate()).padStart(2, '0')
  const h = String(dt.getHours()).padStart(2, '0')
  const mi = String(dt.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${d}T${h}:${mi}`
}

function isoToDatetimeLocal(iso: string): string {
  if (!iso) return ''
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return ''
  return padLocal(dt)
}

function timeFromIso(iso: string): string {
  if (!iso) return '09:00'
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return '09:00'
  const h = String(dt.getHours()).padStart(2, '0')
  const mi = String(dt.getMinutes()).padStart(2, '0')
  return `${h}:${mi}`
}

function applyDeleteDraft(raw: Record<string, unknown>) {
  const cid = raw.communityId
  if (typeof cid === 'string' && cid) communityStore.setCurrentCommunity(cid)

  kind.value =
    raw.kind === 'composite' || raw.kind === 'pack' ? raw.kind : 'single'

  title.value = typeof raw.title === 'string' ? raw.title : ''
  description.value = typeof raw.description === 'string' ? raw.description : ''
  tagId.value = typeof raw.tagId === 'string' ? raw.tagId : ''
  noteEnabled.value = !!raw.noteEnabled
  if (typeof raw.paymentAddress === 'string') paymentAddress.value = raw.paymentAddress

  locationText.value = typeof raw.locationText === 'string' ? raw.locationText : ''
  if (typeof raw.locationLat === 'number') latInput.value = String(raw.locationLat)
  if (typeof raw.locationLng === 'number') lngInput.value = String(raw.locationLng)
  if (latInput.value || lngInput.value) showCoordPanel.value = true
  const cap = raw.maxCapacity
  if (typeof cap === 'number' && cap > 0) {
    capacityMode.value = 'limited'
    capacityInput.value = cap
  } else {
    capacityMode.value = 'unlimited'
    capacityInput.value = null
  }

  if (typeof raw.registrationStart === 'string')
    registrationStart.value = isoToDatetimeLocal(raw.registrationStart)
  if (typeof raw.registrationEnd === 'string')
    registrationEnd.value = isoToDatetimeLocal(raw.registrationEnd)

  if (kind.value === 'single') {
    if (typeof raw.actStart === 'string') actStart.value = isoToDatetimeLocal(raw.actStart)
    if (typeof raw.actEnd === 'string') actEnd.value = isoToDatetimeLocal(raw.actEnd)
    const sp = raw.singlePrice
    singlePrice.value = typeof sp === 'number' ? sp : Number(sp) || 0
  } else if (kind.value === 'composite') {
    if (typeof raw.actStart === 'string') actStart.value = isoToDatetimeLocal(raw.actStart)
    if (typeof raw.actEnd === 'string') actEnd.value = isoToDatetimeLocal(raw.actEnd)
    const subs = raw.subOptions
    if (Array.isArray(subs) && subs.length) {
      subOptions.value = subs.map((o: any) => ({
        title: typeof o.title === 'string' ? o.title : '',
        price: Math.max(0, Number(o.price) || 0)
      }))
    } else {
      subOptions.value = [{ title: '', price: 0 }]
    }
  } else {
    const freq = raw.packFrequency
    if (freq === 'weekly') {
      packFrequency.value = 'weekly'
    } else {
      packFrequency.value = 'daily'
    }
    if (typeof raw.packRangeStart === 'string') packRangeStart.value = raw.packRangeStart.slice(0, 10)
    if (typeof raw.packRangeEnd === 'string') packRangeEnd.value = raw.packRangeEnd.slice(0, 10)
    const pco = raw.packCustomWeekdays
    const week = [false, false, false, false, false, false, false]
    if (Array.isArray(pco)) {
      for (const d of pco) {
        const n = Number(d)
        if (!Number.isNaN(n) && n >= 0 && n < 7) week[n] = true
      }
    }
    weekPick.value = week
    const po = raw.packOptions
    if (Array.isArray(po) && po.length) {
      packOptions.value = po.map((o: any) => ({
        title: typeof o.title === 'string' ? o.title : '',
        price: Math.max(0, Number(o.price) || 0)
      }))
    } else {
      packOptions.value = [{ title: '', price: 0 }]
    }
    const fo = raw.firstOccurrence as { activityStart?: string; activityEnd?: string } | undefined
    if (fo && typeof fo.activityStart === 'string' && typeof fo.activityEnd === 'string') {
      slotTimeStart.value = timeFromIso(fo.activityStart)
      slotTimeEnd.value = timeFromIso(fo.activityEnd)
    }
  }
}

const generatedOccurrences = computed(() => {
  if (kind.value !== 'pack' || !packRangeStart.value || !packRangeEnd.value || !slotTimeStart.value || !slotTimeEnd.value)
    return []
  const start = new Date(packRangeStart.value + 'T00:00:00')
  const end = new Date(packRangeEnd.value + 'T23:59:59')
  const out: { activityStart: string; activityEnd: string; registrationStart: string; registrationEnd: string }[] = []
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const copy = new Date(d)
    const day = copy.getDay()
    if (
      packFrequency.value === 'daily' ||
      (packFrequency.value === 'weekly' && weekPick.value[day])
    ) {
      const y = copy.getFullYear()
      const m = String(copy.getMonth() + 1).padStart(2, '0')
      const dd = String(copy.getDate()).padStart(2, '0')
      const ds = `${y}-${m}-${dd}`
      const s = new Date(`${ds}T${slotTimeStart.value}:00`)
      const e = new Date(`${ds}T${slotTimeEnd.value}:00`)
      if (e <= s) e.setDate(e.getDate() + 1)
      const rs = new Date(`${ds}T${slotRegTimeStart.value || '00:00'}:00`)
      const re = new Date(`${ds}T${slotRegTimeEnd.value || '23:59'}:00`)
      out.push({ activityStart: s.toISOString(), activityEnd: e.toISOString(), registrationStart: rs.toISOString(), registrationEnd: re.toISOString() })
    }
  }
  return out
})

async function submit() {
  err.value = ''
  if (!title.value.trim()) {
    err.value = '请填写标题'
    return
  }
  if (kind.value !== 'pack' && (!registrationStart.value || !registrationEnd.value)) {
    err.value = '请填写报名时间段'
    return
  }
  if (kind.value !== 'pack') {
    const rs = new Date(registrationStart.value).getTime()
    const re = new Date(registrationEnd.value).getTime()
    if (re <= rs) {
      err.value = '报名结束时间必须晚于报名开始时间'
      return
    }
  }

  let options: { title: string; price: number }[] = []
  let occurrences: { activityStart: string; activityEnd: string; registrationStart?: string; registrationEnd?: string }[] = []

  if (kind.value === 'single') {
    if (!actStart.value || !actEnd.value) {
      err.value = '请填写活动时间'
      return
    }
    const as = new Date(actStart.value).getTime()
    const ae = new Date(actEnd.value).getTime()
    if (ae <= as) {
      err.value = '活动结束时间必须晚于活动开始时间'
      return
    }
    const re = new Date(registrationEnd.value).getTime()
    if (re > ae) {
      err.value = '报名结束时间必须在活动结束时间之前'
      return
    }
    options = [{ title: '默认', price: Math.max(0, Number(singlePrice.value) || 0) }]
    occurrences = [{ activityStart: new Date(actStart.value).toISOString(), activityEnd: new Date(actEnd.value).toISOString() }]
  } else if (kind.value === 'composite') {
    if (!actStart.value || !actEnd.value) {
      err.value = '请填写活动时间'
      return
    }
    const as = new Date(actStart.value).getTime()
    const ae = new Date(actEnd.value).getTime()
    if (ae <= as) {
      err.value = '活动结束时间必须晚于活动开始时间'
      return
    }
    const re = new Date(registrationEnd.value).getTime()
    if (re > ae) {
      err.value = '报名结束时间必须在活动结束时间之前'
      return
    }
    options = subOptions.value.filter((o) => o.title.trim()).map((o) => ({ title: o.title.trim(), price: Math.max(0, Number(o.price) || 0) }))
    if (!options.length) {
      err.value = '请至少填写一个子选项'
      return
    }
    occurrences = [{ activityStart: new Date(actStart.value).toISOString(), activityEnd: new Date(actEnd.value).toISOString() }]
  } else {
    if (!slotRegTimeStart.value || !slotRegTimeEnd.value) {
      err.value = '请填写每场报名开始/结束时刻'
      return
    }
    const rst = parseTimeMinutes(slotRegTimeStart.value)
    const ret = parseTimeMinutes(slotRegTimeEnd.value)
    if (ret <= rst) {
      err.value = '每场报名结束时刻必须晚于报名开始时刻'
      return
    }
    const ast = parseTimeMinutes(slotTimeStart.value)
    const aet = parseTimeMinutes(slotTimeEnd.value)
    if (aet <= ast) {
      err.value = '每场结束时刻必须晚于开始时刻'
      return
    }
    if (ret > aet) {
      err.value = '每场报名结束时刻必须在活动结束时刻之前'
      return
    }
    options = packOptions.value.filter((o) => o.title.trim()).map((o) => ({ title: o.title.trim(), price: Math.max(0, Number(o.price) || 0) }))
    if (!options.length) {
      err.value = '活动包至少一个选项'
      return
    }
    occurrences = generatedOccurrences.value
    if (!occurrences.length) {
      err.value = '未能生成期次，请检查日期范围与每周勾选'
      return
    }
    if (
      packFrequency.value === 'weekly' &&
      !weekPick.value.some(Boolean)
    ) {
      err.value = '每周/自定义模式请至少勾选一天'
      return
    }
  }

  const maxOptPrice = Math.max(0, ...options.map((o) => Number(o.price) || 0))
  if (maxOptPrice > 0 && !paymentAddress.value.trim()) {
    err.value = '存在付费选项时请填写收款地址'
    return
  }

  const hasAnyCoord = !!latInput.value.trim() || !!lngInput.value.trim()
  if (hasAnyCoord && (parsedLat.value == null || parsedLng.value == null)) {
    err.value = '经纬度需同时填写，纬度 -90~90、经度 -180~180'
    return
  }

  let maxCapacity: number | null = null
  if (capacityMode.value === 'limited') {
    const n = Number(capacityInput.value)
    if (!Number.isInteger(n) || n <= 0) {
      err.value = '人数上限需为正整数'
      return
    }
    if (n > 100000) {
      err.value = '人数上限过大（最多 100000）'
      return
    }
    maxCapacity = n
  }

  saving.value = true
  try {
    await api.createCommunityEvent(communityId.value, {
      kind: kind.value,
      title: title.value.trim(),
      description: description.value,
      tagId: tagId.value || null,
      noteEnabled: noteEnabled.value,
      paymentAddress: paymentAddress.value.trim(),
      locationText: locationText.value.trim(),
      locationLat: parsedLat.value,
      locationLng: parsedLng.value,
      maxCapacity,
      registrationStart: kind.value === 'pack'
        ? (occurrences[0]?.registrationStart || new Date().toISOString())
        : new Date(registrationStart.value).toISOString(),
      registrationEnd: kind.value === 'pack'
        ? (occurrences[occurrences.length - 1]?.registrationEnd || new Date().toISOString())
        : new Date(registrationEnd.value).toISOString(),
      options,
      occurrences,
      packFrequency: kind.value === 'pack' ? packFrequency.value : null,
      packRangeStart: kind.value === 'pack' ? packRangeStart.value : null,
      packRangeEnd: kind.value === 'pack' ? packRangeEnd.value : null,
      packCustomWeekdays:
        kind.value === 'pack' && packFrequency.value === 'weekly'
          ? weekPick.value.map((x, i) => (x ? i : -1)).filter((i) => i >= 0)
          : null
    })
    toast.add({ title: '发布成功', color: 'green' })
    router.push(`/community/${communityId.value}/events`)
  } catch (e: any) {
    err.value = e?.message || '发布失败'
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  await communityStore.setCurrentCommunity(communityId.value)
  const r = communityStore.currentCommunity?.myRole
  if (r !== 'super_admin' && r !== 'sub_admin') {
    router.replace(`/community/${communityId.value}/events`)
    return
  }
  tags.value = await api.listCalendarTags(communityId.value)

  let restored = false
  try {
    if (typeof window !== 'undefined') {
      const raw = sessionStorage.getItem(EVENT_DELETE_DRAFT_KEY)
      if (raw) {
        const draft = JSON.parse(raw || '{}') as Record<string, unknown>
        applyDeleteDraft(draft)
        sessionStorage.removeItem(EVENT_DELETE_DRAFT_KEY)
        restored = true
        toast.add({
          title: '已恢复草稿',
          description: '你可以继续修改并重新发布',
          color: 'green'
        })
      }
    }
  } catch {
    // ignore
  }

  if (!restored) {
    const now = new Date()
    registrationStart.value = padLocal(now)
    const w = new Date(now.getTime() + 86400000 * 7)
    registrationEnd.value = padLocal(w)
    actStart.value = padLocal(now)
    actEnd.value = padLocal(new Date(now.getTime() + 3600000 * 2))
  }
})
</script>
