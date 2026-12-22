import { parseUnits } from 'ethers'
import { supabase } from '../supabase'
import { ZERO_UUID } from './constants'
import { getOrCreateCurrentBill, loadCommunityTokenSettings, recalcBillTotal } from './bills'
import { logPaymentEvent } from './events'

// ===============================================================
// 任务赏金托管（PRD §5.4、§14、附录 B）
//
// 资金流（托管式）：
//   发布者付 → 合约锁定（escrow_in，走 SEMI 锚点）
//   发布者验收通过 → 合约放款给领取人净额（payout，合约内部转账，靠 Payout 事件对账）
//   未验收/未领取部分 → 按剩余托管余额退回发布者（refund，靠 Refund 事件对账）
//
// ★ 本期（P7）合约部署与链上分账执行不在范围内（PRD §2.2）：这里只落「结构」——
//   生成 payout / refund split（status=created，等待合约执行与事件对账）。
// ★ 金额一律走字符串 / BigInt，禁止 Number 参与换算（PRD §11.5）。
// ===============================================================

/**
 * 任务行的终结状态：只有这两种才算「已了结」。
 * 其余（unclaimed / claimed / unsubmit / submitted …）都视为流程中 → 赏金池不能结算。
 */
const TERMINAL_TASK_ROW_STATUSES = ['completed', 'rejected']

export interface EscrowActionResult {
  ok: boolean
  reason?: string
  splitId?: string
  amount?: string
}

interface TaskRowForEscrow {
  id: string
  task_info_id: string
  claimer_id: string | null
  reward: string
  status: string
  transferred_at: string | null
}

interface TaskInfoEscrow {
  id: string
  creator_id: string
  escrow_status: string
  escrow_amount: string | null
  escrow_payment_order_id: string | null
}

interface EscrowOrder {
  id: string
  chain_id: number
  token_address: string
  decimals: number
}

/** 收款人钱包地址：优先 user_wallet_bindings（§11.3），回落 users.evm_chain_address */
async function resolveWalletAddress(userId: string, chainId: number): Promise<string> {
  const { data: binding } = await supabase
    .from('user_wallet_bindings')
    .select('payer_address')
    .eq('user_id', userId)
    .eq('chain_id', chainId)
    .limit(1)
    .maybeSingle()
  if (binding?.payer_address) return String(binding.payer_address)

  const { data: user } = await supabase
    .from('users')
    .select('evm_chain_address')
    .eq('id', userId)
    .maybeSingle()
  return user?.evm_chain_address ? String(user.evm_chain_address) : ''
}

/**
 * 发布者把整池赏金加入购物车（PRD §13.1 第 2 步）。
 * item_type=task_escrow，ref_id=task_info.id（托管单元），variant_id=零 UUID（§7.4）。
 * 仅当社区已开启账单系统且为 escrow_split 时调用（调用方判定）。
 */
export async function addTaskEscrowToCart(
  communityId: string,
  publisherId: string,
  taskInfoId: string,
  totalReward: number
): Promise<{ billId: string; itemId: string } | null> {
  const token = await loadCommunityTokenSettings(communityId)
  if (!token) return null

  const amount = parseUnits(String(totalReward), token.decimals).toString()

  const { data: taskInfo } = await supabase
    .from('task_info')
    .select('id, title, community_id, escrow_status')
    .eq('id', taskInfoId)
    .maybeSingle()
  if (!taskInfo) return null
  if (String(taskInfo.community_id) !== communityId) return null
  if (String(taskInfo.escrow_status ?? 'none') !== 'none') return null

  const bill = await getOrCreateCurrentBill(communityId, publisherId)

  const { data: existing } = await supabase
    .from('bill_items')
    .select('id')
    .eq('bill_id', bill.id)
    .eq('item_type', 'task_escrow')
    .eq('ref_id', taskInfoId)
    .eq('variant_id', ZERO_UUID)
    .maybeSingle()

  const payload = {
    unit_price: amount,
    amount,
    title_snapshot: `${taskInfo.title ?? '任务'}（赏金托管）`,
    quantity: 1,
    seller_id: null,
    validity: 'valid',
    status: 'active',
  }

  if (existing?.id) {
    const { error } = await supabase.from('bill_items').update(payload).eq('id', existing.id)
    if (error) return null
    await recalcBillTotal(bill.id)
    return { billId: bill.id, itemId: String(existing.id) }
  }

  const { data: created, error } = await supabase
    .from('bill_items')
    .insert({
      bill_id: bill.id,
      item_type: 'task_escrow',
      ref_id: taskInfoId,
      variant_id: ZERO_UUID,
      community_id: communityId,
      ...payload,
    })
    .select('id')
    .single()

  if (error || !created) return null
  await recalcBillTotal(bill.id)
  return { billId: bill.id, itemId: String(created.id) }
}

/**
 * 在托管支付单下建一笔合约内部转账单元（payout / refund）。
 * 幂等由调用方的原子认领保证（payout 认领任务行 / refund 认领赏金池状态），
 * 此处不做「同 role 同金额同收款方」去重 —— 否则同一领取人的两行会漏放款。
 */
async function createEscrowSplit(
  order: EscrowOrder,
  role: 'payout' | 'refund',
  toAddress: string,
  amount: string
): Promise<string | null> {
  const { data: created, error } = await supabase
    .from('payment_splits')
    .insert({
      payment_order_id: order.id,
      role,
      to_address: toAddress,
      amount,
      chain_id: order.chain_id,
      token_address: order.token_address,
      decimals: order.decimals,
      // 合约内部转账：等待合约执行，由 Payout / Refund 事件对账推进
      status: 'created',
    })
    .select('id')
    .single()

  if (error || !created) {
    console.error('[createEscrowSplit] insert error:', error)
    return null
  }
  return String(created.id)
}

async function loadTaskInfoEscrow(taskInfoId: string): Promise<TaskInfoEscrow | null> {
  const { data } = await supabase
    .from('task_info')
    .select('id, creator_id, escrow_status, escrow_amount_text:escrow_amount::text, escrow_payment_order_id')
    .eq('id', taskInfoId)
    .maybeSingle()
  if (!data) return null
  const row = data as unknown as Record<string, unknown>
  return {
    id: String(row.id),
    creator_id: String(row.creator_id ?? ''),
    escrow_status: String(row.escrow_status ?? 'none'),
    escrow_amount: row.escrow_amount_text == null ? null : String(row.escrow_amount_text),
    escrow_payment_order_id: row.escrow_payment_order_id ? String(row.escrow_payment_order_id) : null,
  }
}

async function loadEscrowOrder(orderId: string): Promise<EscrowOrder | null> {
  const { data } = await supabase
    .from('payment_orders')
    .select('id, chain_id, token_address, decimals')
    .eq('id', orderId)
    .maybeSingle()
  if (!data) return null
  return {
    id: String(data.id),
    chain_id: Number(data.chain_id),
    token_address: String(data.token_address),
    decimals: Number(data.decimals),
  }
}

/** 该托管支付单已发起的 payout 净额合计（不含 cancelled） */
async function sumSplits(orderId: string, role: 'payout' | 'refund'): Promise<bigint> {
  const { data } = await supabase
    .from('payment_splits')
    .select('amount_text:amount::text')
    .eq('payment_order_id', orderId)
    .eq('role', role)
    .neq('status', 'cancelled')

  return (data ?? []).reduce(
    (sum, row) => sum + BigInt(String((row as unknown as { amount_text: string }).amount_text ?? '0')),
    0n
  )
}

/** 该托管支付单已计提费用净额（accrual − reversal，PRD §6.4） */
async function sumFeeAccruals(orderId: string): Promise<bigint> {
  const { data } = await supabase
    .from('fee_accruals')
    .select('kind, amount_text:amount::text')
    .eq('payment_order_id', orderId)

  let total = 0n
  for (const row of data ?? []) {
    const r = row as unknown as { kind: string; amount_text: string }
    const amount = BigInt(String(r.amount_text ?? '0'))
    total += r.kind === 'reversal' ? -amount : amount
  }
  return total
}

/**
 * 验收通过 → 发起放款（PRD §5.4 任务行）。
 * 领取人净得 = 该任务行标价（payer_gross_up 下费用由发布者额外承担）。
 * 幂等：已放款的任务行（transferred_at 非空）不重复放款。
 */
export async function releaseTaskEscrowForRow(
  taskRowId: string,
  actorId: string | null
): Promise<EscrowActionResult> {
  const { data: row } = await supabase
    .from('tasks')
    .select('id, task_info_id, claimer_id, reward_text:reward::text, status, transferred_at')
    .eq('id', taskRowId)
    .maybeSingle()
  if (!row) return { ok: false, reason: 'task_row_not_found' }

  const taskRow = row as unknown as TaskRowForEscrow
  if (taskRow.transferred_at) return { ok: false, reason: 'already_released' }
  if (!taskRow.claimer_id) return { ok: false, reason: 'no_claimer' }

  const info = await loadTaskInfoEscrow(taskRow.task_info_id)
  if (!info) return { ok: false, reason: 'task_info_not_found' }
  if (info.escrow_status !== 'funded' || !info.escrow_payment_order_id) {
    // 未托管（历史任务 / 社区未启用托管）：不产生 payout，交由旧流程兜底
    return { ok: false, reason: 'escrow_not_funded' }
  }

  const order = await loadEscrowOrder(info.escrow_payment_order_id)
  if (!order) return { ok: false, reason: 'escrow_order_not_found' }

  const toAddress = await resolveWalletAddress(taskRow.claimer_id, order.chain_id)
  if (!toAddress) return { ok: false, reason: 'claimer_wallet_missing' }

  const net = parseUnits(String(taskRow.reward ?? '0'), order.decimals).toString()

  // 原子认领该任务行（transferred_at 复用为「放款已发起时间」，§14 移除人工标记后由系统写入）
  const now = new Date().toISOString()
  const { data: claimed, error: claimError } = await supabase
    .from('tasks')
    .update({ transferred_at: now })
    .eq('id', taskRowId)
    .is('transferred_at', null)
    .select('id')
  if (claimError) return { ok: false, reason: 'claim_failed' }
  if (!claimed?.length) return { ok: false, reason: 'already_released' }

  const splitId = await createEscrowSplit(order, 'payout', toAddress, net)
  if (!splitId) {
    // 放款未建成功 → 归还认领，允许重试
    await supabase.from('tasks').update({ transferred_at: null }).eq('id', taskRowId)
    return { ok: false, reason: 'split_create_failed' }
  }

  await logPaymentEvent({
    entityType: 'payment_split',
    entityId: splitId,
    eventType: 'escrow_payout_created',
    toStatus: 'created',
    actorType: actorId ? 'user' : 'system',
    actorId,
    payload: { taskRowId, taskInfoId: info.id, to: toAddress, amount: net },
  })

  await finalizeTaskEscrow(info.id, actorId)
  return { ok: true, splitId, amount: net }
}

/**
 * 赏金池结算（PRD §5.4「未完全发放部分按比例返还给发布者」）。
 * 所有任务行都已终结后：剩余托管余额（escrow_amount − 已放款 − 已计提费用）
 * 退回发布者；随后把 escrow_status 推进到 released / refunded。
 */
export async function finalizeTaskEscrow(
  taskInfoId: string,
  actorId: string | null
): Promise<EscrowActionResult> {
  const info = await loadTaskInfoEscrow(taskInfoId)
  if (!info) return { ok: false, reason: 'task_info_not_found' }
  if (info.escrow_status !== 'funded' || !info.escrow_payment_order_id || !info.escrow_amount) {
    return { ok: false, reason: 'escrow_not_funded' }
  }

  const { data: allRows } = await supabase
    .from('tasks')
    .select('id, status')
    .eq('task_info_id', taskInfoId)
  if ((allRows ?? []).length === 0) return { ok: false, reason: 'no_task_rows' }

  const stillOpen = (allRows ?? []).some(
    (r) => !TERMINAL_TASK_ROW_STATUSES.includes(String((r as { status: string }).status))
  )
  if (stillOpen) return { ok: false, reason: 'rows_still_open' }

  const order = await loadEscrowOrder(info.escrow_payment_order_id)
  if (!order) return { ok: false, reason: 'escrow_order_not_found' }

  const paidOut = await sumSplits(order.id, 'payout')
  const fees = await sumFeeAccruals(order.id)
  const remaining = BigInt(info.escrow_amount) - paidOut - fees

  const now = new Date().toISOString()
  const nextStatus = paidOut > 0n ? 'released' : 'refunded'

  // 原子认领赏金池（funded → released/refunded），保证并发下只结算一次
  const patch: Record<string, unknown> = { escrow_status: nextStatus }
  if (nextStatus === 'released') patch.escrow_released_at = now
  else patch.escrow_refunded_at = now

  const { data: claimed, error: claimError } = await supabase
    .from('task_info')
    .update(patch)
    .eq('id', taskInfoId)
    .eq('escrow_status', 'funded')
    .select('id')
  if (claimError) return { ok: false, reason: 'claim_failed' }
  if (!claimed?.length) return { ok: false, reason: 'already_finalized' }

  let refundSplitId: string | undefined
  if (remaining > 0n) {
    const publisherAddress = await resolveWalletAddress(info.creator_id, order.chain_id)
    if (publisherAddress) {
      const splitId = await createEscrowSplit(order, 'refund', publisherAddress, remaining.toString())
      if (splitId) {
        refundSplitId = splitId
        await logPaymentEvent({
          entityType: 'payment_split',
          entityId: splitId,
          eventType: 'escrow_refund_created',
          toStatus: 'created',
          actorType: actorId ? 'user' : 'system',
          actorId,
          payload: { taskInfoId, to: publisherAddress, amount: remaining.toString() },
        })
      } else {
        console.error('[finalizeTaskEscrow] 退款 split 创建失败，需人工补建:', taskInfoId, remaining.toString())
      }
    } else {
      console.error('[finalizeTaskEscrow] 发布者钱包缺失，退款 split 未建:', info.creator_id)
    }
  }

  await logPaymentEvent({
    entityType: 'payment_order',
    entityId: info.escrow_payment_order_id,
    eventType: 'escrow_finalized',
    fromStatus: 'funded',
    toStatus: nextStatus,
    actorType: actorId ? 'user' : 'system',
    actorId,
    payload: {
      escrowAmount: info.escrow_amount,
      paidOut: paidOut.toString(),
      fees: fees.toString(),
      refund: remaining > 0n ? remaining.toString() : '0',
      refundSplitId: refundSplitId ?? null,
    },
  })

  return { ok: true, splitId: refundSplitId, amount: remaining > 0n ? remaining.toString() : '0' }
}


