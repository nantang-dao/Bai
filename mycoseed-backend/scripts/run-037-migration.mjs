import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import pg from 'pg'
import dotenv from 'dotenv'

const __dirname = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: join(__dirname, '..', '.env') })

const connectionString =
  process.env.DATABASE_URL ||
  process.env.SUPABASE_DB_URL ||
  ''

if (!connectionString) {
  console.error('Missing DATABASE_URL / SUPABASE_DB_URL in .env')
  process.exit(1)
}

const client = new pg.Client({
  connectionString,
  ssl: { rejectUnauthorized: false },
})

const sql = readFileSync(
  join(__dirname, '..', 'db', 'migrations', '037_task_reward_range.sql'),
  'utf-8'
)

await client.connect()
await client.query(sql)
const { rows } = await client.query(`
  select column_name, data_type
  from information_schema.columns
  where table_name = 'task_info'
    and column_name in ('reward_mode', 'reward_min', 'reward_max')
  order by column_name
`)
console.log('037 OK', rows)
await client.end()
