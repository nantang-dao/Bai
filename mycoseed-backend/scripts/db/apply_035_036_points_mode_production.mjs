/**
 * 将 035 + 036 同步到 bai-production（gayvfehuxffyzosxzmtp）
 *
 * 河畔共学种子的 super_admin_id：develop 用户在生产不存在，
 * 自动替换为 production system_admins 中的第一个用户。
 *
 * 用法：
 *   set SUPABASE_ACCESS_TOKEN=sbp_xxx
 *   node scripts/db/apply_035_036_points_mode_production.mjs
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { randomBytes } from 'node:crypto'

const __dirname = dirname(fileURLToPath(import.meta.url))
const token = process.env.SUPABASE_ACCESS_TOKEN
if (!token) {
  console.error('Missing SUPABASE_ACCESS_TOKEN')
  process.exit(1)
}

const ref = 'gayvfehuxffyzosxzmtp'
const name = 'bai-production'
const DEVELOP_SEED_USER = 'cc53d780-1588-423f-bf5e-42f33a2bd504'

async function runQuery(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query }),
  })
  const text = await res.text()
  let body
  try {
    body = JSON.parse(text)
  } catch {
    body = text
  }
  if (!res.ok) {
    throw new Error(`${res.status} ${typeof body === 'string' ? body : JSON.stringify(body)}`)
  }
  return body
}

async function resetDbPassword() {
  const password = process.env.SUPABASE_DB_PASSWORD || `BaiProdMig_${randomBytes(12).toString('base64url')}`
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/password`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password }),
  })
  const text = await res.text()
  console.log('password reset:', res.status, text.slice(0, 200))
  if (!res.ok) throw new Error(`password reset failed: ${res.status} ${text}`)
  await new Promise((r) => setTimeout(r, 4000))
}

async function applyWithRetry(sql, label) {
  try {
    await runQuery(sql)
    console.log(`${label}: OK`)
  } catch (e) {
    if (!String(e.message).includes('28P01')) throw e
    console.warn(`${label}: Management API 28P01, resetting DB password then retry...`)
    await resetDbPassword()
    await runQuery(sql)
    console.log(`${label}: OK (after password reset)`)
  }
}

console.log(`=== applying 035+036 to ${name} (${ref}) ===`)

const admins = await runQuery(`
  select user_id from system_admins order by created_at asc limit 1
`)
const prodAdmin = admins?.[0]?.user_id
if (!prodAdmin) {
  console.error('No system_admins on production; cannot seed 河畔共学')
  process.exit(1)
}
console.log('production seed super_admin_id:', prodAdmin)

let sql035 = readFileSync(join(__dirname, '../../db/migrations/035_points_mode_and_ledger.sql'), 'utf8')
sql035 = sql035.split(DEVELOP_SEED_USER).join(prodAdmin)
console.log(`\n--- 035_points_mode_and_ledger.sql (seed user remapped) ---`)
await applyWithRetry(sql035, '035')

const sql036 = readFileSync(join(__dirname, '../../db/migrations/036_task_info_points_mode.sql'), 'utf8')
console.log(`\n--- 036_task_info_points_mode.sql ---`)
await applyWithRetry(sql036, '036')

console.log('\n=== verify ===')
const communities = await runQuery(`
  select id, name, slug, point_name, points_mode, super_admin_id
  from communities
  order by name
`)
console.log('communities:', JSON.stringify(communities, null, 2))

const cols = await runQuery(`
  select table_name, column_name
  from information_schema.columns
  where table_schema = 'public'
    and (
      (table_name = 'communities' and column_name = 'points_mode')
      or (table_name = 'task_info' and column_name = 'points_mode')
      or (table_name = 'point_balances' and column_name = 'balance')
      or (table_name = 'point_ledger' and column_name = 'task_id')
    )
  order by table_name, column_name
`)
console.log('columns:', JSON.stringify(cols, null, 2))

const backfill = await runQuery(`
  select points_mode, count(*)::int as n
  from task_info
  group by points_mode
  order by points_mode nulls first
`)
console.log('task_info.points_mode backfill:', JSON.stringify(backfill, null, 2))

const hepanMember = await runQuery(`
  select user_id, role from community_members
  where community_id = '00000000-0000-0000-0000-0000000000a1'
`)
console.log('河畔 members:', JSON.stringify(hepanMember, null, 2))

console.log('\nALL DONE')
