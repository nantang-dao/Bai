import { supabase } from '../services/supabase'

let cachedHasDeletedAt: boolean | null = null

/** 探测 users.deleted_at 是否已迁移 */
export async function hasDeletedAtColumn(): Promise<boolean> {
  if (cachedHasDeletedAt !== null) return cachedHasDeletedAt
  const { error } = await supabase.from('users').select('deleted_at').limit(1)
  cachedHasDeletedAt = !error
  if (!cachedHasDeletedAt) {
    console.warn(
      '[userSoftDelete] users.deleted_at missing — using fallback markers until migration 034 is applied'
    )
  }
  return cachedHasDeletedAt
}

export function isSoftDeletedUser(user: any): boolean {
  if (!user) return false
  if (user.deleted_at) return true
  if (user.name === '已注销用户') return true
  if (typeof user.handle === 'string' && user.handle.startsWith('__deleted__')) return true
  return false
}

/** 软注销更新字段：优先 deleted_at；否则用 name/handle 标记 */
export async function buildSoftDeletePatch(userId: string): Promise<Record<string, any>> {
  const now = new Date().toISOString()
  const patch: Record<string, any> = {
    phone: null,
    email: null,
    semi_id: null,
    phone_verified: false,
    name: '已注销用户',
    handle: `__deleted__${userId.replace(/-/g, '').slice(0, 16)}`,
  }
  if (await hasDeletedAtColumn()) {
    patch.deleted_at = now
  }
  return patch
}

/** 列表查询时排除已注销用户 */
export async function applyActiveUsersFilter(query: any): Promise<any> {
  if (await hasDeletedAtColumn()) {
    return query.is('deleted_at', null)
  }
  return query.neq('name', '已注销用户')
}
