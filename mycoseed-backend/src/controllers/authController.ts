import {Request,Response} from 'express'
import {AuthRequest} from '../middleware/auth'
import {supabase} from '../services/supabase'
import {sendSMS} from '../services/sms'
import {sendEmailCode} from '../services/email'
import {User,SignInRequest} from '../types/auth'
import {DEV_BYPASS_AUTH} from '../config/env'
import crypto from 'crypto'
import { promisify } from 'util'
import { clearPkceCookie, clearSessionCookie, createPkceCookie, createSessionCookie, getPkceCookie, getSession } from '../services/session'
import { getDefaultFrontendOrigin, resolveReturnOrigin } from '../utils/frontendOrigins'
import { cookieOptsForFrontend } from '../utils/sessionCookieOpts'
import { linkSemiToUser } from './accountSecurityController'

/** 为手机/邮箱/开发者登录写入 mycoseed_sid（与 Semi OAuth 对齐） */
const attachSessionCookie = (req: Request, res: Response, userId: string) => {
    const sessionSecret = process.env.SESSION_SECRET
    if (!sessionSecret) return

    const redirectUri = process.env.REDIRECT_URI || ''
    const bodyOrigin =
        typeof (req.body as { return_origin?: string })?.return_origin === 'string'
            ? (req.body as { return_origin?: string }).return_origin
            : undefined
    const returnOrigin = resolveReturnOrigin(req.headers.origin as string | undefined, bodyOrigin)
    let { secure, sameSite, domain } = cookieOptsForFrontend(redirectUri, returnOrigin)
    if (returnOrigin.startsWith('http://')) secure = false

    const sessionCookie = createSessionCookie({
        userId,
        sessionSecret,
        secure,
        sameSite,
        domain,
        maxAgeSeconds: Number(process.env.SESSION_MAX_AGE_SECONDS || String(60 * 60 * 24 * 30)),
    })
    res.setHeader('Set-Cookie', sessionCookie)
}

// 使用 Node.js 内置的 crypto 进行密码哈希（使用 pbkdf2）
const pbkdf2Async = promisify(crypto.pbkdf2)

/**
 * 生成密码哈希
 * @param password 明文密码
 * @returns 哈希值和盐值（格式：salt:hash）
 */
const hashPassword = async (password: string): Promise<string> => {
    const salt = crypto.randomBytes(16).toString('hex')
    const hash = await pbkdf2Async(password, salt, 10000, 64, 'sha512')
    return `${salt}:${hash.toString('hex')}`
}

/**
 * 验证密码
 * @param password 明文密码
 * @param hashedPassword 存储的哈希值（格式：salt:hash）
 * @returns 是否匹配
 */
const verifyPassword = async (password: string, hashedPassword: string): Promise<boolean> => {
    const [salt, hash] = hashedPassword.split(':')
    if (!salt || !hash) return false
    
    const hashBuffer = await pbkdf2Async(password, salt, 10000, 64, 'sha512')
    return hashBuffer.toString('hex') === hash
}

// 生成随机 token
const generateToken = ():string=>
{
    return crypto.randomBytes(16).toString('hex')
}

// Base64url helpers for PKCE + state
const base64url = (buf: Buffer): string =>
  buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')

const sha256Base64url = (input: string): string =>
  base64url(crypto.createHash('sha256').update(input).digest())

const randomBase64url = (bytes: number): string =>
  base64url(crypto.randomBytes(bytes))

// 生成6位验证码
const generateCode = ():string =>
{
    return Math.floor(100000 + Math.random() * 900000).toString()
}

// 清理手机号：只保留数字字符，防止 URL 参数中包含额外字符（如字母）
const cleanPhoneNumber = (phone: string): string => {
    if (!phone) return ''
    // 只保留数字字符
    return phone.replace(/\D/g, '')
}

// 发送验证码
export const sendSMSController = async (req: Request, res: Response) =>
{
    try
    {
        const {phone: rawPhone} = req.body
        
        // 清理手机号：只保留数字字符，防止 URL 参数中包含额外字符（如字母）
        const phone = cleanPhoneNumber(rawPhone)

        if (!phone || !/^\d{11}$/.test(phone))
        {
            return res.status(400).json({result:'error',message:'Invalid phone number'})
        }

        const code = generateCode()
        const expiresAt = new Date(Date.now()+15*60*1000) // 15分钟后过期

        // 保存验证码到数据库
        const {error:insertError}= await supabase
            .from('verification_tokens')
            .insert
            ({
                context: 'phone-login',
                sent_to: phone,
                code,
                expires_at: expiresAt.toISOString(),
                used: false,
            })
        if (insertError)
        {
            throw insertError
        }

        // 发送短信（如果启用了sms）
        if (process.env.SMS_ENABLED === 'ENABLED')
        {
            try
            {
                await sendSMS(phone, code)
            } catch (smsError)
            {
                console.error('SMS sending failed:', smsError)
                // 计时短信发送失败，也返回成功（开发环境）
            }
        }

        // 开发环境返回验证码（方便测试）
        const response:any = {result:'ok'}
        if (process.env.NODE_ENV === 'development')
        {
            response.code = code
        }

        res.json(response)
    } catch(error:any)
    {
        console.error('Send SMS error:',error)
        res.status(500).json({result:'error',message:error.message || 'Failed to send SMS'})
    }
}

// 登录
export const signInController = async(req:Request, res:Response)=>
{
    try
    {
        const {phone: rawPhone,code}:SignInRequest = req.body

        if(!rawPhone || !code)
        {
            return res.status(400).json({result:'error', message:'Phone and code are required'})
        }
        
        // 清理手机号：只保留数字字符，防止 URL 参数中包含额外字符（如字母）
        const phone = cleanPhoneNumber(rawPhone)
        
        if (!phone || !/^\d{11}$/.test(phone))
        {
            return res.status(400).json({result:'error', message:'Invalid phone number format'})
        }

        // 查找验证码
        const {data:verificationToken,error: findError } = await supabase
            .from('verification_tokens')
            .select('*')
            .eq('context', 'phone-login')
            .eq('sent_to', phone)
            .eq('code',code)
            .eq('used', false)
            .single()
        
        if(findError || !verificationToken)
            {
                return res.status(400).json({result:'error',message: 'Invalid phone or code'})
            }

        // 检查是否过期
        if (new Date() > new Date(verificationToken.expires_at))
            {
                return res.status(400).json({result:'error',message:'Code expired'})
            }

        // 标记验证码为已使用
        await supabase
            .from('verification_tokens')
            .update({used:true})
            .eq('id',verificationToken.id)
        
        // 查找或创建用户
        let {data:user, error:userError} = await supabase 
            .from('users')
            .select('*')
            .eq('phone', phone)
            .single()
        
        if(userError && userError.code === 'PGRST116')
        {
            // 用户不存在，创建新用户
            const {data:newUser,error:createError} = await supabase
                .from('users')
                .insert
                ({
                    phone,
                    phone_verified:true,
                })
                .select()
                .single()
            
            if(createError) throw createError
            user = newUser
        } else if (userError)
        {
            throw userError
        } else
        {
            // 更新用户验证状态
            if(!user.phone_verified)
            {
                await supabase
                    .from('users')
                    .update({phone_verified:true})
                    .eq('id',user.id)
            }
        }

        // 生成认证 token
        const token = generateToken()
        const {error:tokenError} = await supabase
            .from('auth_tokens')
            .insert
            ({
                token,
                user_id: user.id,
                disabled: false,
            })
        
        if(tokenError) throw tokenError

        attachSessionCookie(req, res, user.id)

        res.json
        ({
            result: 'ok',
            auth_token: token,
            phone: user.phone,
            id: user.id,
            address_type: 'phone',
        })
    } catch (error:any)
    {
        console.error('Sign in error:',error)
        res.status(500).json({result:'error',message: error.message || 'Failed to sign in'})
    }
}

const isValidEmail = (email: string): boolean =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

/** POST /api/auth/send-email */
export const sendEmailController = async (req: Request, res: Response) => {
    try {
        const raw = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
        if (!raw || !isValidEmail(raw)) {
            return res.status(400).json({ result: 'error', message: 'Invalid email' })
        }

        const code = generateCode()
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000)

        const { error: insertError } = await supabase.from('verification_tokens').insert({
            context: 'email-login',
            sent_to: raw,
            code,
            expires_at: expiresAt.toISOString(),
            used: false,
        })
        if (insertError) throw insertError

        try {
            await sendEmailCode(raw, code)
        } catch (emailError) {
            console.error('Email sending failed:', emailError)
        }

        const response: any = { result: 'ok' }
        if (process.env.NODE_ENV === 'development') {
            response.code = code
        }
        res.json(response)
    } catch (error: any) {
        console.error('Send email error:', error)
        res.status(500).json({ result: 'error', message: error.message || 'Failed to send email' })
    }
}

/** POST /api/auth/signin-with-email */
export const signInWithEmailController = async (req: Request, res: Response) => {
    try {
        const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
        const code = typeof req.body?.code === 'string' ? req.body.code.trim() : ''

        if (!rawEmail || !code) {
            return res.status(400).json({ result: 'error', message: 'Email and code are required' })
        }
        if (!isValidEmail(rawEmail)) {
            return res.status(400).json({ result: 'error', message: 'Invalid email format' })
        }

        const { data: verificationToken, error: findError } = await supabase
            .from('verification_tokens')
            .select('*')
            .eq('context', 'email-login')
            .eq('sent_to', rawEmail)
            .eq('code', code)
            .eq('used', false)
            .single()

        if (findError || !verificationToken) {
            return res.status(400).json({ result: 'error', message: 'Invalid email or code' })
        }
        if (new Date() > new Date(verificationToken.expires_at)) {
            return res.status(400).json({ result: 'error', message: 'Code expired' })
        }

        await supabase
            .from('verification_tokens')
            .update({ used: true })
            .eq('id', verificationToken.id)

        let { data: user, error: userError } = await supabase
            .from('users')
            .select('*')
            .eq('email', rawEmail)
            .single()

        if (userError && userError.code === 'PGRST116') {
            const { data: newUser, error: createError } = await supabase
                .from('users')
                .insert({ email: rawEmail })
                .select()
                .single()
            if (createError) throw createError
            user = newUser
        } else if (userError) {
            throw userError
        }

        const token = generateToken()
        const { error: tokenError } = await supabase.from('auth_tokens').insert({
            token,
            user_id: user.id,
            disabled: false,
        })
        if (tokenError) throw tokenError

        attachSessionCookie(req, res, user.id)

        res.json({
            result: 'ok',
            auth_token: token,
            email: user.email,
            id: user.id,
            address_type: 'email',
        })
    } catch (error: any) {
        console.error('Email sign in error:', error)
        res.status(500).json({ result: 'error', message: error.message || 'Failed to sign in' })
    }
}

// 获取当前用户信息
export const getMeController = async (req: Request, res:Response) =>
{
    try
    {
        const user= (req as any).user as User

        if(!user)
        {
            return res.status(401).json({result:'error',message:'Unauthorized'})
        }

        // 检查是否为系统管理员
        const { data: systemAdmin } = await supabase
            .from('system_admins')
            .select('id')
            .eq('user_id', user.id)
            .maybeSingle()

        // 统一字段名：将 image_url 映射为 avatar（前端使用）
        // 同时移除敏感字段（password_hash）
        const userResponse: any = {
            ...user,
            avatar: user.avatar || user.image_url,  // 优先使用 avatar，否则使用 image_url
            isSystemAdmin: !!systemAdmin,  // 是否为系统管理员
            hasPhone: !!(user as any).phone,
            hasEmail: !!(user as any).email,
            hasSemi: !!(user as any).semi_id,
        }
        // 删除不需要返回的字段
        delete userResponse.image_url
        delete userResponse.password_hash  // 不返回密码哈希
        delete userResponse.encrypted_keys
        delete userResponse.evm_chain_active_key

        res.json(userResponse)
    } catch (error: any)
    {
        console.error('Get me error:' ,error)
        res.status(500).json({result:'error',message:error.message||'Failed to get user info'}) 
    }
}

// 根据 ID 获取用户信息（用于获取成员详情）
export const getUserByIdController = async (req: Request, res: Response) => {
    try {
        const { id } = req.params

        if (!id) {
            return res.status(400).json({ result: 'error', message: 'User ID is required' })
        }

        // 从数据库查询用户
        const { data: user, error: userError } = await supabase
            .from('users')
            .select('*')
            .eq('id', id)
            .single()

        if (userError || !user) {
            return res.status(404).json({ result: 'error', message: 'User not found' })
        }

        const { isSoftDeletedUser } = await import('../utils/userSoftDelete')
        if (isSoftDeletedUser(user)) {
            return res.json({
                result: 'ok',
                user: {
                    id: user.id,
                    name: '已注销用户',
                    avatar: null,
                    deleted: true,
                    deleted_at: user.deleted_at || null,
                },
            })
        }

        // 统一字段名：将 image_url 映射为 avatar（前端使用）
        // 同时移除敏感字段（password_hash）
        const userResponse: any = {
            ...user,
            avatar: user.avatar || user.image_url,  // 优先使用 avatar，否则使用 image_url
        }
        // 删除不需要返回的字段
        delete userResponse.image_url
        delete userResponse.password_hash  // 不返回密码哈希
        delete userResponse.encrypted_keys
        delete userResponse.evm_chain_active_key

        res.json({
            result: 'ok',
            user: userResponse
        })
    } catch (error: any) {
        console.error('Get user by ID error:', error)
        res.status(500).json({ result: 'error', message: error.message || 'Failed to get user info' })
    }
}

// 获取所有用户列表（用于任务指定参与人员）
export const getAllUsersController = async (req: AuthRequest, res: Response) => {
    try {
        // 从数据库查询所有用户（只返回 id 和 name；排除已注销）
        const { applyActiveUsersFilter, isSoftDeletedUser } = await import('../utils/userSoftDelete')
        let q = supabase
            .from('users')
            .select('id, name, phone, email, handle, deleted_at')
            .order('name', { ascending: true, nullsFirst: false })
        q = await applyActiveUsersFilter(q)

        const { data: users, error: usersError } = await q

        if (usersError) {
            return res.status(500).json({ result: 'error', message: usersError.message })
        }

        // 格式化返回数据
        const usersList = (users || [])
            .filter((user) => !isSoftDeletedUser(user))
            .map(user => ({
            id: user.id,
            name: user.name || user.phone || user.email || '未命名用户',
            phone: user.phone,
            email: user.email
        }))

        res.json({
            result: 'ok',
            users: usersList
        })
    } catch (error: any) {
        console.error('Get all users error:', error)
        res.status(500).json({ result: 'error', message: error.message || 'Failed to get users list' })
    }
}

// 更新用户资料
export interface UpdateProfileRequest {
  name?: string
  bio?: string
  avatar?: string
}

export const updateProfileController = async (req: Request, res: Response) => {
    try {
        const user = (req as any).user as User

        if (!user) {
            return res.status(401).json({ result: 'error', message: 'Unauthorized' })
        }

        const { name, bio ,avatar }: UpdateProfileRequest = req.body

        // 构建更新对象（只包含提供的字段）
        const updateData: any = {}
        if (name !== undefined) updateData.name = name
        if (bio !== undefined) updateData.bio = bio
        if (avatar !== undefined) updateData.avatar = avatar

        // 如果没有要更新的字段
        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({ result: 'error', message: 'No fields to update' })
        }

        // 更新用户信息
        const { data: updatedUser, error } = await supabase
            .from('users')
            .update(updateData)
            .eq('id', user.id)
            .select()
            .single()
        
        if (error) throw error

        res.json({
            result: 'ok',
            user: updatedUser
        })
    } catch (error: any) {
        console.error('Update profile error:', error)
        res.status(500).json({ result: 'error', message: error.message || 'Failed to update profile'})
    }
}

// 用户注册（使用密码）
export interface RegisterRequest {
    phone?: string
    email?: string
    password: string
    name?: string
}

export const registerController = async (req: Request, res: Response) => {
    try {
        const { phone: rawPhone, email, password, name }: RegisterRequest = req.body
        
        // 清理手机号：只保留数字字符，防止 URL 参数中包含额外字符（如字母）
        const phone = rawPhone ? cleanPhoneNumber(rawPhone) : undefined

        // 验证：必须提供手机号或邮箱，以及密码
        if (!password || password.length < 6) {
            return res.status(400).json({ 
                result: 'error', 
                message: '密码长度至少为6位' 
            })
        }

        if (!phone && !email) {
            return res.status(400).json({ 
                result: 'error', 
                message: '必须提供手机号或邮箱' 
            })
        }

        // 验证手机号格式
        if (phone && !/^\d{11}$/.test(phone)) {
            return res.status(400).json({ 
                result: 'error', 
                message: '手机号格式不正确' 
            })
        }

        // 验证邮箱格式
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ 
                result: 'error', 
                message: '邮箱格式不正确' 
            })
        }

        // 检查用户是否已存在
        let existingUser = null
        if (phone) {
            const { data } = await supabase
                .from('users')
                .select('id')
                .eq('phone', phone)
                .single()
            if (data) existingUser = data
        }
        
        if (!existingUser && email) {
            const { data } = await supabase
                .from('users')
                .select('id')
                .eq('email', email)
                .single()
            if (data) existingUser = data
        }

        if (existingUser) {
            return res.status(400).json({ 
                result: 'error', 
                message: phone ? '该手机号已被注册' : '该邮箱已被注册' 
            })
        }

        // 生成密码哈希
        const passwordHash = await hashPassword(password)

        // 创建新用户
        const userData: any = {
            password_hash: passwordHash,
            phone_verified: false,
        }
        
        if (phone) userData.phone = phone
        if (email) userData.email = email
        if (name) userData.name = name

        const { data: newUser, error: createError } = await supabase
            .from('users')
            .insert(userData)
            .select()
            .single()

        if (createError) {
            console.error('Create user error:', createError)
            throw createError
        }

        // 生成认证 token
        const token = generateToken()
        const { error: tokenError } = await supabase
            .from('auth_tokens')
            .insert({
                token,
                user_id: newUser.id,
                disabled: false,
            })

        if (tokenError) throw tokenError

        // 统一字段名：将 image_url 映射为 avatar
        const userResponse: any = {
            ...newUser,
            avatar: newUser.avatar || newUser.image_url,
        }
        delete userResponse.image_url
        delete userResponse.password_hash  // 不返回密码哈希

        res.json({
            result: 'ok',
            auth_token: token,
            user: userResponse,
            address_type: phone ? 'phone' : 'email',
        })
    } catch (error: any) {
        console.error('Register error:', error)
        res.status(500).json({ 
            result: 'error', 
            message: error.message || '注册失败' 
        })
    }
}

// 密码登录
export interface PasswordLoginRequest {
    phone?: string
    email?: string
    password: string
}

export const passwordLoginController = async (req: Request, res: Response) => {
    try {
        const { phone: rawPhone, email, password }: PasswordLoginRequest = req.body
        
        // 清理手机号：只保留数字字符，防止 URL 参数中包含额外字符（如字母）
        const phone = rawPhone ? cleanPhoneNumber(rawPhone) : undefined

        if (!password) {
            return res.status(400).json({ 
                result: 'error', 
                message: '密码不能为空' 
            })
        }

        if (!phone && !email) {
            return res.status(400).json({ 
                result: 'error', 
                message: '必须提供手机号或邮箱' 
            })
        }

        // 查找用户
        let user = null
        if (phone) {
            const { data, error } = await supabase
                .from('users')
                .select('*')
                .eq('phone', phone)
                .single()
            if (error && error.code !== 'PGRST116') throw error
            user = data
        } else if (email) {
            const { data, error } = await supabase
                .from('users')
                .select('*')
                .eq('email', email)
                .single()
            if (error && error.code !== 'PGRST116') throw error
            user = data
        }

        if (!user || !user.password_hash) {
            return res.status(400).json({ 
                result: 'error', 
                message: '用户不存在或未设置密码' 
            })
        }

        // 验证密码
        const isValid = await verifyPassword(password, user.password_hash)
        if (!isValid) {
            return res.status(400).json({ 
                result: 'error', 
                message: '密码错误' 
            })
        }

        // 生成认证 token
        const token = generateToken()
        const { error: tokenError } = await supabase
            .from('auth_tokens')
            .insert({
                token,
                user_id: user.id,
                disabled: false,
            })

        if (tokenError) throw tokenError

        // 统一字段名：将 image_url 映射为 avatar
        const userResponse: any = {
            ...user,
            avatar: user.avatar || user.image_url,
        }
        delete userResponse.image_url
        delete userResponse.password_hash  // 不返回密码哈希

        res.json({
            result: 'ok',
            auth_token: token,
            user: userResponse,
            address_type: phone ? 'phone' : 'email',
        })
    } catch (error: any) {
        console.error('Password login error:', error)
        res.status(500).json({ 
            result: 'error', 
            message: error.message || '登录失败' 
        })
    }
}

// 设置密码（验证码验证后）
export interface SetPasswordRequest {
    phone: string
    code: string
    password: string
}

export const setPasswordController = async (req: Request, res: Response) => {
    try {
        const { phone: rawPhone, code, password }: SetPasswordRequest = req.body

        if (!rawPhone || !code || !password) {
            return res.status(400).json({ 
                result: 'error', 
                message: '手机号、验证码和密码都是必需的' 
            })
        }
        
        // 清理手机号：只保留数字字符，防止 URL 参数中包含额外字符（如字母）
        const phone = cleanPhoneNumber(rawPhone)

        if (!phone || !/^\d{11}$/.test(phone)) {
            return res.status(400).json({ 
                result: 'error', 
                message: '手机号格式不正确' 
            })
        }

        if (password.length < 6) {
            return res.status(400).json({ 
                result: 'error', 
                message: '密码长度至少为6位' 
            })
        }

        // 查找验证码
        const { data: verificationToken, error: findError } = await supabase
            .from('verification_tokens')
            .select('*')
            .eq('context', 'phone-login')
            .eq('sent_to', phone)
            .eq('code', code)
            .eq('used', false)
            .single()
        
        if (findError || !verificationToken) {
            return res.status(400).json({ 
                result: 'error', 
                message: '验证码无效' 
            })
        }

        // 检查是否过期
        if (new Date() > new Date(verificationToken.expires_at)) {
            return res.status(400).json({ 
                result: 'error', 
                message: '验证码已过期' 
            })
        }

        // 标记验证码为已使用
        await supabase
            .from('verification_tokens')
            .update({ used: true })
            .eq('id', verificationToken.id)

        // 查找用户
        let { data: user, error: userError } = await supabase 
            .from('users')
            .select('*')
            .eq('phone', phone)
            .single()
        
        if (userError && userError.code === 'PGRST116') {
            // 用户不存在，创建新用户
            const passwordHash = await hashPassword(password)
            const { data: newUser, error: createError } = await supabase
                .from('users')
                .insert({
                    phone,
                    phone_verified: true,
                    password_hash: passwordHash,
                })
                .select()
                .single()
            
            if (createError) throw createError
            user = newUser
        } else if (userError) {
            throw userError
        } else {
            // 用户存在，更新密码
            const passwordHash = await hashPassword(password)
            const { data: updatedUser, error: updateError } = await supabase
                .from('users')
                .update({
                    password_hash: passwordHash,
                    phone_verified: true,
                })
                .eq('id', user.id)
                .select()
                .single()
            
            if (updateError) throw updateError
            user = updatedUser
        }

        // 生成认证 token
        const token = generateToken()
        const { error: tokenError } = await supabase
            .from('auth_tokens')
            .insert({
                token,
                user_id: user.id,
                disabled: false,
            })

        if (tokenError) throw tokenError

        // 统一字段名：将 image_url 映射为 avatar
        const userResponse: any = {
            ...user,
            avatar: user.avatar || user.image_url,
        }
        delete userResponse.image_url
        delete userResponse.password_hash  // 不返回密码哈希

        res.json({
            result: 'ok',
            auth_token: token,
            user: userResponse,
            address_type: 'phone',
        })
    } catch (error: any) {
        console.error('Set password error:', error)
        res.status(500).json({ 
            result: 'error', 
            message: error.message || '设置密码失败' 
        })
    }
}

// 同步 semi 用户信息到 mycoseed
export interface SyncFromSemiRequest {
    id: string
    phone?: string
    email?: string
    handle?: string
    image_url?: string
    evm_chain_address?: string
    evm_chain_active_key?: string
    encrypted_keys?: any
    remaining_gas_credits?: number
    total_used_gas_credits?: number
    can_send_badge?: boolean
}

/**
 * 与 POST /sync-from-semi、OAuth 回调共用：仅按 semi_id 查找或新建。
 * 不按 phone / email / handle 自动并号；唯一字段若已被其它用户占用则跳过写入。
 */
async function isFieldTaken(
    column: 'phone' | 'email' | 'handle',
    value: string,
    exceptUserId?: string
): Promise<boolean> {
    const { data, error } = await supabase
        .from('users')
        .select('id')
        .eq(column, value)
        .maybeSingle()
    if (error) throw error
    if (!data) return false
    if (exceptUserId && data.id === exceptUserId) return false
    return true
}

export async function resolveUserFromSemiPayload(semiUserData: SyncFromSemiRequest): Promise<any> {
    if (!semiUserData.id) {
        throw new Error('Semi user ID is required')
    }

    const { data: existing, error: findError } = await supabase
        .from('users')
        .select('*')
        .eq('semi_id', semiUserData.id)
        .maybeSingle()
    if (findError) throw findError

    if (!existing) {
        const phone = semiUserData.phone?.trim() || null
        const email = semiUserData.email?.trim() || null
        const handle = semiUserData.handle?.trim() || null

        const insertData: Record<string, any> = {
            semi_id: semiUserData.id,
            name: handle || null,
            image_url: semiUserData.image_url || null,
            evm_chain_address: semiUserData.evm_chain_address || null,
            evm_chain_active_key: semiUserData.evm_chain_active_key || null,
            encrypted_keys: semiUserData.encrypted_keys || null,
            phone_verified: false,
        }

        if (phone && !(await isFieldTaken('phone', phone))) {
            insertData.phone = phone
            insertData.phone_verified = true
        }
        if (email && !(await isFieldTaken('email', email))) {
            insertData.email = email
        }
        if (handle && !(await isFieldTaken('handle', handle))) {
            insertData.handle = handle
        }

        const { data: newUser, error: createError } = await supabase
            .from('users')
            .insert(insertData)
            .select()
            .single()

        if (createError) throw createError
        return newUser
    }

    const updateData: Record<string, any> = {}
    const user = existing

    if (semiUserData.image_url) updateData.image_url = semiUserData.image_url
    if (semiUserData.evm_chain_address) updateData.evm_chain_address = semiUserData.evm_chain_address
    if (semiUserData.evm_chain_active_key) updateData.evm_chain_active_key = semiUserData.evm_chain_active_key
    if (semiUserData.encrypted_keys) updateData.encrypted_keys = semiUserData.encrypted_keys

    const nextHandle = semiUserData.handle?.trim()
    if (nextHandle) {
        if (!user.name) updateData.name = nextHandle
        if (
            nextHandle !== user.handle &&
            !(await isFieldTaken('handle', nextHandle, user.id))
        ) {
            updateData.handle = nextHandle
        }
    }

    const nextEmail = semiUserData.email?.trim()
    if (nextEmail && nextEmail !== user.email && !(await isFieldTaken('email', nextEmail, user.id))) {
        updateData.email = nextEmail
    }

    const nextPhone = semiUserData.phone?.trim()
    if (nextPhone && nextPhone !== user.phone && !(await isFieldTaken('phone', nextPhone, user.id))) {
        updateData.phone = nextPhone
        updateData.phone_verified = true
    }

    if (Object.keys(updateData).length === 0) return user

    const { data: updatedUser, error: updateError } = await supabase
        .from('users')
        .update(updateData)
        .eq('id', user.id)
        .select()
        .single()

    if (updateError) throw updateError
    return updatedUser
}

export const syncFromSemiController = async (req: Request, res: Response) => {
    try {
        const semiUserData: SyncFromSemiRequest = req.body 

        // 验证必要字段
        if (!semiUserData.id) {
            return res.status(400).json({ result: 'error', message: 'Semi user ID is required'})
        }

        const user = await resolveUserFromSemiPayload(semiUserData)
        
        // 生成 mycoseed 的 auth_token
        const token = generateToken()
        const { error: tokenError } = await supabase
            .from('auth_tokens')
            .insert({
                token,
                user_id: user.id,
                disabled: false,
            })

        if (tokenError) throw tokenError

        // 返回结果
        res.json({
            result: 'ok',
            auth_token: token,
            user: {
                ...user,
                avatar: user.avatar || user.image_url
            }
        })
    } catch (error: any) {
        console.error('Sync from Semi error:', error)
        res.status(500).json({ result: 'error', message: error.message || 'Failed to sync user from Semi'})
    }
}

// ==================== 开发者免验登录 ====================
// [DEV_BYPASS] 仅在 DEV_BYPASS_AUTH=true 且 NODE_ENV !== 'production' 时可用
// 删除提示：搜索 [DEV_BYPASS] 标记可定位所有绕过代码

const DEV_USERS = [
    {
        phone: '18800000001',
        name: '开发者A（发包方）',
        evm_chain_address: '0xDevA00000000000000000000000000000000001',
        semi_id: 'DEV_SEMI_ID_A',
    },
    {
        phone: '18800000002',
        name: '开发者B（接包方）',
        evm_chain_address: '0xDevB00000000000000000000000000000000002',
        semi_id: 'DEV_SEMI_ID_B',
    },
] as const

export const devLoginController = async (req: Request, res: Response) => {
    try {
        if (!DEV_BYPASS_AUTH) {
            return res.status(403).json({ result: 'error', message: '开发者免验登录未启用' })
        }

        const { userIndex } = req.body as { userIndex?: number }
        const idx = typeof userIndex === 'number' ? userIndex : 0
        if (idx < 0 || idx >= DEV_USERS.length) {
            return res.status(400).json({ result: 'error', message: `userIndex 须为 0-${DEV_USERS.length - 1}` })
        }

        const devUser = DEV_USERS[idx]

        let { data: user, error: userError } = await supabase
            .from('users')
            .select('*')
            .eq('phone', devUser.phone)
            .single()

        if (userError && userError.code === 'PGRST116') {
            const { data: newUser, error: createError } = await supabase
                .from('users')
                .insert({
                    phone: devUser.phone,
                    name: devUser.name,
                    phone_verified: true,
                    evm_chain_address: devUser.evm_chain_address,
                    semi_id: devUser.semi_id,
                })
                .select()
                .single()

            if (createError) throw createError
            user = newUser
        } else if (userError) {
            throw userError
        } else {
            const updateData: Record<string, any> = {}
            if (user.name !== devUser.name) updateData.name = devUser.name
            if (!user.evm_chain_address) updateData.evm_chain_address = devUser.evm_chain_address
            if (!user.semi_id) updateData.semi_id = devUser.semi_id
            if (!user.phone_verified) updateData.phone_verified = true
            if (Object.keys(updateData).length > 0) {
                const { data: updated, error: updateError } = await supabase
                    .from('users')
                    .update(updateData)
                    .eq('id', user.id)
                    .select()
                    .single()
                if (updateError) throw updateError
                user = updated
            }
        }

        const token = generateToken()
        const { error: tokenError } = await supabase
            .from('auth_tokens')
            .insert({ token, user_id: user.id, disabled: false })
        if (tokenError) throw tokenError

        const userResponse: any = { ...user, avatar: user.avatar || user.image_url }
        delete userResponse.image_url
        delete userResponse.password_hash

        const sessionSecret = process.env.SESSION_SECRET
        if (sessionSecret) {
            const redirectUri = process.env.REDIRECT_URI || ''
            const returnOrigin = resolveReturnOrigin(
                req.headers.origin as string | undefined,
                (req.body as { return_origin?: string })?.return_origin
            )
            let { secure, sameSite, domain } = cookieOptsForFrontend(redirectUri, returnOrigin)
            // 本地 http 前端（经 Nuxt 反代）无法保存 Secure Cookie
            if (returnOrigin.startsWith('http://')) secure = false
            const sessionCookie = createSessionCookie({
                userId: user.id,
                sessionSecret,
                secure,
                sameSite,
                domain,
                maxAgeSeconds: Number(process.env.SESSION_MAX_AGE_SECONDS || String(60 * 60 * 24 * 30)),
            })
            res.setHeader('Set-Cookie', sessionCookie)
            console.log(`[DEV_BYPASS] session cookie secure=${secure} sameSite=${sameSite} origin=${returnOrigin}`)
        }

        console.log(`[DEV_BYPASS] 开发者登录: ${devUser.name} (${devUser.phone})`)
        res.json({ result: 'ok', auth_token: token, user: userResponse, address_type: 'phone' })
    } catch (error: any) {
        console.error('Dev login error:', error)
        res.status(500).json({ result: 'error', message: error.message || '开发者登录失败' })
    }
}

/**
 * Semi OAuth2 Authorization Code + PKCE (Hola-aligned)
 * GET /api/auth/semi/login
 */
export const semiOauthLoginController = async (req: Request, res: Response) => {
    const mode = String((req.query as any)?.mode || 'login') === 'link' ? 'link' : 'login'
    let linkUserId: string | undefined

    if (mode === 'link') {
        const sessionSecret = process.env.SESSION_SECRET
        if (!sessionSecret) {
            return res.status(500).json({ result: 'error', message: 'SESSION_SECRET missing' })
        }
        const session = getSession(req as any, sessionSecret)
        if (!session?.uid) {
            return res.status(401).send('关联 Semi 需要先登录 BAI')
        }
        const { data: me, error: meErr } = await supabase
            .from('users')
            .select('*')
            .eq('id', session.uid)
            .maybeSingle()
        const { isSoftDeletedUser } = await import('../utils/userSoftDelete')
        if (meErr || !me || isSoftDeletedUser(me)) {
            return res.status(401).send('关联 Semi 需要先登录 BAI')
        }
        linkUserId = me.id
    }

    const semiClientId = process.env.SEMI_CLIENT_ID
    const semiFrontendUrl = process.env.SEMI_FRONTEND_URL
    const envRedirectUri = process.env.REDIRECT_URI
    const queryRedirectUri = (req.query as any)?.redirect_uri as string | undefined
    let redirectUri = envRedirectUri

    if (queryRedirectUri && envRedirectUri) {
        try {
            const qUrl = new URL(queryRedirectUri)
            const eUrl = new URL(envRedirectUri)
            if (qUrl.pathname === eUrl.pathname && qUrl.protocol === eUrl.protocol) {
                redirectUri = queryRedirectUri
            }
        } catch {}
    }

    if (!semiClientId || !semiFrontendUrl || !redirectUri) {
        return res.status(500).json({ result: 'error', message: 'Semi OAuth env vars missing (SEMI_CLIENT_ID/SEMI_FRONTEND_URL/REDIRECT_URI)' })
    }

    const scope = process.env.SEMI_OAUTH_SCOPES || 'openid profile wallet'
    const state = randomBase64url(16)
    const codeVerifier = randomBase64url(32)
    const codeChallenge = sha256Base64url(codeVerifier)

    const authz = new URL('/oauth/authorize', semiFrontendUrl)
    authz.searchParams.set('response_type', 'code')
    authz.searchParams.set('client_id', semiClientId)
    authz.searchParams.set('redirect_uri', redirectUri)
    authz.searchParams.set('scope', scope)
    authz.searchParams.set('state', state)
    authz.searchParams.set('code_challenge', codeChallenge)
    authz.searchParams.set('code_challenge_method', 'S256')

    const queryReturnOrigin = (req.query as { return_origin?: string }).return_origin
    const headerOrigin = req.headers.origin
    const returnOrigin = resolveReturnOrigin(queryReturnOrigin, headerOrigin)
    const { secure, sameSite, domain } = cookieOptsForFrontend(redirectUri, returnOrigin)
    res.setHeader(
        'Set-Cookie',
        createPkceCookie({
            state,
            verifier: codeVerifier,
            returnOrigin,
            mode,
            linkUserId,
            secure,
            sameSite,
            domain,
        })
    )
    return res.redirect(302, authz.toString())
}

/**
 * Semi OAuth2 callback
 * GET /api/auth/semi/callback?code=...&state=...
 */
export const semiOauthCallbackController = async (req: Request, res: Response) => {
    try {
    const { code, state, error } = req.query as any
    if (error) {
        return res.status(400).send(`OAuth授权失败: ${String(error)}`)
    }
    if (!code || !state) {
        return res.status(400).send('无效的 OAuth 回调参数')
    }

    const semiClientId = process.env.SEMI_CLIENT_ID
    const semiClientSecret = process.env.SEMI_CLIENT_SECRET
    const semiBackendUrl = process.env.SEMI_BACKEND_URL || process.env.SEMI_BACKEND_BASE_URL
    const redirectUri = process.env.REDIRECT_URI
    const sessionSecret = process.env.SESSION_SECRET

    if (!semiClientId || !semiClientSecret || !semiBackendUrl || !redirectUri || !sessionSecret) {
        return res.status(500).send('服务端 OAuth 配置缺失（SEMI_CLIENT_ID/SEMI_CLIENT_SECRET/SEMI_BACKEND_URL 或 SEMI_BACKEND_BASE_URL/REDIRECT_URI/SESSION_SECRET）')
    }

    // PKCE state cookie (mycoseed_pkce) is HttpOnly; validate state below
    const pk = getPkceCookie(req as any)
    if (!pk || pk.state !== String(state)) {
        return res.status(400).send('state 不匹配或已过期，请重新登录')
    }

    const returnOrigin = resolveReturnOrigin(pk.returnOrigin) || getDefaultFrontendOrigin()
    const { secure, sameSite, domain, crossSite } = cookieOptsForFrontend(redirectUri, returnOrigin)

    // Exchange code -> token
    const tokenRes = await fetch(new URL('/oauth/token', semiBackendUrl).toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            grant_type: 'authorization_code',
            code: String(code),
            client_id: semiClientId,
            client_secret: semiClientSecret,
            redirect_uri: redirectUri,
            code_verifier: pk.verifier,
        }),
    })

    if (!tokenRes.ok) {
        const raw = await tokenRes.text().catch(() => '')
        return res.status(400).send(`令牌交换失败: ${raw.slice(0, 300)}`)
    }
    let tokenData: any
    try {
        tokenData = await tokenRes.json()
    } catch {
        return res.status(400).send('令牌交换失败：响应不是合法 JSON')
    }
    const accessToken = tokenData.access_token as string | undefined
    if (!accessToken) {
        return res.status(400).send('令牌交换失败：未返回 access_token')
    }

    // Fetch userinfo
    const userinfoRes = await fetch(new URL('/oauth/userinfo', semiBackendUrl).toString(), {
        headers: { Authorization: `Bearer ${accessToken}` },
    })
    if (!userinfoRes.ok) {
        const raw = await userinfoRes.text().catch(() => '')
        return res.status(400).send(`获取用户信息失败: ${raw.slice(0, 300)}`)
    }
    let userinfo: any
    try {
        userinfo = await userinfoRes.json()
    } catch {
        return res.status(400).send('获取用户信息失败：响应不是合法 JSON')
    }

    const semiPayload: SyncFromSemiRequest = {
        id: String(userinfo.sub || ''),
        phone: typeof userinfo.phone === 'string' ? userinfo.phone : undefined,
        email: typeof userinfo.email === 'string' ? userinfo.email : undefined,
        handle: userinfo.handle,
        image_url:
            typeof userinfo.picture === 'string'
                ? userinfo.picture
                : typeof userinfo.image_url === 'string'
                  ? userinfo.image_url
                  : undefined,
        evm_chain_address: userinfo.wallet_address,
    }
    if (!semiPayload.id) {
        return res.status(400).send('Semi userinfo 缺少 sub')
    }

    // Link mode: attach Semi to current BAI user; do not switch UUID
    if (pk.mode === 'link') {
        if (!pk.linkUserId) {
            return res.status(400).send('关联会话已失效，请重新从设置页发起关联')
        }
        const linked = await linkSemiToUser(pk.linkUserId, semiPayload)
        res.setHeader('Set-Cookie', clearPkceCookie({ secure, sameSite, domain }))
        if (!linked.ok) {
            const dest = new URL(
                `/settings?link_error=${encodeURIComponent(linked.message)}`,
                returnOrigin
            ).toString()
            return res.redirect(302, dest)
        }
        const dest = new URL('/settings?linked=semi', returnOrigin).toString()
        return res.redirect(302, dest)
    }

    let user: any
    try {
        user = await resolveUserFromSemiPayload(semiPayload)
    } catch (e: unknown) {
        const msg =
            e && typeof e === 'object' && 'message' in e
                ? String((e as { message?: string }).message)
                : String(e)
        return res.status(500).send(`同步用户失败: ${msg}`)
    }

    {
        const { isSoftDeletedUser } = await import('../utils/userSoftDelete')
        if (isSoftDeletedUser(user)) {
            return res.status(403).send('该账号已注销')
        }
    }

    // Set session cookie
    const sessionCookie = createSessionCookie({
        userId: user.id,
        sessionSecret,
        secure,
        sameSite,
        domain,
        maxAgeSeconds: Number(process.env.SESSION_MAX_AGE_SECONDS || String(60 * 60 * 24 * 30)),
    })

    res.setHeader('Set-Cookie', [
        clearPkceCookie({ secure, sameSite, domain }),
        sessionCookie,
    ])

    console.log(`[semi/callback] user=${user.id} crossSite=${crossSite} sameSite=${sameSite} secure=${secure} domain=${domain || '(none)'}`)

    // Decide redirect — same BAI origin the user started login from
    const needsProfileSetup = !user.name && !user.handle
    const dest = new URL(needsProfileSetup ? '/profile/setup' : '/', returnOrigin).toString()
    return res.redirect(302, dest)
    } catch (err: unknown) {
        console.error('[semi/callback] fatal', err)
        const msg =
            err && typeof err === 'object' && 'message' in err
                ? String((err as { message?: string }).message)
                : String(err)
        if (!res.headersSent) {
            res.status(500).send(`OAuth回调异常: ${msg}`)
        }
    }
}

export const logoutController = async (_req: Request, res: Response) => {
    const redirectUri = process.env.REDIRECT_URI || ''
    const frontendUrl = process.env.FRONTEND_URL || ''
    const secure = (frontendUrl || redirectUri).startsWith('https://')
    const backendOrigin = redirectUri ? new URL(redirectUri).origin : ''
    const frontendOrigin = frontendUrl ? new URL(frontendUrl).origin : ''
    const crossSite = !!(backendOrigin && frontendOrigin && backendOrigin !== frontendOrigin)
    const sameSite = (crossSite && secure) ? 'None' as const : ((process.env.SESSION_SAMESITE as any) || 'Lax' as const)
    const domain = process.env.SESSION_DOMAIN
    res.setHeader('Set-Cookie', clearSessionCookie({ secure, sameSite, domain }))
    return res.json({ result: 'ok' })
}