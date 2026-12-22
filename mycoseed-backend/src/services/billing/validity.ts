import { supabase } from '../supabase'
import { ZERO_UUID } from './constants'

// ===============================================================
// 有效性引擎（PRD §13.1 ① 校验有效性、§13.2「过期失效：展示/结算/确认三处校验」）
//
// 结算前对每条购物车条目校验：下架 / 售罄 / 过期 / 改价 / 移除；
// 结果写回 bill_items.validity + validity_checked_at + snapshot（快照校验依据）。
// 只判定与落库，不做预占（预占见 reservations.ts）。
// ===============================================================

export type BillItemType = 'marketplace_listing' | 'event_registration' | 'task_escrow'

export type BillItemValidity =
  | 'valid'
  | 'invalid_sold'
  | 'invalid_expired'
  | 'invalid_removed'
  | 'invalid_price_changed'
  | 'unavailable'

export interface BillItemRow {
  id: string
  bill_id: string
  item_type: BillItemType
  ref_id: string
  variant_id: string
  community_id: string
  seller_id: string | null
  title_snapshot: string
  unit_price: string
  quantity: number
  amount: string
  status: string
}

export interface ListingSource {
  id: string
  title: string
  status: string
  seller_id: string
  community_id: string
}

export interface VariantSource {
  id: string
  name: string
  price: string
  stock: number | null
  reserved_count: number
  sold_count: number
  is_default: boolean
}

export interface EventSource {
  id: string
  title: string
  community_id: string
  creator_id: string
  payment_address: string
  registration_start: string
  registration_end: string
}

export interface OccurrenceSource {
  id: string
  event_id: string
  activity_start: string
  activity_end: string
}

/** 任务赏金池（PRD §7.4：task_escrow 的 ref_id = task_info.id，托管单元即赏金池） */
export interface TaskSource {
  id: string
  title: string
  community_id: string | null
  creator_id: string
  escrow_status: string
}

export interface ItemSource {
  listing: ListingSource | null
  variant: VariantSource | null
  event: EventSource | null
  occurrence: OccurrenceSource | null
  /** 活动票种与商城 SKU 共用 variant 语义，此处按 item_type 指向对应行 */
  ticketType: VariantSource | null
  task: TaskSource | null
}

export interface ItemValidityResult {
  item: BillItemRow
  source: ItemSource
  validity: BillItemValidity
  /** 具体原因（给前端展示，如 listing_withdrawn / registration_closed / insufficient_stock） */
  reason: string | null
  snapshot: Record<string, unknown>
}

export interface ValidityCheckResult {
  results: ItemValidityResult[]
  invalid: ItemValidityResult[]
  allValid: boolean
}

function toText(value: unknown): string {
  return String(value ?? '0')
}

function toNum(value: unknown): number {
  return Number(value ?? 0)
}

/** 可售量：stock IS NULL 表示不限量（PRD §7.1） */
export function availableQuantity(v: VariantSource | null): number | null {
  if (!v) return 0
  if (v.stock === null || v.stock === undefined) return null
  return v.stock - v.reserved_count - v.sold_count
}

/** 批量加载条目对应的源数据（避免 N+1） */
export async function loadItemSources(items: BillItemRow[]): Promise<Map<string, ItemSource>> {
  const map = new Map<string, ItemSource>()
  for (const item of items) {
    map.set(item.id, {
      listing: null,
      variant: null,
      event: null,
      occurrence: null,
      ticketType: null,
      task: null,
    })
  }

  const listingIds = [...new Set(items.filter((i) => i.item_type === 'marketplace_listing').map((i) => i.ref_id))]
  const variantIds = [
    ...new Set(
      items
        .filter((i) => i.item_type === 'marketplace_listing' && i.variant_id !== ZERO_UUID)
        .map((i) => i.variant_id)
    ),
  ]
  const occurrenceIds = [...new Set(items.filter((i) => i.item_type === 'event_registration').map((i) => i.ref_id))]
  const ticketTypeIds = [
    ...new Set(
      items
        .filter((i) => i.item_type === 'event_registration' && i.variant_id !== ZERO_UUID)
        .map((i) => i.variant_id)
    ),
  ]
  const taskInfoIds = [...new Set(items.filter((i) => i.item_type === 'task_escrow').map((i) => i.ref_id))]

  const [listings, variants, occurrences, ticketTypes, taskInfos] = await Promise.all([
    listingIds.length
      ? supabase
          .from('community_marketplace_listings')
          .select('id, title, status, seller_id, community_id')
          .in('id', listingIds)
      : Promise.resolve({ data: [] as ListingSource[] }),
    variantIds.length
      ? supabase
          .from('listing_variants')
          .select('id, name, price_text:price::text, stock, reserved_count, sold_count, is_default')
          .in('id', variantIds)
      : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
    occurrenceIds.length
      ? supabase
          .from('community_event_occurrences')
          .select('id, event_id, activity_start, activity_end')
          .in('id', occurrenceIds)
      : Promise.resolve({ data: [] as OccurrenceSource[] }),
    ticketTypeIds.length
      ? supabase
          .from('event_ticket_types')
          .select('id, name, price_text:price::text, stock, reserved_count, sold_count')
          .in('id', ticketTypeIds)
      : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
    taskInfoIds.length
      ? supabase
          .from('task_info')
          .select('id, title, community_id, creator_id, escrow_status')
          .in('id', taskInfoIds)
      : Promise.resolve({ data: [] as TaskSource[] }),
  ])

  const listingMap = new Map((listings.data ?? []).map((l) => [String(l.id), l as unknown as ListingSource]))
  const occurrenceMap = new Map(
    (occurrences.data ?? []).map((o) => [String(o.id), o as unknown as OccurrenceSource])
  )

  const eventIds = [...new Set([...occurrenceMap.values()].map((o) => o.event_id))]
  const events = eventIds.length
    ? await supabase
        .from('community_events')
        .select('id, title, community_id, creator_id, payment_address, registration_start, registration_end')
        .in('id', eventIds)
    : { data: [] as EventSource[] }
  const eventMap = new Map((events.data ?? []).map((e) => [String(e.id), e as unknown as EventSource]))

  const variantMap = new Map<string, VariantSource>()
  for (const row of variants.data ?? []) {
    const r = row as unknown as Record<string, unknown>
    variantMap.set(String(r.id), {
      id: String(r.id),
      name: String(r.name ?? ''),
      price: toText(r.price_text),
      stock: r.stock === null || r.stock === undefined ? null : toNum(r.stock),
      reserved_count: toNum(r.reserved_count),
      sold_count: toNum(r.sold_count),
      is_default: Boolean(r.is_default),
    })
  }

  const ticketMap = new Map<string, VariantSource>()
  for (const row of ticketTypes.data ?? []) {
    const r = row as unknown as Record<string, unknown>
    ticketMap.set(String(r.id), {
      id: String(r.id),
      name: String(r.name ?? ''),
      price: toText(r.price_text),
      stock: r.stock === null || r.stock === undefined ? null : toNum(r.stock),
      reserved_count: toNum(r.reserved_count),
      sold_count: toNum(r.sold_count),
      is_default: true,
    })
  }

  const taskMap = new Map(
    (taskInfos.data ?? []).map((t) => [
      String(t.id),
      {
        id: String(t.id),
        title: String(t.title ?? ''),
        community_id: t.community_id ? String(t.community_id) : null,
        creator_id: String(t.creator_id ?? ''),
        escrow_status: String(t.escrow_status ?? 'none'),
      } satisfies TaskSource,
    ])
  )

  for (const item of items) {
    const source = map.get(item.id)!
    if (item.item_type === 'marketplace_listing') {
      source.listing = listingMap.get(item.ref_id) ?? null
      source.variant = variantMap.get(item.variant_id) ?? null
    } else if (item.item_type === 'event_registration') {
      const occ = occurrenceMap.get(item.ref_id) ?? null
      source.occurrence = occ
      source.event = occ ? eventMap.get(occ.event_id) ?? null : null
      source.ticketType = ticketMap.get(item.variant_id) ?? null
    } else if (item.item_type === 'task_escrow') {
      source.task = taskMap.get(item.ref_id) ?? null
    }
  }

  return map
}

/** 单条校验（纯函数，便于复用与测试） */
export function evaluateValidity(
  item: BillItemRow,
  source: ItemSource,
  now: Date = new Date()
): { validity: BillItemValidity; reason: string | null; snapshot: Record<string, unknown> } {
  if (item.item_type === 'task_escrow') {
    // 任务赏金托管（PRD §5.4、§14）：发布者先入金合约，验收通过后合约放款给领取人
    const task = source.task
    if (!task) {
      return { validity: 'invalid_removed', reason: 'task_not_found', snapshot: {} }
    }
    const base = {
      task_info_id: task.id,
      title: task.title,
      community_id: task.community_id,
      creator_id: task.creator_id,
      escrow_status: task.escrow_status,
    }
    if (task.community_id !== item.community_id) {
      return { validity: 'invalid_removed', reason: 'community_mismatch', snapshot: base }
    }
    if (task.escrow_status !== 'none') {
      return { validity: 'unavailable', reason: 'task_already_escrowed', snapshot: base }
    }
    return { validity: 'valid', reason: null, snapshot: base }
  }

  if (item.item_type === 'marketplace_listing') {
    const { listing, variant } = source
    if (!listing) {
      return { validity: 'invalid_removed', reason: 'listing_not_found', snapshot: {} }
    }
    const base = {
      listing_id: listing.id,
      title: listing.title,
      listing_status: listing.status,
      seller_id: listing.seller_id,
      variant_id: variant?.id ?? null,
      variant_name: variant?.name ?? null,
      price: variant?.price ?? null,
      stock: variant?.stock ?? null,
      reserved_count: variant?.reserved_count ?? null,
      sold_count: variant?.sold_count ?? null,
    }

    if (listing.community_id !== item.community_id) {
      return { validity: 'invalid_removed', reason: 'community_mismatch', snapshot: base }
    }
    if (listing.status === 'withdrawn') {
      return { validity: 'invalid_removed', reason: 'listing_withdrawn', snapshot: base }
    }
    if (listing.status === 'sold') {
      return { validity: 'invalid_sold', reason: 'listing_sold', snapshot: base }
    }
    if (listing.status === 'locked') {
      return { validity: 'unavailable', reason: 'listing_locked', snapshot: base }
    }
    if (!variant) {
      return { validity: 'invalid_removed', reason: 'variant_not_found', snapshot: base }
    }
    if (variant.price !== item.unit_price) {
      return { validity: 'invalid_price_changed', reason: 'price_changed', snapshot: base }
    }
    const available = availableQuantity(variant)
    if (available !== null && available < item.quantity) {
      return { validity: 'invalid_sold', reason: 'insufficient_stock', snapshot: base }
    }
    return { validity: 'valid', reason: null, snapshot: base }
  }

  // event_registration
  const { event, occurrence, ticketType } = source
  if (!occurrence || !event) {
    return { validity: 'invalid_removed', reason: 'occurrence_not_found', snapshot: {} }
  }
  const base = {
    occurrence_id: occurrence.id,
    event_id: event.id,
    title: event.title,
    activity_start: occurrence.activity_start,
    activity_end: occurrence.activity_end,
    registration_start: event.registration_start,
    registration_end: event.registration_end,
    ticket_type_id: ticketType?.id ?? null,
    ticket_type_name: ticketType?.name ?? null,
    price: ticketType?.price ?? null,
    stock: ticketType?.stock ?? null,
    reserved_count: ticketType?.reserved_count ?? null,
    sold_count: ticketType?.sold_count ?? null,
  }

  if (event.community_id !== item.community_id) {
    return { validity: 'invalid_removed', reason: 'community_mismatch', snapshot: base }
  }
  const nowMs = now.getTime()
  if (event.registration_start && nowMs < new Date(event.registration_start).getTime()) {
    return { validity: 'invalid_expired', reason: 'registration_not_open', snapshot: base }
  }
  if (event.registration_end && nowMs > new Date(event.registration_end).getTime()) {
    return { validity: 'invalid_expired', reason: 'registration_closed', snapshot: base }
  }
  if (!ticketType) {
    return { validity: 'invalid_removed', reason: 'ticket_type_not_found', snapshot: base }
  }
  if (ticketType.price !== item.unit_price) {
    return { validity: 'invalid_price_changed', reason: 'price_changed', snapshot: base }
  }
  const available = availableQuantity(ticketType)
  if (available !== null && available < item.quantity) {
    return { validity: 'invalid_sold', reason: 'insufficient_stock', snapshot: base }
  }
  return { validity: 'valid', reason: null, snapshot: base }
}

/** 加载账单的活跃条目 */
export async function loadActiveBillItems(billId: string): Promise<BillItemRow[]> {
  const { data, error } = await supabase
    .from('bill_items')
    .select(
      `id, bill_id, item_type, ref_id, variant_id, community_id, seller_id,
       title_snapshot, quantity, status,
       unit_price_text:unit_price::text,
       amount_text:amount::text`
    )
    .eq('bill_id', billId)
    .eq('status', 'active')

  if (error) {
    console.error('[loadActiveBillItems] error:', error)
    return []
  }

  return (data ?? []).map((row) => {
    const r = row as unknown as Record<string, unknown>
    return {
      id: String(r.id),
      bill_id: String(r.bill_id),
      item_type: String(r.item_type) as BillItemType,
      ref_id: String(r.ref_id),
      variant_id: String(r.variant_id),
      community_id: String(r.community_id),
      seller_id: r.seller_id ? String(r.seller_id) : null,
      title_snapshot: String(r.title_snapshot ?? ''),
      unit_price: toText(r.unit_price_text),
      quantity: toNum(r.quantity),
      amount: toText(r.amount_text),
      status: String(r.status),
    }
  })
}

/** 写回有效性结果（validity + validity_checked_at + snapshot） */
async function persistValidity(results: ItemValidityResult[]): Promise<void> {
  const checkedAt = new Date().toISOString()

  for (const r of results) {
    const { error } = await supabase
      .from('bill_items')
      .update({
        validity: r.validity,
        validity_checked_at: checkedAt,
        snapshot: { ...r.snapshot, reason: r.reason, checked_at: checkedAt },
      })
      .eq('id', r.item.id)
    if (error) console.error('[persistValidity] update error:', error)
  }
}

/**
 * 校验并落库账单内所有活跃条目（PRD §13.1 ①）。
 * 返回结果里带 source，供结算分组直接解析收款方，避免重复查库。
 */
export async function checkBillItems(billId: string): Promise<ValidityCheckResult> {
  const items = await loadActiveBillItems(billId)
  if (items.length === 0) return { results: [], invalid: [], allValid: true }

  const sources = await loadItemSources(items)
  const now = new Date()
  const results: ItemValidityResult[] = items.map((item) => {
    const source = sources.get(item.id)!
    const evaluated = evaluateValidity(item, source, now)
    return { item, source, ...evaluated }
  })

  await persistValidity(results)

  const invalid = results.filter((r) => r.validity !== 'valid')
  return { results, invalid, allValid: invalid.length === 0 }
}
