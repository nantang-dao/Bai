/**
 * 仅对 bai-develop 执行 035_points_mode_and_ledger.sql
 *
 * 用法：
 *   set SUPABASE_ACCESS_TOKEN=sbp_xxx
 *   node scripts/db/apply_035_points_mode_develop.mjs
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

const sqlPath = join(__dirname, '../../db/migrations/035_points_mode_and_ledger.sql')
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

console.log(`=== applying 035 to bai-develop (${ref}) ===`)
await runQuery(sql)
console.log('apply: OK')

const modes = await runQuery(`
  select id, name, slug, point_name, points_mode
  from communities
  order by name
`)
console.log('communities:', JSON.stringify(modes, null, 2))

const cols = await runQuery(`
  select column_name
  from information_schema.columns
  where table_schema = 'public'
    and table_name in ('point_balances', 'point_ledger', 'communities')
    and column_name in ('points_mode', 'balance', 'kind', 'task_id')
  order by table_name, column_name
`)
console.log('verify columns:', JSON.stringify(cols))
