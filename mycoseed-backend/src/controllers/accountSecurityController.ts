import { Response } from 'express'
import { AuthRequest } from '../middleware/auth'
import { supabase } from '../services/supabase'
import { sendSMS } from '../services/sms'
import { sendEmailCode } from '../services/email'
import { clearSessionCookie } from '../services/session'
import { cookieOptsForFrontend } from '../utils/sessionCookieOpts'
import { resolveReturnOrigin } from '../utils/frontendOrigins'
import { buildSoftDeletePatch, isSoftDeletedUser } from '../utils/userSoftDelete'
import { listPositiveOffchainPoints } from '../services/pointLedger'
import { getNtBalanceForAddress } from '../services/ntBalance'

const CONFLICT_MSG =
  '该标识已被其他账号使用。请先登录原账号，在设置中解绑或注销后再试。'

const generateCode = (): string => Math.floor(100000 + Math.random() * 900000).toString()

const cleanPhoneNumber = (phone: string): string => (phone || '').replace(/\D/g, '')

const isValidEmail = (email: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

const countLoginMethods = (user: {
  phone?: string | null
  email?: string | null
  semi_id?: string | null
}): number => {
  let n = 0
  if (user.phone) n += 1
  if (user.email) n += 1
  if (user.semi_id) n += 1
  return n
}

async function isIdentifierTaken(
  column: 'phone' | 'email' | 'semi_id' | 'handle',
  value: string,
  exceptUserId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq(column, value)
    .maybeSingle()
  if (error) throw error
  if (!data) return false
  if (isSoftDeletedUser(data)) return false
  return data.id !== exceptUserId
}

/** 是否为某社区的唯一 super_admin（communities.super_admin_id） */
export async function findSoleSuperAdminCommunities(userId: string): Promise<string[]> {
  const { data: owned, error } = await supabase
    .from('communities')
    .select('id, name')
    .eq('super_admin_id', userId)
  if (error) throw error
  if (!owned?.length) return []

  const blocked: string[] = []
  for (const c of owned) {
    const { data: others, error: memErr } = await supabase
      .from('community_members')
      .select('user_id')
      .eq('community_id', c.id)
      .eq('role', 'super_admin')
      .neq('user_id', userId)
      .limit(1)
    if (memErr) throw memErr
    // 以 communities.super_admin_id 为准：若没有其他成员标为 super_admin，视为唯一
    if (!others?.length) {
      blocked.push(c.name || c.id)
    }
  }
  return blocked
}

/** POST /api/auth/link/send-sms */
export const linkSendSmsController = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ result: 'error', message: 'Unauthorized' })
    const phone = cleanPhoneNumber(String(req.body?.phone || ''))
    if (!phone || !/^\d{11}$/.test(phone)) {
      return res.status(400).json({ result: 'error', message: 'Invalid phone number' })
    }
    if (await isIdentifierTaken('phone', phone, req.user.id)) {
      return res.status(409).json({ result: 'error', message: CONFLICT_MSG, code: 'IDENTIFIER_TAKEN' })
    }

    const code = generateCode()
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000)
    const { error: insertError } = await supabase.from('verification_tokens').insert({
      context: 'link-phone',
      sent_to: phone,
      code,
      expires_at: expiresAt.toISOString(),
      used: false,
    })
    if (insertError) throw insertError

    if (process.env.SMS_ENABLED === 'ENABLED') {
      try {
        await sendSMS(phone, code)
      } catch (e) {
        console.error('link send-sms failed:', e)
      }
    }

    const response: any = { result: 'ok' }
    if (process.env.NODE_ENV === 'development') response.code = code
    res.json(response)
  } catch (error: any) {
    console.error('linkSendSms error:', error)
    res.status(500).json({ result: 'error', message: error.message || 'Failed to send SMS' })
  }
}

/** POST /api/auth/link/phone */
export const linkPhoneController = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ result: 'error', message: 'Unauthorized' })
    const phone = cleanPhoneNumber(String(req.body?.phone || ''))
    const code = String(req.body?.code || '').trim()
    if (!phone || !code) {
      return res.status(400).json({ result: 'error', message: 'Phone and code are required' })
    }
    if (!/^\d{11}$/.test(phone)) {
      return res.status(400).json({ result: 'error', message: 'Invalid phone number' })
    }

    const { data: token, error: findError } = await supabase
      .from('verification_tokens')
      .select('*')
      .eq('context', 'link-phone')
      .eq('sent_to', phone)
      .eq('code', code)
      .eq('used', false)
      .single()
    if (findError || !token) {
      return res.status(400).json({ result: 'error', message: 'Invalid phone or code' })
    }
    if (new Date() > new Date(token.expires_at)) {
      return res.status(400).json({ result: 'error', message: 'Code expired' })
    }

    if (await isIdentifierTaken('phone', phone, req.user.id)) {
      return res.status(409).json({ result: 'error', message: CONFLICT_MSG, code: 'IDENTIFIER_TAKEN' })
    }

    await supabase.from('verification_tokens').update({ used: true }).eq('id', token.id)

    const { data: updated, error: updateError } = await supabase
      .from('users')
      .update({ phone, phone_verified: true })
      .eq('id', req.user.id)
      .select('*')
      .single()
    if (updateError) throw updateError
    if (isSoftDeletedUser(updated)) {
      return res.status(401).json({ result: 'error', message: 'Unauthorized' })
    }

    res.json({ result: 'ok', user: sanitizeUser(updated) })
  } catch (error: any) {
    console.error('linkPhone error:', error)
    res.status(500).json({ result: 'error', message: error.message || 'Failed to link phone' })
  }
}

/** POST /api/auth/link/send-email */
export const linkSendEmailController = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ result: 'error', message: 'Unauthorized' })
    const email = String(req.body?.email || '').trim().toLowerCase()
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ result: 'error', message: 'Invalid email' })
    }
    if (await isIdentifierTaken('email', email, req.user.id)) {
      return res.status(409).json({ result: 'error', message: CONFLICT_MSG, code: 'IDENTIFIER_TAKEN' })
    }

    const code = generateCode()
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000)
    const { error: insertError } = await supabase.from('verification_tokens').insert({
      context: 'link-email',
      sent_to: email,
      code,
      expires_at: expiresAt.toISOString(),
      used: false,
    })
    if (insertError) throw insertError

    try {
      await sendEmailCode(email, code)
    } catch (e) {
      console.error('link send-email failed:', e)
    }

    const response: any = { result: 'ok' }
    if (process.env.NODE_ENV === 'development') response.code = code
    res.json(response)
  } catch (error: any) {
    console.error('linkSendEmail error:', error)
    res.status(500).json({ result: 'error', message: error.message || 'Failed to send email' })
  }
}

/** POST /api/auth/link/email */
export const linkEmailController = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ result: 'error', message: 'Unauthorized' })
    const email = String(req.body?.email || '').trim().toLowerCase()
    const code = String(req.body?.code || '').trim()
    if (!email || !code) {
      return res.status(400).json({ result: 'error', message: 'Email and code are required' })
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ result: 'error', message: 'Invalid email' })
    }

    const { data: token, error: findError } = await supabase
      .from('verification_tokens')
      .select('*')
      .eq('context', 'link-email')
      .eq('sent_to', email)
      .eq('code', code)
      .eq('used', false)
      .single()
    if (findError || !token) {
      return res.status(400).json({ result: 'error', message: 'Invalid email or code' })
    }
    if (new Date() > new Date(token.expires_at)) {
      return res.status(400).json({ result: 'error', message: 'Code expired' })
    }

    if (await isIdentifierTaken('email', email, req.user.id)) {
      return res.status(409).json({ result: 'error', message: CONFLICT_MSG, code: 'IDENTIFIER_TAKEN' })
    }

    await supabase.from('verification_tokens').update({ used: true }).eq('id', token.id)

    const { data: updated, error: updateError } = await supabase
      .from('users')
      .update({ email })
      .eq('id', req.user.id)
      .select('*')
      .single()
    if (updateError) throw updateError
    if (isSoftDeletedUser(updated)) {
      return res.status(401).json({ result: 'error', message: 'Unauthorized' })
    }

    res.json({ result: 'ok', user: sanitizeUser(updated) })
  } catch (error: any) {
    console.error('linkEmail error:', error)
    res.status(500).json({ result: 'error', message: error.message || 'Failed to link email' })
  }
}

/** GET /api/auth/me/points-summary — 仅本人：链下非 0 + NT（有钱包时） */
export const pointsSummaryController = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ result: 'error', message: 'Unauthorized' })

    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, evm_chain_address, deleted_at, name, handle')
      .eq('id', req.user.id)
      .single()
    if (userError || !user || isSoftDeletedUser(user as any)) {
      return res.status(401).json({ result: 'error', message: 'Unauthorized' })
    }

    let offchain: Awaited<ReturnType<typeof listPositiveOffchainPoints>> = []
    try {
      offchain = await listPositiveOffchainPoints(req.user.id)
    } catch (e) {
      console.error('[points-summary] offchain', e)
      offchain = []
    }

    let nt: string | null = null
    if (user.evm_chain_address) {
      nt = await getNtBalanceForAddress(user.evm_chain_address)
    }

    res.json({ result: 'ok', offchain, nt })
  } catch (error: any) {
    console.error('pointsSummary error:', error)
    res.status(500).json({ result: 'error', message: error.message || 'Failed to load points' })
  }
}

/** POST /api/auth/unlink  body: { method: 'phone'|'email'|'semi' } */
export const unlinkController = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ result: 'error', message: 'Unauthorized' })
    const method = String(req.body?.method || '').trim()
    if (!['phone', 'email', 'semi'].includes(method)) {
      return res.status(400).json({ result: 'error', message: 'method must be phone, email, or semi' })
    }

    const { data: user, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', req.user.id)
      .single()
    if (userError || !user || isSoftDeletedUser(user)) {
      return res.status(401).json({ result: 'error', message: 'Unauthorized' })
    }

    const update: Record<string, any> = {}
    if (method === 'phone') {
      if (!user.phone) return res.status(400).json({ result: 'error', message: '未绑定手机号' })
      update.phone = null
      update.phone_verified = false
    } else if (method === 'email') {
      if (!user.email) return res.status(400).json({ result: 'error', message: '未绑定邮箱' })
      update.email = null
    } else {
      if (!user.semi_id) return res.status(400).json({ result: 'error', message: '未关联 Semi' })
      update.semi_id = null
      update.evm_chain_address = null
      update.evm_chain_active_key = null
      update.encrypted_keys = null
    }

    const next = {
      phone: method === 'phone' ? null : user.phone,
      email: method === 'email' ? null : user.email,
      semi_id: method === 'semi' ? null : user.semi_id,
    }
    if (countLoginMethods(next) < 1) {
      return res.status(400).json({
        result: 'error',
        message: '至少保留一种登录方式。若要移除全部登录方式，请注销账号。',
        code: 'LAST_LOGIN_METHOD',
      })
    }

    const { data: updated, error: updateError } = await supabase
      .from('users')
      .update(update)
      .eq('id', user.id)
      .select('*')
      .single()
    if (updateError) throw updateError

    res.json({ result: 'ok', user: sanitizeUser(updated) })
  } catch (error: any) {
    console.error('unlink error:', error)
    res.status(500).json({ result: 'error', message: error.message || 'Failed to unlink' })
  }
}

/** DELETE /api/auth/me — 软注销 */
export const softDeleteMeController = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ result: 'error', message: 'Unauthorized' })
    const userId = req.user.id

    const blocked = await findSoleSuperAdminCommunities(userId)
    if (blocked.length > 0) {
      return res.status(403).json({
        result: 'error',
        message: `你是以下社区的唯一总管理员，请先转让后再注销：${blocked.join('、')}`,
        code: 'SOLE_SUPER_ADMIN',
        communities: blocked,
      })
    }

    const patch = await buildSoftDeletePatch(userId)
    const { error: updateError } = await supabase
      .from('users')
      .update(patch)
      .eq('id', userId)
    if (updateError) throw updateError

    await supabase.from('auth_tokens').update({ disabled: true }).eq('user_id', userId)

    const redirectUri = process.env.REDIRECT_URI || ''
    const returnOrigin = resolveReturnOrigin(
      req.headers.origin as string | undefined,
      (req.body as any)?.return_origin
    )
    let { secure, sameSite, domain } = cookieOptsForFrontend(redirectUri, returnOrigin)
    if (returnOrigin.startsWith('http://')) secure = false
    res.setHeader('Set-Cookie', clearSessionCookie({ secure, sameSite, domain }))

    res.json({ result: 'ok', message: '账号已注销（不影响 Semi 账号）' })
  } catch (error: any) {
    console.error('softDeleteMe error:', error)
    res.status(500).json({ result: 'error', message: error.message || 'Failed to delete account' })
  }
}

export function sanitizeUser(user: any) {
  if (!user) return user
  const out: any = {
    ...user,
    avatar: user.avatar || user.image_url,
    hasPhone: !!user.phone,
    hasEmail: !!user.email,
    hasSemi: !!user.semi_id,
  }
  delete out.image_url
  delete out.password_hash
  delete out.encrypted_keys
  delete out.evm_chain_active_key
  return out
}

export function redactDeletedUser(user: any) {
  return {
    id: user.id,
    name: '已注销用户',
    avatar: null,
    deleted: true,
    deleted_at: user.deleted_at,
  }
}

/** 供 Semi link 回调：把 semi 身份写到指定 BAI 用户 */
export async function linkSemiToUser(
  userId: string,
  semiPayload: {
    id: string
    phone?: string
    email?: string
    handle?: string
    image_url?: string
    evm_chain_address?: string
    evm_chain_active_key?: string
    encrypted_keys?: any
  }
): Promise<{ ok: true; user: any } | { ok: false; status: number; message: string; code?: string }> {
  if (!semiPayload.id) {
    return { ok: false, status: 400, message: 'Semi user ID is required' }
  }

  if (await isIdentifierTaken('semi_id', semiPayload.id, userId)) {
    return { ok: false, status: 409, message: CONFLICT_MSG, code: 'IDENTIFIER_TAKEN' }
  }

  const { data: current, error: curErr } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .single()
  if (curErr || !current || isSoftDeletedUser(current)) {
    return { ok: false, status: 401, message: 'Unauthorized' }
  }

  const updateData: Record<string, any> = { semi_id: semiPayload.id }
  if (semiPayload.image_url && !current.image_url && !current.avatar) {
    updateData.image_url = semiPayload.image_url
  }
  if (semiPayload.evm_chain_address) {
    updateData.evm_chain_address = semiPayload.evm_chain_address
  }
  if (semiPayload.evm_chain_active_key) {
    updateData.evm_chain_active_key = semiPayload.evm_chain_active_key
  }
  if (semiPayload.encrypted_keys) {
    updateData.encrypted_keys = semiPayload.encrypted_keys
  }
  // 不自动抢 phone/email（避免冲突）；仅写 semi_id + 钱包

  const { data: updated, error: updateError } = await supabase
    .from('users')
    .update(updateData)
    .eq('id', userId)
    .select('*')
    .single()
  if (updateError) {
    return { ok: false, status: 500, message: updateError.message }
  }
  return { ok: true, user: updated }
}
