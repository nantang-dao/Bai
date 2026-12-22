/**
 * 河畔共学演示种子：定/不定积分 × 未领/待审/待发放/已到账
 * 依赖：037 迁移已执行；.env 中 SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
 */
import dotenv from 'dotenv'
import { createClient } from '@supabase/supabase-js'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: join(__dirname, '..', '.env') })

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const sb = createClient(url, key, { auth: { persistSession: false } })

const HEPAN = '00000000-0000-0000-0000-0000000000a1'
const CREATOR = 'cc53d780-1588-423f-bf5e-42f33a2bd504'

async function ensureClaimer() {
  const phone = '13900000002'
  const { data: existing } = await sb.from('users').select('id, name, phone').eq('phone', phone).maybeSingle()
  if (existing?.id) {
    await sb.from('community_members').upsert(
      { community_id: HEPAN, user_id: existing.id, role: 'member' },
      { onConflict: 'community_id,user_id' }
    )
    return existing
  }
  const { data: created, error } = await sb
    .from('users')
    .insert({ phone, name: '共学接包人', avatar: null })
    .select('id, name, phone')
    .single()
  if (error) throw error
  await sb.from('community_members').upsert(
    { community_id: HEPAN, user_id: created.id, role: 'member' },
    { onConflict: 'community_id,user_id' }
  )
  return created
}

function dates() {
  const start = new Date(Date.now() - 86400000).toISOString()
  const deadline = new Date(Date.now() + 7 * 86400000).toISOString()
  const submit = new Date(Date.now() + 14 * 86400000).toISOString()
  return { start, deadline, submit }
}

async function createInfo(opts) {
  const { start, deadline, submit } = dates()
  const { data, error } = await sb
    .from('task_info')
    .insert({
      title: opts.title,
      description: opts.description,
      activity_id: 0,
      start_date: start,
      deadline,
      submit_deadline: submit,
      participant_limit: null,
      reward_distribution_mode: 'per_person',
      proof_config: { description: { enabled: true, minWords: 1, prompt: '简述完成情况' } },
      submission_instructions: '演示任务，提交任意文字即可',
      creator_id: CREATOR,
      community_id: HEPAN,
      points_mode: 'db',
      reward_mode: opts.rewardMode,
      reward_min: opts.rewardMode === 'range' ? opts.rewardMin : null,
      reward_max: opts.rewardMode === 'range' ? opts.rewardMax : null,
    })
    .select('*')
    .single()
  if (error) throw error
  return data
}

async function createSlot(infoId, reward, status, claimerId, transferredAt) {
  const now = new Date().toISOString()
  const { data, error } = await sb
    .from('tasks')
    .insert({
      task_info_id: infoId,
      creator_id: CREATOR,
      claimer_id: claimerId || null,
      reward: Number(reward).toFixed(2),
      currency: 'PTS',
      weight_coefficient: 1,
      participant_index: 1,
      status,
      completed_at: status === 'completed' ? now : null,
      transferred_at: transferredAt || null,
    })
    .select('*')
    .single()
  if (error) throw error
  return data
}

async function addProof(taskId, text) {
  const { error } = await sb.from('task_proofs').upsert(
    {
      task_id: taskId,
      proof: JSON.stringify({ description: text, files: [] }),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'task_id' }
  )
  if (error) throw error
}

async function creditIfNeeded(taskId, userId, amount) {
  const { data: existing } = await sb
    .from('point_ledger')
    .select('id')
    .eq('task_id', taskId)
    .eq('kind', 'task_reward')
    .maybeSingle()
  if (existing) return
  await sb.from('point_ledger').insert({
    community_id: HEPAN,
    user_id: userId,
    amount: Number(amount).toFixed(2),
    kind: 'task_reward',
    task_id: taskId,
    note: 'seed settle mint',
  })
  const { data: rows } = await sb
    .from('point_ledger')
    .select('amount')
    .eq('community_id', HEPAN)
    .eq('user_id', userId)
  const balance = (rows || []).reduce((s, r) => s + (parseFloat(String(r.amount)) || 0), 0)
  await sb.from('point_balances').upsert({
    community_id: HEPAN,
    user_id: userId,
    balance: balance.toFixed(2),
    updated_at: new Date().toISOString(),
  })
}

async function main() {
  // 探测 037 列
  const { error: probeErr } = await sb.from('task_info').select('reward_mode').limit(1)
  if (probeErr) {
    console.error('037 未就绪（缺少 reward_mode 等列）。请先执行 migrations/037_task_reward_range.sql')
    console.error(probeErr.message)
    process.exit(1)
  }

  const claimer = await ensureClaimer()
  console.log('claimer', claimer.id, claimer.name)

  // 清理旧演示标题（可选）
  const prefix = '[演示]'
  const { data: oldInfos } = await sb
    .from('task_info')
    .select('id')
    .eq('community_id', HEPAN)
    .like('title', `${prefix}%`)
  if (oldInfos?.length) {
    const ids = oldInfos.map((i) => i.id)
    const { data: oldTasks } = await sb.from('tasks').select('id').in('task_info_id', ids)
    const taskIds = (oldTasks || []).map((t) => t.id)
    if (taskIds.length) {
      await sb.from('task_proofs').delete().in('task_id', taskIds)
      await sb.from('point_ledger').delete().in('task_id', taskIds)
      await sb.from('tasks').delete().in('id', taskIds)
    }
    await sb.from('task_info').delete().in('id', ids)
    console.log('cleared old demo tasks', ids.length)
  }

  const scenarios = []

  // 1 定积分 未领取
  {
    const info = await createInfo({
      title: `${prefix}定积分-未领取`,
      description: '固定 80 共学点，尚未被领取',
      rewardMode: 'fixed',
    })
    const slot = await createSlot(info.id, 80, 'unclaimed', null, null)
    scenarios.push({ title: info.title, taskId: slot.id, status: 'unclaimed' })
  }

  // 2 定积分 待审核
  {
    const info = await createInfo({
      title: `${prefix}定积分-待审核`,
      description: '固定 100 共学点，已提交待审',
      rewardMode: 'fixed',
    })
    const slot = await createSlot(info.id, 100, 'submitted', claimer.id, null)
    await addProof(slot.id, '定积分待审核演示凭证')
    scenarios.push({ title: info.title, taskId: slot.id, status: 'submitted' })
  }

  // 3 定积分 待发放
  {
    const info = await createInfo({
      title: `${prefix}定积分-待发放`,
      description: '固定 120 共学点，已通过待确认发放',
      rewardMode: 'fixed',
    })
    const slot = await createSlot(info.id, 120, 'completed', claimer.id, null)
    await addProof(slot.id, '定积分待发放演示凭证')
    scenarios.push({ title: info.title, taskId: slot.id, status: 'completed-pending' })
  }

  // 4 定积分 已到账
  {
    const info = await createInfo({
      title: `${prefix}定积分-已到账`,
      description: '固定 90 共学点，已发放',
      rewardMode: 'fixed',
    })
    const now = new Date().toISOString()
    const slot = await createSlot(info.id, 90, 'completed', claimer.id, now)
    await addProof(slot.id, '定积分已到账演示凭证')
    await creditIfNeeded(slot.id, claimer.id, 90)
    scenarios.push({ title: info.title, taskId: slot.id, status: 'completed-settled' })
  }

  // 5 不定 未领取
  {
    const info = await createInfo({
      title: `${prefix}不定积分-未领取`,
      description: '区间 100~200，尚未领取',
      rewardMode: 'range',
      rewardMin: 100,
      rewardMax: 200,
    })
    const slot = await createSlot(info.id, 200, 'unclaimed', null, null)
    scenarios.push({ title: info.title, taskId: slot.id, status: 'unclaimed-range' })
  }

  // 6 不定 待审核
  {
    const info = await createInfo({
      title: `${prefix}不定积分-待审核`,
      description: '区间 100~200，已提交待审',
      rewardMode: 'range',
      rewardMin: 100,
      rewardMax: 200,
    })
    const slot = await createSlot(info.id, 200, 'submitted', claimer.id, null)
    await addProof(slot.id, '不定积分待审核演示凭证')
    scenarios.push({ title: info.title, taskId: slot.id, status: 'submitted-range' })
  }

  // 7 不定 待发放（重点检阅）
  {
    const info = await createInfo({
      title: `${prefix}不定积分-待发放`,
      description: '区间 100~200，已通过，请在审核页填最终积分并确认发放',
      rewardMode: 'range',
      rewardMin: 100,
      rewardMax: 200,
    })
    const slot = await createSlot(info.id, 200, 'completed', claimer.id, null)
    await addProof(slot.id, '不定积分待发放演示凭证')
    scenarios.push({ title: info.title, taskId: slot.id, status: 'completed-pending-range', reviewPath: `/tasks/review?id=${slot.id}` })
  }

  // 8 不定 已到账
  {
    const info = await createInfo({
      title: `${prefix}不定积分-已到账`,
      description: '区间曾为 100~200，已核定 160',
      rewardMode: 'range',
      rewardMin: 100,
      rewardMax: 200,
    })
    const now = new Date().toISOString()
    const slot = await createSlot(info.id, 160, 'completed', claimer.id, now)
    await addProof(slot.id, '不定积分已到账演示凭证')
    await creditIfNeeded(slot.id, claimer.id, 160)
    scenarios.push({ title: info.title, taskId: slot.id, status: 'completed-settled-range' })
  }

  console.log(JSON.stringify({ ok: true, claimerId: claimer.id, scenarios }, null, 2))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
