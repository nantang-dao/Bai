import { supabase } from '../supabase'
import type { BillItemType } from './validity'

// ===============================================================
// 通用预占引擎（PRD §7.2）：包装 038 的原子 SQL 函数
//
// 预占/释放/确认必须走 SQL 函数（行锁 + 条件更新），否则并发结算会超卖。
// 本模块只负责参数组织与结果解析，不做任何数量运算。
// ===============================================================

/** 结算预占 TTL（分钟）；PRD 未固定数值，运营可通过环境变量调整 */
export const RESERVATION_TTL_MINUTES = Number(process.env.BILLING_RESERVATION_TTL_MINUTES ?? 30)

export interface ReservationResult {
  ok: boolean
  reason?: string
  reservationId?: string
  idempotent?: boolean
  quantity?: number
  available?: number
}

function parse(data: unknown): ReservationResult {
  if (!data || typeof data !== 'object') return { ok: false, reason: 'empty_response' }
  const r = data as Record<string, unknown>
  return {
    ok: r.ok === true,
    reason: r.reason ? String(r.reason) : undefined,
    reservationId: r.reservation_id ? String(r.reservation_id) : undefined,
    idempotent: r.idempotent === true,
    quantity: r.quantity === undefined ? undefined : Number(r.quantity),
    available: r.available === undefined ? undefined : Number(r.available),
  }
}

/** 结算时原子预占（幂等：同条目重复调用不重复扣减） */
export async function reserveItem(
  billItemId: string,
  itemType: BillItemType,
  variantId: string,
  quantity: number,
  expiresAt: string | null
): Promise<ReservationResult> {
  const { data, error } = await supabase.rpc('reserve_inventory', {
    p_bill_item_id: billItemId,
    p_item_type: itemType,
    p_variant_id: variantId,
    p_quantity: quantity,
    p_expires_at: expiresAt,
  })
  if (error) {
    console.error('[reserveItem] rpc error:', error)
    return { ok: false, reason: 'rpc_error' }
  }
  return parse(data)
}

/** 释放预占：挂车/取消 → released；TTL 到期 → expired */
export async function releaseItem(
  billItemId: string,
  newStatus: 'released' | 'expired' = 'released'
): Promise<ReservationResult> {
  const { data, error } = await supabase.rpc('release_reservation', {
    p_bill_item_id: billItemId,
    p_new_status: newStatus,
  })
  if (error) {
    console.error('[releaseItem] rpc error:', error)
    return { ok: false, reason: 'rpc_error' }
  }
  return parse(data)
}

/** 付款 confirmed → 预占转已售（reserved_count-- / sold_count++，原子幂等） */
export async function confirmItem(billItemId: string): Promise<ReservationResult> {
  const { data, error } = await supabase.rpc('confirm_reservation', {
    p_bill_item_id: billItemId,
  })
  if (error) {
    console.error('[confirmItem] rpc error:', error)
    return { ok: false, reason: 'rpc_error' }
  }
  return parse(data)
}

/** 延长预占（已 detected 时避免 TTL 误释放，PRD §13.2） */
export async function extendItem(billItemId: string, expiresAt: string): Promise<ReservationResult> {
  const { data, error } = await supabase.rpc('extend_reservation', {
    p_bill_item_id: billItemId,
    p_expires_at: expiresAt,
  })
  if (error) {
    console.error('[extendItem] rpc error:', error)
    return { ok: false, reason: 'rpc_error' }
  }
  return parse(data)
}

export interface ExpireResult {
  ok: boolean
  released: number
  extended: number
}

/** 定时回收过期预占；已 detected 的改为续期（P5 接调度） */
export async function expireStaleReservations(limit = 200): Promise<ExpireResult> {
  const { data, error } = await supabase.rpc('expire_stale_reservations', { p_limit: limit })
  if (error) {
    console.error('[expireStaleReservations] rpc error:', error)
    return { ok: false, released: 0, extended: 0 }
  }
  const r = (data ?? {}) as Record<string, unknown>
  return { ok: r.ok === true, released: Number(r.released ?? 0), extended: Number(r.extended ?? 0) }
}

export interface HoldBillResult {
  ok: boolean
  released: number
  releasedItems: number
  remainingActiveOrders: number
}

/** 挂车：释放预占、作废在途支付单与 split、账单回 open（PRD §15） */
export async function holdBill(billId: string): Promise<HoldBillResult> {
  const { data, error } = await supabase.rpc('hold_bill', { p_bill_id: billId })
  if (error) {
    console.error('[holdBill] rpc error:', error)
    return { ok: false, released: 0, releasedItems: 0, remainingActiveOrders: 0 }
  }
  const r = (data ?? {}) as Record<string, unknown>
  return {
    ok: r.ok === true,
    released: Number(r.released ?? 0),
    releasedItems: Number(r.released_items ?? 0),
    remainingActiveOrders: Number(r.remaining_active_orders ?? 0),
  }
}

/** 结算 TTL 到期时间（ISO 字符串，可直接写入 expires_at） */
export function reservationExpiry(from: Date = new Date()): string {
  return new Date(from.getTime() + RESERVATION_TTL_MINUTES * 60 * 1000).toISOString()
}
