import { supabase } from './supabase'

export type PublishScope = 'admins' | 'everyone' | 'custom'
export type PublishKind = 'task' | 'event'

export interface PublishPermissionConfig {
    taskScope: PublishScope
    eventScope: PublishScope
    taskUserIds: string[]
    eventUserIds: string[]
}

/** 默认值：任务=所有人；活动=仅管理员（与历史行为一致） */
export const DEFAULT_PUBLISH_PERMISSIONS: PublishPermissionConfig = {
    taskScope: 'everyone',
    eventScope: 'admins',
    taskUserIds: [],
    eventUserIds: [],
}

function normalizeScope(value: any, fallback: PublishScope): PublishScope {
    return value === 'admins' || value === 'everyone' || value === 'custom' ? value : fallback
}

function normalizeIds(value: any): string[] {
    if (!Array.isArray(value)) return []
    return [...new Set(value.filter((v: any) => typeof v === 'string' && v.trim()).map((v: string) => v.trim()))]
}

/** 读取社区发布权限配置；表未迁移/未配置时返回默认值 */
export async function getPublishPermissionConfig(communityId: string): Promise<PublishPermissionConfig> {
    const { data, error } = await supabase
        .from('community_publish_permissions')
        .select('task_scope, event_scope, task_user_ids, event_user_ids')
        .eq('community_id', communityId)
        .maybeSingle()
    if (error || !data) return { ...DEFAULT_PUBLISH_PERMISSIONS }
    return {
        taskScope: normalizeScope(data.task_scope, DEFAULT_PUBLISH_PERMISSIONS.taskScope),
        eventScope: normalizeScope(data.event_scope, DEFAULT_PUBLISH_PERMISSIONS.eventScope),
        taskUserIds: normalizeIds(data.task_user_ids),
        eventUserIds: normalizeIds(data.event_user_ids),
    }
}

export function canPublishWithConfig(
    config: PublishPermissionConfig,
    kind: PublishKind,
    role: 'member' | 'sub_admin' | 'super_admin' | null,
    userId: string
): boolean {
    if (!role) return false
    const scope = kind === 'task' ? config.taskScope : config.eventScope
    if (scope === 'everyone') return true
    const isAdmin = role === 'super_admin' || role === 'sub_admin'
    if (scope === 'admins') return isAdmin
    // custom：管理员始终保留发布能力，另外包含指定成员
    const ids = kind === 'task' ? config.taskUserIds : config.eventUserIds
    return isAdmin || ids.includes(userId)
}

/** 校验某用户在某社区能否发布任务/活动；同时返回是否为社区成员 */
export async function checkPublishPermission(
    communityId: string,
    userId: string,
    kind: PublishKind
): Promise<{ isMember: boolean; allowed: boolean }> {
    const { data } = await supabase
        .from('community_members')
        .select('role')
        .eq('community_id', communityId)
        .eq('user_id', userId)
        .maybeSingle()
    const role = (data?.role as 'member' | 'sub_admin' | 'super_admin' | undefined) || null
    if (!role) return { isMember: false, allowed: false }
    const config = await getPublishPermissionConfig(communityId)
    return { isMember: true, allowed: canPublishWithConfig(config, kind, role, userId) }
}

/** 保存发布权限配置（仅传合法成员 id，scope 非法时回退默认值） */
export async function savePublishPermissionConfig(
    communityId: string,
    input: Partial<PublishPermissionConfig>
): Promise<PublishPermissionConfig> {
    const config: PublishPermissionConfig = {
        taskScope: normalizeScope(input.taskScope, DEFAULT_PUBLISH_PERMISSIONS.taskScope),
        eventScope: normalizeScope(input.eventScope, DEFAULT_PUBLISH_PERMISSIONS.eventScope),
        taskUserIds: normalizeIds(input.taskUserIds),
        eventUserIds: normalizeIds(input.eventUserIds),
    }
    const { error } = await supabase
        .from('community_publish_permissions')
        .upsert(
            {
                community_id: communityId,
                task_scope: config.taskScope,
                event_scope: config.eventScope,
                task_user_ids: config.taskUserIds,
                event_user_ids: config.eventUserIds,
                updated_at: new Date().toISOString(),
            },
            { onConflict: 'community_id' }
        )
    if (error) throw error
    return config
}
