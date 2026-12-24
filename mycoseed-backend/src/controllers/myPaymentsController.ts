import { Response } from 'express'
import { supabase } from '../services/supabase'
import { AuthRequest } from '../middleware/auth'
import {
  isTaskPendingTransfer,
  type MyPaymentsPendingResponse,
  type PendingPaymentItem,
} from '../services/pendingPaymentsLogic'
import { TASK_ROW_SELECT } from '../services/taskListAssemblyPure'

async function fetchPublisherPendingTasks(userId: string): Promise<PendingPaymentItem[]> {
  const { data: tasks, error } = await supabase
    .from('tasks')
    .select(TASK_ROW_SELECT)
    .eq('creator_id', userId)
    .eq('status', 'completed')
    .is('transferred_at', null)

  if (error) throw error
  if (!tasks?.length) return []

  const taskInfoIds = [...new Set(tasks.map((t: any) => t.task_info_id).filter(Boolean))]
  const taskIds = tasks.map((t: any) => t.id)
  const [{ data: infos }, { data: txRows }] = await Promise.all([
    taskInfoIds.length > 0
      ? supabase.from('task_info').select('id, title, community_id').in('id', taskInfoIds)
      : Promise.resolve({ data: null as any }),
    taskIds.length > 0
      ? supabase.from('transactions').select('task_id').in('task_id', taskIds)
      : Promise.resolve({ data: null as any }),
  ])
  const infoMap = new Map<string, any>(((infos || []) as any[]).map((i: any) => [i.id, i]))

  const txTaskIds = new Set((txRows || []).map((r: any) => r.task_id))

  const items: PendingPaymentItem[] = []
  for (const t of tasks as any[]) {
    if (!isTaskPendingTransfer(t, txTaskIds.has(t.id))) continue
    const info = infoMap.get(t.task_info_id)
    if (!info?.title) continue
    items.push({
      type: 'task_payout',
      id: t.id,
      title: info.title,
      amount: String(parseFloat(t.reward || '0')),
      status: 'pending_transfer',
      sourceUrl: `/tasks/${t.id}`,
      communityId: info.community_id || undefined,
      sortAt: t.completed_at || t.updated_at || t.created_at || new Date().toISOString(),
    })
  }
  return items
}

async function fetchParticipantPendingEvents(userId: string): Promise<PendingPaymentItem[]> {
  // P6 起付款态来自链上对账（participations.payment_status），不再按钱包累加推算
  const { data: participations, error: pErr } = await supabase
    .from('community_event_participations')
    .select('id, occurrence_id, option_id, created_at, payment_status')
    .eq('user_id', userId)
    .eq('status', 'registered')
    .eq('payment_status', 'unpaid')

  if (pErr) throw pErr
  if (!participations?.length) return []

  const occIds = [...new Set(participations.map((p: any) => p.occurrence_id))]
  const { data: occs } = await supabase
    .from('community_event_occurrences')
    .select('id, event_id')
    .in('id', occIds)

  if (!occs?.length) return []

  const occToEvent = new Map(occs.map((o: any) => [o.id, o.event_id]))
  const eventIds = [...new Set(occs.map((o: any) => o.event_id))]

  const [{ data: events }, { data: options }] = await Promise.all([
    supabase
      .from('community_events')
      .select('id, title, community_id')
      .in('id', eventIds),
    supabase
      .from('community_event_options')
      .select('id, event_id, price')
      .in('event_id', eventIds),
  ])

  if (!events?.length) return []

  const eventMap = new Map(events.map((e: any) => [e.id, e]))

  const optionPriceMap = new Map<string, number>()
  for (const opt of options || []) {
    optionPriceMap.set((opt as any).id, Number((opt as any).price) || 0)
  }

  const seenEventIds = new Set<string>()
  const items: PendingPaymentItem[] = []

  for (const p of participations as any[]) {
    const eventId = occToEvent.get(p.occurrence_id)
    if (!eventId) continue
    if (seenEventIds.has(eventId)) continue

    const ev = eventMap.get(eventId)
    if (!ev) continue

    const optionPrice = p.option_id ? optionPriceMap.get(p.option_id) : undefined
    let expectedPrice = optionPrice
    if (expectedPrice === undefined) {
      const eventOpts = (options || []).filter((o: any) => o.event_id === eventId && Number(o.price) > 0)
      if (!eventOpts.length) continue
      expectedPrice = Math.min(...eventOpts.map((o: any) => Number(o.price)))
    }
    if (!expectedPrice || expectedPrice <= 0) continue

    seenEventIds.add(eventId)
    items.push({
      type: 'event_registration',
      id: p.id,
      title: ev.title,
      amount: String(expectedPrice),
      status: 'pending',
      sourceUrl: `/community/${ev.community_id}/events/${eventId}`,
      communityId: ev.community_id,
      sortAt: p.created_at || new Date().toISOString(),
    })
  }

  return items
}

export const getMyPaymentsPending = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user
    if (!user) {
      return res.status(401).json({ error: '未授权' })
    }

    const [asPublisher, asParticipant] = await Promise.all([
      fetchPublisherPendingTasks(user.id),
      fetchParticipantPendingEvents(user.id),
    ])

    const body: MyPaymentsPendingResponse = {
      counts: {
        asPublisher: asPublisher.length,
        asParticipant: asParticipant.length,
      },
      asPublisher,
      asParticipant,
    }

    res.json(body)
  } catch (error: any) {
    console.error('[my-payments] getMyPaymentsPending error:', error)
    res.status(500).json({ error: error?.message || '获取待结清款项失败' })
  }
}
