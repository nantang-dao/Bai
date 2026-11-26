/**
 * 验证 resolveUserFromSemiPayload：仅按 semi_id；不按 phone/email/handle 并号
 * npm run test:resolve-semi-user
 */
import '../src/config/env'
import { supabase } from '../src/services/supabase'
import { resolveUserFromSemiPayload } from '../src/controllers/authController'

async function main() {
  const suffix = `${Date.now()}`

  // 1) 全新用户
  const semiId = `semi_test_${suffix}`
  const handle = `handle_test_${suffix}`
  const u = await resolveUserFromSemiPayload({
    id: semiId,
    handle,
  })
  console.log('[1] create new user:', u.id, 'semi_id=', u.semi_id)

  // 2) 同一 semi_id：命中同一行
  const u2 = await resolveUserFromSemiPayload({
    id: semiId,
    handle,
    evm_chain_address: '0x1234567890123456789012345678901234567890',
  })
  if (u2.id !== u.id) throw new Error('[2] same semi_id should hit same row')
  console.log('[2] same semi_id: OK', 'wallet=', u2.evm_chain_address?.slice(0, 12))

  // 3) 同 handle 已有独立用户：Semi 新账号不得并号
  const orphanHandle = `orphan_${suffix}`
  const { data: orphan, error: orphanErr } = await supabase
    .from('users')
    .insert({
      handle: orphanHandle,
      name: orphanHandle,
      semi_id: null,
      phone_verified: false,
    })
    .select('id')
    .single()
  if (orphanErr) throw orphanErr

  const mergeSemiId = `semi_nomerge_${suffix}`
  const created = await resolveUserFromSemiPayload({
    id: mergeSemiId,
    handle: orphanHandle,
  })
  if (created.id === orphan!.id) throw new Error('[3] must NOT merge by handle')
  if (created.semi_id !== mergeSemiId) throw new Error('[3] new user should keep new semi_id')
  if (created.handle === orphanHandle) throw new Error('[3] taken handle must be skipped')
  console.log('[3] no merge by handle: OK', 'new=', created.id, 'orphan=', orphan!.id)

  // 4) 同 phone 已占用：Semi 新建跳过 phone
  const phone = `19${String(Date.now()).slice(-9)}`
  const { data: phoneUser, error: phoneErr } = await supabase
    .from('users')
    .insert({ phone, phone_verified: true })
    .select('id')
    .single()
  if (phoneErr) throw phoneErr

  const semiPhoneId = `semi_phone_${suffix}`
  const semiPhoneUser = await resolveUserFromSemiPayload({
    id: semiPhoneId,
    phone,
  })
  if (semiPhoneUser.id === phoneUser!.id) throw new Error('[4] must NOT merge by phone')
  if (semiPhoneUser.phone) throw new Error('[4] taken phone must be skipped')
  console.log('[4] no merge by phone: OK')

  await supabase.from('users').delete().eq('id', u.id)
  await supabase.from('users').delete().eq('id', orphan!.id)
  await supabase.from('users').delete().eq('id', created.id)
  await supabase.from('users').delete().eq('id', phoneUser!.id)
  await supabase.from('users').delete().eq('id', semiPhoneUser.id)
  console.log('[cleanup] deleted probe rows')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
