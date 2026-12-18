import { Response } from 'express'
import { supabase } from '../services/supabase'
import { AuthRequest } from '../middleware/auth'
import { verifyPaymentSplit } from '../services/billing/verifyPaymentSplit'
import { logPaymentEvent } from '../services/billing/events'

// ===============================================================
// 费率 / 代币 / 异常队列（PRD §6.2、§8、§12.6、§12.9、§15）
//
// 费率与代币配置：仅社区总管理员（路由层 requireSuperAdmin）。
// token_whitelist / 异常队列：仅平台超管（路由层 requireSystemAdmin）。
// ===============================================================

const COMMUNITY_FEE_CAP_BPS = 2000

function handleError(res: Response, error: unknown, tag: string): void {
  console.error(`[billingAdmin] ${tag} error:`, error)
  res.status(500).json({ error: (error as Error)?.message || '服务器内部错误' })
}

function unauthorized(res: Response): void {
  res.status(401).json({ error: '未授权' })
}

/** 解析并校验社区费率（基点，0..2000，整数） */
function parseBps(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null
  const n = Number(value)
  if (!Number.isFinite(n)) return null
  const int = Math.trunc(n)
  if (int < 0 || int > COMMUNITY_FEE_CAP_BPS) return null
  return int
}

interface CommunityFeeRow {
  enabled: boolean
  marketplace_rate_bps: number
  event_rate_bps: number
  task_rate_bps: number
  payout_address: string
  updated_at?: string
}

const DEFAULT_FEE_ROW: CommunityFeeRow = {
  enabled: false,
  marketplace_rate_bps: 0,
  event_rate_bps: 0,
  task_rate_bps: 0,
  payout_address: '',
}

// ---------------------------------------------------------------
// 社区抽成设置（仅总管理员）
// ---------------------------------------------------------------

export const getFeeSettings = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const communityId = String(req.params.id)

    const { data: community } = await supabase
      .from('community_fee_settings')
      .select('enabled, marketplace_rate_bps, event_rate_bps, task_rate_bps, payout_address, updated_at')
      .eq('community_id', communityId)
      .maybeSingle()

    // 平台费率只读回显（平台费前端不展示设置项，但金额明细需要；§6.2）
    const { data: platform } = await supabase
      .from('platform_fee_settings')
      .select('marketplace_rate_bps, event_rate_bps, task_rate_bps, payout_address')
      .eq('id', 1)
      .maybeSingle()

    res.json({
      communityId,
      capBps: COMMUNITY_FEE_CAP_BPS,
      community: (community as unknown as CommunityFeeRow) ?? DEFAULT_FEE_ROW,
      platform: platform ?? { marketplace_rate_bps: 0, event_rate_bps: 0, task_rate_bps: 0, payout_address: '' },
    })
  } catch (error) {
    handleError(res, error, 'getFeeSettings')
  }
}

export const updateFeeSettings = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user
    if (!user) return unauthorized(res)

    const communityId = String(req.params.id)
    const body = (req.body ?? {}) as Record<string, unknown>

    const { data: existing } = await supabase
      .from('community_fee_settings')
      .select('enabled, marketplace_rate_bps, event_rate_bps, task_rate_bps, payout_address')
      .eq('community_id', communityId)
      .maybeSingle()

    const current = (existing as unknown as CommunityFeeRow) ?? DEFAULT_FEE_ROW

    const marketplace = parseBps(body.marketplaceRateBps)
    const event = parseBps(body.eventRateBps)
    const task = parseBps(body.taskRateBps)

    if (body.marketplaceRateBps !== undefined && marketplace === null) {
      res.status(400).json({ error: `商城费率必须为 0~${COMMUNITY_FEE_CAP_BPS} 的整数（基点）` })
      return
    }
    if (body.eventRateBps !== undefined && event === null) {
      res.status(400).json({ error: `活动费率必须为 0~${COMMUNITY_FEE_CAP_BPS} 的整数（基点）` })
      return
    }
    if (body.taskRateBps !== undefined && task === null) {
      res.status(400).json({ error: `任务费率必须为 0~${COMMUNITY_FEE_CAP_BPS} 的整数（基点）` })
      return
    }

    const next: CommunityFeeRow = {
      enabled: typeof body.enabled === 'boolean' ? body.enabled : current.enabled,
      marketplace_rate_bps: marketplace ?? current.marketplace_rate_bps,
      event_rate_bps: event ?? current.event_rate_bps,
      task_rate_bps: task ?? current.task_rate_bps,
      payout_address:
        typeof body.payoutAddress === 'string' ? body.payoutAddress.trim() : current.payout_address,
    }

    const { error } = await supabase
      .from('community_fee_settings')
      .upsert({ community_id: communityId, ...next }, { onConflict: 'community_id' })
    if (error) {
      res.status(500).json({ error: '保存费率设置失败' })
      return
    }

    // 审计：仅记录实际发生变化的类目（不设修改频率限制，PRD §6.2）
    const scopes: Array<{ scope: 'marketplace' | 'event' | 'task'; oldRate: number; newRate: number }> = [
      { scope: 'marketplace', oldRate: current.marketplace_rate_bps, newRate: next.marketplace_rate_bps },
      { scope: 'event', oldRate: current.event_rate_bps, newRate: next.event_rate_bps },
      { scope: 'task', oldRate: current.task_rate_bps, newRate: next.task_rate_bps },
    ]
    const changes = scopes.filter((s) => s.oldRate !== s.newRate)
    if (changes.length > 0) {
      await supabase.from('community_fee_rate_changes').insert(
        changes.map((s) => ({
          community_id: communityId,
          scope: s.scope,
          old_rate_bps: s.oldRate,
          new_rate_bps: s.newRate,
          changed_by: user.id,
        }))
      )
    }

    res.json({ ok: true, community: next })
  } catch (error) {
    handleError(res, error, 'updateFeeSettings')
  }
}

export const getFeeRateChanges = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const communityId = String(req.params.id)
    const limit = Math.min(Math.max(Number(req.query.limit ?? 50) || 50, 1), 200)

    const { data } = await supabase
      .from('community_fee_rate_changes')
      .select('id, scope, old_rate_bps, new_rate_bps, changed_by, created_at')
      .eq('community_id', communityId)
      .order('created_at', { ascending: false })
      .limit(limit)

    res.json({ changes: data ?? [] })
  } catch (error) {
    handleError(res, error, 'getFeeRateChanges')
  }
}

// ---------------------------------------------------------------
// 社区代币配置（仅总管理员；校验白名单）
// ---------------------------------------------------------------

export const updateTokenSettings = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const communityId = String(req.params.id)
    const body = (req.body ?? {}) as { chainId?: number; tokenAddress?: string }

    const chainId = Number(body.chainId)
    const tokenAddress = String(body.tokenAddress ?? '').trim().toLowerCase()

    if (!Number.isFinite(chainId) || !tokenAddress) {
      res.status(400).json({ error: '缺少 chainId 或 tokenAddress' })
      return
    }

    const { data: whitelisted } = await supabase
      .from('token_whitelist')
      .select('chain_id, token_address, symbol, decimals, enabled')
      .eq('chain_id', chainId)
      .eq('token_address', tokenAddress)
      .maybeSingle()

    if (!whitelisted || !whitelisted.enabled) {
      res.status(400).json({ error: '该代币不在白名单内或未启用', code: 'token_not_whitelisted' })
      return
    }

    const { error } = await supabase.from('community_token_settings').upsert(
      {
        community_id: communityId,
        chain_id: Number(whitelisted.chain_id),
        token_address: String(whitelisted.token_address),
        token_symbol: String(whitelisted.symbol ?? ''),
        decimals: Number(whitelisted.decimals),
      },
      { onConflict: 'community_id' }
    )
    if (error) {
      res.status(500).json({ error: '保存代币设置失败' })
      return
    }

    res.json({
      ok: true,
      tokenSettings: {
        communityId,
        chain_id: Number(whitelisted.chain_id),
        token_address: String(whitelisted.token_address),
        token_symbol: String(whitelisted.symbol ?? ''),
        decimals: Number(whitelisted.decimals),
      },
    })
  } catch (error) {
    handleError(res, error, 'updateTokenSettings')
  }
}

// ---------------------------------------------------------------
// 代币白名单（仅平台超管）
// ---------------------------------------------------------------

export const getTokenWhitelist = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { data } = await supabase
      .from('token_whitelist')
      .select('chain_id, token_address, symbol, decimals, enabled, created_at, updated_at')
      .order('chain_id', { ascending: true })
    res.json({ tokens: data ?? [] })
  } catch (error) {
    handleError(res, error, 'getTokenWhitelist')
  }
}

export const updateTokenWhitelist = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = (req.body ?? {}) as {
      chainId?: number
      tokenAddress?: string
      symbol?: string
      decimals?: number
      enabled?: boolean
    }

    const chainId = Number(body.chainId)
    const tokenAddress = String(body.tokenAddress ?? '').trim().toLowerCase()
    const decimals = Number(body.decimals)

    if (!Number.isFinite(chainId) || !tokenAddress) {
      res.status(400).json({ error: '缺少 chainId 或 tokenAddress' })
      return
    }
    if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) {
      res.status(400).json({ error: 'decimals 必须为 0~36 的整数' })
      return
    }

    const { error } = await supabase.from('token_whitelist').upsert(
      {
        chain_id: chainId,
        token_address: tokenAddress,
        symbol: String(body.symbol ?? ''),
        decimals,
        enabled: typeof body.enabled === 'boolean' ? body.enabled : true,
      },
      { onConflict: 'chain_id,token_address' }
    )
    if (error) {
      res.status(500).json({ error: '保存代币白名单失败' })
      return
    }

    res.json({ ok: true })
  } catch (error) {
    handleError(res, error, 'updateTokenWhitelist')
  }
}

// ---------------------------------------------------------------
// 异常队列（仅平台超管，PRD §12.9）
// ---------------------------------------------------------------

export const listAnomalies = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const status = String(req.query.status ?? 'open')
    const limit = Math.min(Math.max(Number(req.query.limit ?? 50) || 50, 1), 200)

    let query = supabase
      .from('payment_anomalies')
      .select('id, entity_type, entity_id, reason, severity, detail, status, resolved_by, resolved_at, resolution_note, created_at')
      .order('created_at', { ascending: false })
      .limit(limit)

    if (['open', 'resolved', 'ignored'].includes(status)) query = query.eq('status', status)

    const { data } = await query
    res.json({ anomalies: data ?? [] })
  } catch (error) {
    handleError(res, error, 'listAnomalies')
  }
}

export const reverifySplit = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user
    if (!user) return unauthorized(res)

    const splitId = String(req.params.id)
    const result = await verifyPaymentSplit(splitId)

    await logPaymentEvent({
      entityType: 'payment_split',
      entityId: splitId,
      eventType: 'manual_reverify',
      actorType: 'admin',
      actorId: user.id,
      payload: { status: result.status, reason: result.reason ?? null },
    })

    res.json({ ok: true, result })
  } catch (error) {
    if ((error as Error)?.message?.includes('不存在')) {
      res.status(404).json({ error: '链上转账单元不存在', code: 'split_not_found' })
      return
    }
    handleError(res, error, 'reverifySplit')
  }
}
