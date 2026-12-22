import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { setGlobalDispatcher, EnvHttpProxyAgent } from 'undici'

if (process.env.HTTPS_PROXY || process.env.HTTP_PROXY) {
  setGlobalDispatcher(new EnvHttpProxyAgent())
}

const __dirname = dirname(fileURLToPath(import.meta.url))
const token = process.env.SUPABASE_ACCESS_TOKEN
if (!token) {
  console.error('Missing SUPABASE_ACCESS_TOKEN')
  process.exit(1)
}

const sql = readFileSync(
  join(__dirname, '../../db/migrations/037_task_reward_range.sql'),
  'utf8'
)
const ref = 'ucjwdikwtfoiuimxpxcg'

const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ query: sql }),
})
const text = await res.text()
console.log('status', res.status)
console.log(text.slice(0, 2000))
if (!res.ok) process.exit(1)

const probe = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    query: `select column_name from information_schema.columns
            where table_schema='public' and table_name='task_info'
              and column_name in ('reward_mode','reward_min','reward_max')
            order by column_name`,
  }),
})
console.log('probe', probe.status, await probe.text())
