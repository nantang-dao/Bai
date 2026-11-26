/**
 * 对 Bai 的两个 Supabase 项目执行 034_users_soft_delete.sql
 *
 * 项目：
 * - bai-develop   → ucjwdikwtfoiuimxpxcg（本地 .env 当前指向）
 * - bai-production → gayvfehuxffyzosxzmtp（.env 里注释掉的生产库）
 *
 * 用法（不要把 token 写进仓库）：
 *   set SUPABASE_ACCESS_TOKEN=sbp_xxx
 *   node scripts/db/apply_034_users_soft_delete_develop_and_production.mjs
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

const sqlPath = join(__dirname, '../../db/migrations/034_users_soft_delete.sql')
const sql = readFileSync(sqlPath, 'utf8')

const projects = [
  { name: 'bai-develop', ref: 'ucjwdikwtfoiuimxpxcg' },
  { name: 'bai-production', ref: 'gayvfehuxffyzosxzmtp' },
]

async function runQuery(ref, query) {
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

async function verify(ref) {
  const rows = await runQuery(
    ref,
    `
    select column_name, data_type, is_nullable
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'users'
      and column_name = 'deleted_at';
    `
  )
  return rows
}

for (const p of projects) {
  console.log(`\n=== ${p.name} (${p.ref}) ===`)
  try {
    await runQuery(p.ref, sql)
    console.log('apply: OK')
    const cols = await verify(p.ref)
    console.log('verify deleted_at:', JSON.stringify(cols))
  } catch (e) {
    console.error('FAILED:', e.message || e)
    process.exitCode = 1
  }
}
