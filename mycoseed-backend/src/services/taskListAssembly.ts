import { supabase } from './supabase'
import {
  type TaskRow,
  type TaskWithRelations,
  buildGroupedPlazaTasks,
  buildFlatProfileTasks,
  TASK_ROW_SELECT,
} from './taskListAssemblyPure'

export {
  TASK_ROW_SELECT,
  type TaskRow,
  type TaskWithRelations,
  buildGroupedPlazaTasks,
  buildFlatProfileTasks,
} from './taskListAssemblyPure'

/** 批量加载 task_info / tags / timeline / proof / users，组装带关联数据的任务行 */
export async function enrichTaskRows(tasksData: TaskRow[]): Promise<{
  tasksWithInfo: TaskWithRelations[]
  taskTagsMap: Record<string, { id: string; name: string; colorHex: string }[]>
}> {
  if (!tasksData.length) {
    return { tasksWithInfo: [], taskTagsMap: {} }
  }

  const taskInfoIds = [...new Set(tasksData.filter(t => t.task_info_id).map(t => t.task_info_id))]
  const taskIds = tasksData.map(t => t.id)

  const creatorIdsFromTasks = [...new Set(tasksData.filter(t => t.creator_id).map(t => t.creator_id!))]
  const claimerIds = [...new Set(tasksData.filter(t => t.claimer_id).map(t => t.claimer_id!))]
  const initialUserIds = [...new Set([...creatorIdsFromTasks, ...claimerIds])]

  // 独立查询并行执行，避免多次串行 DB 往返
  const [taskInfosRes, tagLinksRes, timelinesRes, proofsRes, usersRes] = await Promise.all([
    taskInfoIds.length > 0
      ? supabase.from('task_info').select('*').in('id', taskInfoIds)
      : Promise.resolve({ data: null as any }),
    taskInfoIds.length > 0
      ? supabase
          .from('task_info_tags')
          .select('task_info_id, tag_id, community_task_tags ( id, name, color_hex )')
          .in('task_info_id', taskInfoIds)
      : Promise.resolve({ data: null as any }),
    taskIds.length > 0
      ? supabase.from('task_timelines').select('task_id, timeline').in('task_id', taskIds)
      : Promise.resolve({ data: null as any }),
    taskIds.length > 0
      ? supabase
          .from('task_proofs')
          .select('task_id, proof, reject_reason, reject_option, discount, discount_reason')
          .in('task_id', taskIds)
      : Promise.resolve({ data: null as any }),
    initialUserIds.length > 0
      ? supabase.from('users').select('id, name, avatar').in('id', initialUserIds)
      : Promise.resolve({ data: null as any }),
  ])

  let taskInfoMap: Record<string, any> = {}
  const taskInfosData = taskInfosRes.data
  if (taskInfosData) {
    taskInfoMap = taskInfosData.reduce((acc: Record<string, any>, info: any) => {
      acc[info.id] = info
      return acc
    }, {} as Record<string, any>)
  }

  let taskTagsMap: Record<string, { id: string; name: string; colorHex: string }[]> = {}
  const tagLinks = tagLinksRes.data
  if (tagLinks && tagLinks.length > 0) {
    for (const link of tagLinks as any[]) {
      const t = link.community_task_tags
      if (!t) continue
      if (!taskTagsMap[link.task_info_id]) taskTagsMap[link.task_info_id] = []
      taskTagsMap[link.task_info_id].push({ id: t.id, name: t.name, colorHex: t.color_hex })
    }
  }

  let timelinesMap: Record<string, any> = {}
  const timelinesData = timelinesRes.data
  if (timelinesData) {
    timelinesMap = timelinesData.reduce((acc: Record<string, any>, t: any) => {
      acc[t.task_id] = t
      return acc
    }, {} as Record<string, any>)
  }

  let proofsMap: Record<string, any> = {}
  const proofsData = proofsRes.data
  if (proofsData) {
    proofsMap = proofsData.reduce((acc: Record<string, any>, p: any) => {
      acc[p.task_id] = p
      return acc
    }, {} as Record<string, any>)
  }

  let usersMap: Record<string, { id: string; name: string; avatar?: string }> = {}
  if (usersRes.data) {
    usersMap = usersRes.data.reduce((acc: Record<string, { id: string; name: string; avatar?: string }>, user: any) => {
      acc[user.id] = user
      return acc
    }, {} as Record<string, { id: string; name: string; avatar?: string }>)
  }

  // task_info 上的 creator_id 可能不在 tasks 行上，补齐缺失用户（仅极少数场景触发）
  const extraCreatorIds = [
    ...new Set(
      Object.values(taskInfoMap)
        .filter((info: any) => info.creator_id && !usersMap[info.creator_id])
        .map((info: any) => info.creator_id as string)
    ),
  ]
  if (extraCreatorIds.length > 0) {
    const { data: extraUsers } = await supabase.from('users').select('id, name, avatar').in('id', extraCreatorIds)
    if (extraUsers) {
      for (const user of extraUsers as any[]) {
        usersMap[user.id] = user
      }
    }
  }

  const tasksWithInfo: TaskWithRelations[] = tasksData
    .filter(task => {
      if (!task.task_info_id) return false
      return !!taskInfoMap[task.task_info_id]
    })
    .map(task => {
      const taskInfo = taskInfoMap[task.task_info_id]
      const creatorUser =
        (task.creator_id ? usersMap[task.creator_id] : null) ||
        (taskInfo?.creator_id ? usersMap[taskInfo.creator_id] : null)
      return {
        ...task,
        task_info: taskInfo,
        creator: creatorUser,
        claimer: task.claimer_id ? usersMap[task.claimer_id] : null,
        task_timeline: timelinesMap[task.id] || { timeline: [] },
        task_proof: proofsMap[task.id] || null,
      }
    })

  return { tasksWithInfo, taskTagsMap }
}
