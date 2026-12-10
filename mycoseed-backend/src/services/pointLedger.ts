import { supabase } from './supabase'

export type PointsMode = 'db' | 'chain'

/** 读取社区积分模式；无社区或查不到时返回 null（走旧 Semi 路径） */
export async function getCommunityPointsMode(communityId: string | null | undefined): Promise<PointsMode | null> {
  if (!communityId) return null
  const { data, error } = await supabase
    .from('communities')
    .select('points_mode')
    .eq('id', communityId)
    .maybeSingle()
  if (error) throw error
  const mode = data?.points_mode
  if (mode === 'db' || mode === 'chain') return mode
  return null
}

/** 任务优先 → 社区默认 → null（旧任务/无社区走 Semi 兼容路径） */
export async function resolveTaskPointsMode(params: {
  taskInfoPointsMode?: string | null
  communityId?: string | null
}): Promise<PointsMode | null> {
  const t = params.taskInfoPointsMode
  if (t === 'db' || t === 'chain') return t
  return getCommunityPointsMode(params.communityId)
}

export function currencyForPointsMode(mode: PointsMode | null | undefined): 'PTS' | 'NT' {
  return mode === 'db' ? 'PTS' : 'NT'
}

export async function getMyPoints(communityId: string, userId: string): Promise<number> {
  const { data, error } = await supabase
    .from('point_balances')
    .select('balance')
    .eq('community_id', communityId)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return parseFloat(String(data?.balance ?? 0)) || 0
}

export type OffchainPointRow = {
  communityId: string
  communityName: string
  pointName: string
  balance: number
}

/** 当前用户全平台链下余额（仅 balance > 0） */
export async function listPositiveOffchainPoints(userId: string): Promise<OffchainPointRow[]> {
  const { data, error } = await supabase
    .from('point_balances')
    .select('community_id, balance, communities!inner(id, name, point_name)')
    .eq('user_id', userId)
    .gt('balance', 0)
  if (error) throw error

  const rows: OffchainPointRow[] = []
  for (const row of data || []) {
    const balance = parseFloat(String((row as any).balance ?? 0)) || 0
    if (balance <= 0) continue
    const community = (row as any).communities
    const c = Array.isArray(community) ? community[0] : community
    rows.push({
      communityId: String((row as any).community_id),
      communityName: String(c?.name || '社区'),
      pointName: String(c?.point_name || '积分'),
      balance,
    })
  }
  rows.sort((a, b) => a.communityName.localeCompare(b.communityName, 'zh-CN'))
  return rows
}

/**
 * 任务奖励 Mint 入账（幂等：同一 task_id 的 task_reward 只入一次）
 * @returns credited=true 表示本次新入账；false 表示此前已入过
 */
export async function creditTaskReward(params: {
  communityId: string
  userId: string
  amount: number
  taskId: string
}): Promise<{ credited: boolean; balance: number }> {
  const amount = Number(params.amount)
  if (!Number.isFinite(amount) || amount <= 0) {
    const balance = await getMyPoints(params.communityId, params.userId)
    return { credited: false, balance }
  }

  const { error: insertError } = await supabase.from('point_ledger').insert({
    community_id: params.communityId,
    user_id: params.userId,
    amount: amount.toFixed(2),
    kind: 'task_reward',
    task_id: params.taskId,
    note: 'task approve mint',
  })

  if (insertError) {
    // 唯一约束冲突 = 已入账
    if (insertError.code === '23505' || /duplicate|unique/i.test(insertError.message || '')) {
      const balance = await getMyPoints(params.communityId, params.userId)
      return { credited: false, balance }
    }
    throw insertError
  }

  // 用流水汇总回写余额，避免并发 Mint 丢更新
  const { data: rows, error: sumError } = await supabase
    .from('point_ledger')
    .select('amount')
    .eq('community_id', params.communityId)
    .eq('user_id', params.userId)
  if (sumError) throw sumError
  const next = Number(
    (rows || [])
      .reduce((s, r: any) => s + (parseFloat(String(r.amount)) || 0), 0)
      .toFixed(2)
  )
  const { error: upsertError } = await supabase.from('point_balances').upsert(
    {
      community_id: params.communityId,
      user_id: params.userId,
      balance: next,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'community_id,user_id' }
  )
  if (upsertError) throw upsertError

  return { credited: true, balance: next }
}
