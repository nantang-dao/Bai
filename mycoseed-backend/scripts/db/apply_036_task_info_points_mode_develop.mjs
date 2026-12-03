/**
 * 仅对 bai-develop 执行 036_task_info_points_mode.sql
 *
 * 用法：
 *   set SUPABASE_ACCESS_TOKEN=sbp_xxx
 *   node scripts/db/apply_036_task_info_points_mode_develop.mjs
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const token = process.env.SUPABASE_ACCESS_TOKEN
if (!token) {
  console.error('Missing SUPABASE_ACCESS_TOKEN')
  process.exit(1)
}

const sqlPath = join(__dirname, '../../db/migrations/036_task_info_points_mode.sql')
const sql = readFileSync(sqlPath, 'utf8')
const ref = 'ucjwdikwtfoiuimxpxcg'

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

console.log(`=== applying 036 to bai-develop (${ref}) ===`)
await runQuery(sql)
console.log('apply: OK')

const cols = await runQuery(`
  select column_name, is_nullable
  from information_schema.columns
  where table_schema = 'public' and table_name = 'task_info' and column_name = 'points_mode'
`)
console.log('verify column:', JSON.stringify(cols))

const sample = await runQuery(`
  select points_mode, count(*)::int as n
  from task_info
  group by points_mode
  order by points_mode nulls first
`)
console.log('backfill sample:', JSON.stringify(sample))
