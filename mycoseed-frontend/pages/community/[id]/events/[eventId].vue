<template>
  <div class="max-w-[1120px] mx-auto pb-16">
    <div class="flex items-end justify-between gap-3 mb-5 flex-wrap">
      <div class="flex items-center gap-2 min-w-0">
        <button
          type="button"
          class="w-8 h-8 rounded-lg border border-border bg-card flex items-center justify-center text-text-body hover:bg-input-bg shrink-0"
          aria-label="返回"
          data-testid="event-detail-back"
          @click="router.back()"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div class="min-w-0">
          <h1 class="text-2xl font-semibold text-text-title leading-8 truncate">{{ detail?.event.title || '活动详情' }}</h1>
          <p class="text-[13px] text-text-body mt-0.5">查看活动信息与报名情况</p>
        </div>
      </div>
      <button
        v-if="isAdmin && detail?.event.participantCount === 0"
        type="button"
        class="h-8 px-3 rounded-lg border border-red-200 bg-card text-xs font-semibold text-destructive hover:bg-destructive-soft"
        data-testid="event-delete-btn"
        @click="doDelete"
      >
        删除
      </button>
    </div>

    <div v-if="loading" class="card p-8 text-center text-text-placeholder bg-card border border-border rounded-xl">加载中…</div>
    <template v-else-if="detail">
      <div class="max-w-3xl space-y-5" :class="{ 'opacity-60': allEnded }">
        <div class="bg-card border border-border rounded-xl shadow-soft p-5">
          <span
            v-if="detail.event.tag"
            class="inline-flex items-center gap-1.5 h-[23px] px-2 rounded-[7px] text-[11.5px] font-semibold text-text-title mb-2"
            :style="{ backgroundColor: 'rgba(255,255,255,0.94)', boxShadow: `inset 0 0 0 1px ${detail.event.tag.colorHex}40` }"
          >
            <span class="w-1.5 h-1.5 rounded-full shrink-0" :style="{ backgroundColor: detail.event.tag.colorHex }"></span>
            {{ detail.event.tag.name }}
          </span>
          <p class="text-sm text-text-placeholder whitespace-pre-wrap">{{ detail.event.description }}</p>
          <p class="text-xs text-text-placeholder mt-2">
            报名：{{ fmt(detail.event.registrationStart) }} – {{ fmt(detail.event.registrationEnd) }}
          </p>
          <p class="text-xs text-text-placeholder">
            类型：{{ kindLabel(detail.event.kind) }}
          </p>
          <p v-if="detail.event.locationText || hasCoords" class="text-xs text-text-body mt-2">
            <span class="text-text-placeholder">地点：</span>
            <span>{{ detail.event.locationText || '已标注坐标' }}</span>
            <a
              v-if="hasCoords"
              :href="mapLink"
              target="_blank"
              rel="noopener"
              class="text-primary underline ml-1"
            >
              地图导航
            </a>
          </p>
          <p v-if="capacity != null" class="text-xs mt-1">
            <span class="text-text-placeholder">名额：</span>
            <span :class="isFull ? 'text-destructive font-medium' : 'text-text-body'">
              {{ joinedUserCount }} / {{ capacity }}
            </span>
            <span v-if="isFull" class="text-destructive ml-1">已满员</span>
          </p>
          <p v-if="detail.event.paymentAddress" class="text-xs text-text-body mt-2 break-all">
            <span class="text-text-placeholder">收款地址：</span>
            <span class="font-mono">{{ detail.event.paymentAddress }}</span>
          </p>
        </div>

        <div v-if="detail.event.kind === 'pack' && targetOcc" class="p-4 rounded-2xl bg-input-bg border border-border">
          <div class="text-sm font-bold text-text-title">当前报名期次</div>
          <p class="text-sm mt-1">{{ fmt(targetOcc.activityStart) }} – {{ fmt(targetOcc.activityEnd) }}</p>
        </div>
        <div v-else-if="detail.event.occurrences[0]" class="text-sm">
          <span class="font-bold">活动时间：</span>
          {{ fmt(detail.event.occurrences[0].activityStart) }} – {{ fmt(detail.event.occurrences[0].activityEnd) }}
        </div>

        <div v-if="canRegister && registerOccId" class="space-y-3">
          <PixelButton variant="warning" block @click="openRegisterModal">
            {{ needsOption ? '选择子选项并报名' : '报名' }}
          </PixelButton>
          <PixelButton variant="primary" block :disabled="addingToCart" @click="addOccurrenceToCart">
            {{ addingToCart ? '加入中…' : '加入购物车' }}
          </PixelButton>
        </div>
        <p v-else-if="isFull" class="text-sm text-destructive">活动报名人数已满</p>

        <div v-if="myOccIds.size" class="text-sm text-text-body space-y-1">
          <div class="font-bold">我的报名</div>
          <div v-for="oid in [...myOccIds]" :key="oid" class="flex items-center gap-2">
            <span class="text-xs text-text-placeholder">{{ occLabel(oid) }}</span>
            <button v-if="canCancelOcc(oid)" type="button" class="text-primary text-xs underline" @click="cancelOcc(oid)">取消报名</button>
            <span v-else class="text-xs text-text-placeholder">报名已截止</span>
          </div>
        </div>

        <section v-if="detail.event.kind === 'pack' && detail.event.occurrences.length > 1">
          <div class="flex items-center justify-between mb-3">
            <h2 class="font-bold text-text-title">参与矩阵（期次 × 成员）</h2>
            <PixelButton variant="secondary" size="sm" @click="downloadExcel">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>
              下载Excel
            </PixelButton>
          </div>
          <div class="overflow-x-auto border border-border rounded-xl">
            <table class="min-w-full text-xs text-left">
              <thead>
                <tr>
                  <th class="p-2 border-b border-border bg-input-bg sticky left-0">成员</th>
                  <th
                    v-for="o in sortedOcc"
                    :key="o.id"
                    class="p-2 border-b border-border bg-input-bg whitespace-nowrap"
                  >
                    #{{ o.sequenceNo }}<br />
                    <span class="font-normal text-text-placeholder">{{ shortDate(o.activityStart) }}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in detail.matrixUsers" :key="row.user?.id">
                  <td class="p-2 border-b border-border sticky left-0 bg-card font-medium">
                    {{ row.user?.name || '—' }}
                  </td>
                  <td
                    v-for="o in sortedOcc"
                    :key="o.id"
                    class="p-2 border-b border-border text-center align-top"
                  >
                    <template v-if="row.cells[o.id]">
                      <div class="flex flex-col items-center gap-1">
                        <svg class="w-3.5 h-3.5 text-success" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.75l6 6 9-13.5" /></svg>
                        <div class="text-[10px] text-text-placeholder text-center leading-tight">
                          {{ row.cells[o.id].optionTitle }}
                          <span v-if="row.cells[o.id].price > 0" class="text-primary font-medium">
                            ({{ row.cells[o.id].price }} {{ pointName }})
                          </span>
                        </div>
                        <div v-if="row.cells[o.id].remark" class="text-[10px] text-warning leading-tight">
                          备注：{{ row.cells[o.id].remark }}
                        </div>
                        <template v-if="row.cells[o.id].price > 0 && row.user?.id">
                          <span
                            v-if="isPaid(o.id, row.user.id)"
                            class="text-[10px] text-success"
                          >
                            已付 {{ row.cells[o.id].price }} {{ pointName }}
                          </span>
                          <span v-else class="text-[10px] text-warning">
                            待付 {{ row.cells[o.id].price }} {{ pointName }}
                          </span>
                          <button
                            v-if="row.user.id === userStore.user?.id && !isPaid(o.id, row.user.id)"
                            type="button"
                            class="text-[10px] px-1.5 py-0.5 rounded bg-primary text-white mt-0.5"
                            @click="goToCart"
                          >
                            去付款
                          </button>
                        </template>
                      </div>
                    </template>
                    <span v-else class="text-text-placeholder">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 class="font-bold text-text-title mb-3">报名列表</h2>
          <ul class="space-y-2">
            <li
              v-for="p in detail.participations"
              :key="p.id"
              class="p-3 rounded-xl bg-card border border-border text-sm"
            >
              <div class="flex items-center gap-2">
                <PixelAvatar :src="p.user?.avatar || undefined" :seed="p.user?.name || 'u'" size="sm" />
                <span class="font-medium">{{ p.user?.name || '用户' }}</span>
                <span v-if="p.optionTitle" class="text-xs px-1.5 py-0.5 rounded bg-input-bg">{{ p.optionTitle }}</span>
                <template v-if="detail.event.options?.some((o: any) => o.price > 0)">
                  <span
                    v-if="isPaid(p.occurrenceId, p.userId)"
                    class="text-xs px-1.5 py-0.5 rounded bg-success-soft text-success"
                  >
                    已付 {{ getMyExpectedPrice(p) }} {{ pointName }}
                  </span>
                  <span
                    v-else
                    class="text-xs px-1.5 py-0.5 rounded bg-warning-soft text-warning"
                  >
                    待付 {{ getMyExpectedPrice(p) }} {{ pointName }}
                  </span>
                  <button
                    v-if="p.userId === userStore.user?.id && !isPaid(p.occurrenceId, p.userId)"
                    type="button"
                    class="text-xs px-2 py-0.5 rounded bg-primary text-white"
                    @click="goToCart"
                  >
                    去付款
                  </button>
                </template>
              </div>
              <p v-if="p.remark" class="mt-1 text-text-placeholder text-xs">备注：{{ p.remark }}</p>
              <p class="text-xs text-text-placeholder mt-1">{{ fmt(p.createdAt) }}</p>
            </li>
          </ul>
        </section>
      </div>
    </template>

    <Teleport to="body">
      <div
        v-if="confirmReg"
        class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        @click.self="confirmReg = false"
      >
        <div class="bg-card border border-border rounded-2xl p-6 max-w-sm w-full">
          <p class="text-text-body mb-4">
            确认报名后将加入购物车，请在购物车中完成付款（金额为 0 时直接报名成功）。
          </p>
          <div class="flex gap-2">
            <PixelButton variant="secondary" block @click="confirmReg = false">取消</PixelButton>
            <PixelButton variant="primary" block :disabled="regLoading" @click="doRegister">确认</PixelButton>
          </div>
        </div>
      </div>
    </Teleport>

    <Teleport to="body">
      <div
        v-if="pickOptOpen"
        class="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4"
        @click.self="pickOptOpen = false"
      >
        <div class="bg-card border border-border rounded-2xl p-6 max-w-sm w-full space-y-3">
          <div class="font-bold">{{ needsOption ? '选择子选项' : '填写备注' }}</div>
          <template v-if="needsOption">
            <button
              v-for="o in detail?.event.options"
              :key="o.id"
              type="button"
              class="w-full py-3 rounded-xl border text-left px-3"
              :class="selectedOpt === o.id ? 'border-primary bg-primary/10' : 'border-border'"
              @click="selectedOpt = o.id"
            >
              {{ o.title }} · {{ o.price ? `${o.price} ${pointName}` : '免费' }}
            </button>
          </template>
          <textarea
            v-if="detail?.event.noteEnabled"
            v-model="remarkInput"
            placeholder="备注"
            class="w-full rounded-xl border border-border px-3 py-2 text-sm"
            rows="2"
          />
          <PixelButton variant="primary" block @click="afterPickOption">下一步</PixelButton>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PixelButton from '~/components/pixel/PixelButton.vue'
import PixelAvatar from '~/components/pixel/PixelAvatar.vue'
import { useCommunityStore } from '~/stores/community'
import { getCommunityById } from '~/utils/api'
import { getPointLabel } from '~/utils/display'

definePageMeta({ layout: 'default', middleware: 'auth' })

const EVENT_DELETE_DRAFT_KEY = 'mycoseed_community_event_delete_draft'

const route = useRoute()
const router = useRouter()
const api = useApi()
const toast = useToast()
const userStore = useUserStore()
const communityStore = useCommunityStore()

const communityId = computed(() => route.params.id as string)
const eventId = computed(() => route.params.eventId as string)
const communityPointName = ref<string | undefined>(undefined)
const pointName = computed(() =>
  getPointLabel(communityStore.currentCommunity?.pointName || communityPointName.value)
)

const loading = ref(true)
const detail = ref<any>(null)
// 账单系统未开启时隐藏报名入口
const billingEnabled = ref(false)

const confirmReg = ref(false)
const pickOptOpen = ref(false)
const selectedOpt = ref('')
const remarkInput = ref('')
const regLoading = ref(false)
const addingToCart = ref(false)

const isAdmin = computed(() => {
  const r = communityStore.currentCommunity?.myRole
  return r === 'super_admin' || r === 'sub_admin'
})

const sortedOcc = computed(() => {
  if (!detail.value) return []
  return [...detail.value.event.occurrences].sort((a, b) => a.sequenceNo - b.sequenceNo)
})

const targetOcc = computed(() => {
  if (!detail.value) return null
  const id = detail.value.currentOccurrenceId
  return detail.value.event.occurrences.find((o) => o.id === id) || detail.value.event.occurrences[0] || null
})

const registerOccId = computed(() => {
  if (!detail.value) return ''
  if (detail.value.event.kind === 'pack') return detail.value.currentOccurrenceId || ''
  return detail.value.event.occurrences[0]?.id || ''
})

const needsOption = computed(() => {
  const k = detail.value?.event.kind
  return k === 'composite' || k === 'pack'
})

const allEnded = computed(() => {
  if (!detail.value?.event.occurrences.length) return false
  const t = Math.max(...detail.value.event.occurrences.map((o) => new Date(o.activityEnd).getTime()))
  return t < Date.now()
})

const capacity = computed<number | null>(() => {
  const c = detail.value?.event?.maxCapacity
  return typeof c === 'number' && c > 0 ? c : null
})

const joinedUserCount = computed<number>(() => {
  const n = detail.value?.event?.participantUserCount
  if (typeof n === 'number') return n
  const ids = new Set<string>((detail.value?.participations || []).map((p: any) => p.userId))
  return ids.size
})

const isFull = computed(() => capacity.value != null && joinedUserCount.value >= capacity.value)

const hasCoords = computed(() => {
  const lat = detail.value?.event?.locationLat
  const lng = detail.value?.event?.locationLng
  return typeof lat === 'number' && typeof lng === 'number'
})

/** 高德 URI 无需 Key，手机上可直接唤起地图 App */
const mapLink = computed(() => {
  const ev = detail.value?.event
  if (!ev || !hasCoords.value) return ''
  const name = encodeURIComponent(ev.locationText || ev.title || '活动地点')
  return `https://uri.amap.com/marker?position=${ev.locationLng},${ev.locationLat}&name=${name}&src=mycoseed&coordinate=gaode&callnative=1`
})

const canRegister = computed(() => {
  if (!billingEnabled.value) return false
  if (isFull.value) return false
  if (!detail.value?.registrationOpen || allEnded.value) return false
  const uid = userStore.user?.id
  if (!uid || !registerOccId.value) return false
  return !myOccIds.value.has(registerOccId.value)
})

const myOccIds = computed(() => {
  const uid = userStore.user?.id
  if (!uid || !detail.value) return new Set<string>()
  const s = new Set<string>()
  for (const p of detail.value.participations) {
    if (p.userId === uid) s.add(p.occurrenceId)
  }
  return s
})

// 付款态来自链上对账（participations.payment_status），不再按钱包累加推算
function isPaid(occurrenceId: string, userId: string): boolean {
  const p = detail.value?.participations?.find(
    (x: any) => x.occurrenceId === occurrenceId && x.userId === userId
  )
  return p?.paymentStatus === 'paid'
}

function goToCart() {
  router.push(`/community/${communityId.value}/cart`)
}

function fmt(iso: string) {
  return new Date(iso).toLocaleString('zh-CN')
}

function shortDate(iso: string) {
  const d = new Date(iso)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

function kindLabel(k: string) {
  return { single: '单一', composite: '复合', pack: '活动包' }[k] || k
}

function getExpectedPrice(optionTitle: string): number {
  if (!detail.value?.event?.options || !optionTitle) return 0
  const opt = detail.value.event.options.find((o: any) => o.title === optionTitle)
  return opt?.price || 0
}

function getMyExpectedPrice(p: any): number {
  return getExpectedPrice(p.optionTitle)
}

function occLabel(occurrenceId: string) {
  const o = detail.value?.event.occurrences.find((x: any) => x.id === occurrenceId)
  if (!o) return occurrenceId.slice(0, 8)
  return `#${o.sequenceNo} ${shortDate(o.activityStart)}`
}

async function load() {
  loading.value = true
  try {
    const [d, community] = await Promise.all([
      api.getCommunityEvent(communityId.value, eventId.value),
      getCommunityById(communityId.value).catch(() => null),
    ])
    detail.value = d
    billingEnabled.value = community?.billingEnabled === true
    communityPointName.value = community?.pointName
  } catch (e: any) {
    toast.add({ title: e?.message || '加载失败', color: 'red' })
    detail.value = null
  } finally {
    loading.value = false
  }
}

function openRegisterModal() {
  selectedOpt.value = ''
  remarkInput.value = ''
  if (needsOption.value || detail.value?.event.noteEnabled) {
    pickOptOpen.value = true
    return
  }
  confirmReg.value = true
}

function afterPickOption() {
  if (needsOption.value && !selectedOpt.value) {
    toast.add({ title: '请选择子选项', color: 'orange' })
    return
  }
  if (detail.value?.event.noteEnabled && !remarkInput.value.trim()) {
    toast.add({ title: '请填写备注', color: 'orange' })
    return
  }
  pickOptOpen.value = false
  confirmReg.value = true
}

/** 加入购物车（PRD §12.1）：refId = 场次 ID，票种由后端取默认 */
async function addOccurrenceToCart() {
  if (!registerOccId.value || addingToCart.value) return
  addingToCart.value = true
  try {
    const bill = await api.getCurrentBill(communityId.value)
    await api.addBillItem(bill.bill.id, {
      itemType: 'event_registration',
      refId: registerOccId.value,
    })
    toast.add({ title: '已加入购物车', description: '可继续挑选或前往购物车结算' })
    router.push(`/community/${communityId.value}/cart`)
  } catch (e: any) {
    toast.add({ title: e?.message || '加入购物车失败', color: 'red' })
  } finally {
    addingToCart.value = false
  }
}

async function doRegister() {
  if (!detail.value || !registerOccId.value) return
  regLoading.value = true
  try {
    const res = await api.registerCommunityEvent(communityId.value, eventId.value, {
      occurrenceId: registerOccId.value,
      optionId: selectedOpt.value || undefined,
      remark: remarkInput.value.trim() || undefined
    })
    confirmReg.value = false

    // 付费报名：条目已写入当前购物车，跳转结算
    if (Number(res.price || 0) > 0) {
      toast.add({ title: '已报名，请在购物车完成付款', color: 'orange' })
      router.push(`/community/${communityId.value}/cart`)
      return
    }

    toast.add({ title: '报名成功', color: 'green' })
    await load()
  } catch (e: any) {
    toast.add({ title: e?.message || '报名失败', color: 'red' })
  } finally {
    regLoading.value = false
  }
}

function canCancelOcc(occId: string): boolean {
  if (!detail.value) return false
  const ev = detail.value.event
  const occ = ev.occurrences.find(o => o.id === occId)
  if (!occ) return false
  const now = Date.now()
  if (occ.registrationStart && occ.registrationEnd) {
    return now <= new Date(occ.registrationEnd).getTime()
  }
  if (ev.kind === 'pack') {
    const occDate = new Date(occ.activityStart)
    const y = occDate.getFullYear()
    const m = occDate.getMonth()
    const d = occDate.getDate()
    const evRegEnd = new Date(ev.registrationEnd)
    const occRegEnd = new Date(y, m, d, evRegEnd.getHours(), evRegEnd.getMinutes(), evRegEnd.getSeconds())
    return now <= occRegEnd.getTime()
  }
  return now <= new Date(ev.registrationEnd).getTime()
}

async function cancelOcc(occurrenceId: string) {
  try {
    await api.cancelCommunityEventRegistration(communityId.value, eventId.value, occurrenceId)
    toast.add({ title: '已取消', color: 'green' })
    await load()
  } catch (e: any) {
    toast.add({ title: e?.message || '取消失败', color: 'red' })
  }
}

async function downloadExcel() {
  if (!detail.value) return

  const XLSX = await import('xlsx').then(m => m.default || m)
  
  const users = detail.value.matrixUsers
  const occs = sortedOcc.value
  
  // Sheet1: 金额汇总表
  const sheet1Data: (string | number)[][] = []
  // Sheet1 header
  const sheet1Header = ['成员']
  occs.forEach(o => sheet1Header.push(`#${o.sequenceNo} ${shortDate(o.activityStart)}`))
  sheet1Header.push('合计')
  sheet1Data.push(sheet1Header)
  
  let totalColSum = 0
  users.forEach(user => {
    const row: (string | number)[] = [user.user?.name || '—']
    let rowSum = 0
    occs.forEach(o => {
      const cell = user.cells[o.id]
      const price = cell?.price || 0
      row.push(price)
      rowSum += price
    })
    row.push(rowSum)
    totalColSum += rowSum
    sheet1Data.push(row)
  })
  
  // 添加列合计行
  const colSumRow: (string | number)[] = ['合计']
  occs.forEach(o => {
    let colSum = 0
    users.forEach(user => {
      const cell = user.cells[o.id]
      colSum += cell?.price || 0
    })
    colSumRow.push(colSum)
  })
  colSumRow.push(totalColSum)
  sheet1Data.push(colSumRow)
  
  // Sheet2: 详细信息表
  const sheet2Data: string[][] = []
  // Sheet2 header
  const sheet2Header = ['成员']
  occs.forEach(o => sheet2Header.push(`#${o.sequenceNo} ${shortDate(o.activityStart)}`))
  sheet2Data.push(sheet2Header)
  
  users.forEach(user => {
    const row: string[] = [user.user?.name || '—']
    occs.forEach(o => {
      const cell = user.cells[o.id]
      if (cell) {
        const opt = cell.optionTitle || '-'
        const remark = cell.remark || '-'
        const price = cell.price
        row.push(`${opt}|${remark}|${price}`)
      } else {
        row.push('-')
      }
    })
    sheet2Data.push(row)
  })
  
  // 创建工作簿
  const workbook = XLSX.utils.book_new()
  const sheet1 = XLSX.utils.aoa_to_sheet(sheet1Data)
  const sheet2 = XLSX.utils.aoa_to_sheet(sheet2Data)
  
  XLSX.utils.book_append_sheet(workbook, sheet1, '金额汇总')
  XLSX.utils.book_append_sheet(workbook, sheet2, '详细信息')
  
  // 下载
  const fileName = `${detail.value.event.title}-参与矩阵.xlsx`
  XLSX.writeFile(workbook, fileName)
}

async function doDelete() {
  if (!detail.value || detail.value.event.participantCount > 0) return
  const ok = window.confirm('确认删除？删除后将回到发布页，并保留你之前填写的内容（无人报名时可用）。')
  if (!ok) return
  try {
    const res = await api.deleteCommunityEvent(communityId.value, eventId.value)
    if (typeof window !== 'undefined' && res.draft) {
      sessionStorage.setItem(EVENT_DELETE_DRAFT_KEY, JSON.stringify(res.draft))
    }
    toast.add({ title: '已删除', description: '已为你保留草稿，可继续修改后重新发布', color: 'green' })
    router.replace(`/community/${communityId.value}/events/create?from=delete`)
  } catch (e: any) {
    toast.add({ title: e?.message || '删除失败', color: 'red' })
  }
}

onMounted(async () => {
  await communityStore.setCurrentCommunity(communityId.value)
  await userStore.getUser()
  await load()
})
</script>
