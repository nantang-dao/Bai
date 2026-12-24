<template>
  <div class="w-full max-w-[420px] mx-auto px-4">
    <div class="bg-white rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.08)] border border-slate-100 px-8 py-9">
      <!-- Brand -->
      <div class="flex items-center gap-2.5 mb-7">
        <img
          src="/images/nanaland-logo.svg"
          alt="nanaland"
          class="w-9 h-9 rounded-xl object-cover"
        />
        <span class="text-[22px] font-semibold tracking-tight text-[#9E3D07]">nanaland</span>
      </div>

      <h1 class="text-[28px] font-bold text-slate-900 mb-6 leading-tight">登录 BAI</h1>

      <!-- Semi -->
      <button
        type="button"
        data-testid="semi-login"
        class="w-full h-11 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium text-[15px] hover:bg-slate-50 transition-colors flex items-center justify-center gap-2"
        @click="handleOAuth2Login"
      >
        使用 Semi 继续
      </button>

      <div class="relative my-6">
        <div class="absolute inset-0 flex items-center">
          <div class="w-full border-t border-slate-200" />
        </div>
        <div class="relative flex justify-center text-xs">
          <span class="bg-white px-3 text-slate-400">或</span>
        </div>
      </div>

      <!-- Tabs -->
      <div class="flex gap-1 p-1 mb-5 rounded-lg bg-slate-100">
        <button
          type="button"
          data-testid="tab-phone"
          class="flex-1 h-9 rounded-md text-sm font-medium transition-colors"
          :class="tab === 'phone' ? 'bg-white text-slate-900' : 'text-slate-500 hover:text-slate-700'"
          @click="tab = 'phone'"
        >
          手机
        </button>
        <button
          type="button"
          data-testid="tab-email"
          class="flex-1 h-9 rounded-md text-sm font-medium transition-colors"
          :class="tab === 'email' ? 'bg-white text-slate-900' : 'text-slate-500 hover:text-slate-700'"
          @click="tab = 'email'"
        >
          邮箱
        </button>
      </div>

      <!-- Phone / Email form -->
      <form class="flex flex-col gap-4" @submit.prevent="handleSubmit">
        <div v-if="tab === 'phone'" class="space-y-1.5">
          <label class="block text-sm font-semibold text-slate-700">手机号</label>
          <input
            v-model="phone"
            data-testid="input-phone"
            type="tel"
            inputmode="numeric"
            maxlength="11"
            placeholder="请输入 11 位手机号"
            class="w-full h-11 px-3 rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            :disabled="loading"
          />
        </div>
        <div v-else class="space-y-1.5">
          <label class="block text-sm font-semibold text-slate-700">邮箱</label>
          <input
            v-model="email"
            data-testid="input-email"
            type="email"
            placeholder="name@example.com"
            class="w-full h-11 px-3 rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            :disabled="loading"
          />
        </div>

        <div class="space-y-1.5">
          <label class="block text-sm font-semibold text-slate-700">验证码</label>
          <div class="flex gap-2">
            <input
              v-model="code"
              data-testid="input-code"
              type="text"
              inputmode="numeric"
              maxlength="6"
              placeholder="6 位验证码"
              class="flex-1 h-11 px-3 rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              :disabled="loading"
            />
            <button
              type="button"
              data-testid="send-code"
              class="shrink-0 h-11 px-3 rounded-lg border border-slate-200 text-sm font-medium text-blue-600 hover:bg-blue-50 disabled:text-slate-400 disabled:hover:bg-transparent transition-colors"
              :disabled="loading || countdown > 0 || !canSendCode"
              @click="handleSendCode"
            >
              {{ countdown > 0 ? `${countdown}s` : '获取验证码' }}
            </button>
          </div>
        </div>

        <button
          type="submit"
          data-testid="submit-login"
          class="w-full h-11 mt-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold text-[15px] transition-colors"
          :disabled="loading || !canSubmit"
        >
          {{ loading ? '登录中...' : '登录' }}
        </button>
      </form>

      <p class="mt-5 text-center text-sm text-slate-400">
        验证即注册，无需单独创建账号
      </p>

      <button
        type="button"
        class="mt-4 w-full text-sm text-slate-500 hover:text-slate-700"
        @click="router.push('/')"
      >
        返回地图
      </button>

      <!-- [DEV_BYPASS] -->
      <div v-if="isDev" class="mt-6 pt-5 border-t border-dashed border-amber-300">
        <div class="text-center text-sm font-bold text-amber-600 mb-3">开发者免验登录</div>
        <div class="flex gap-2">
          <button
            type="button"
            class="flex-1 h-9 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-sm disabled:opacity-60"
            :disabled="devLoggingIn"
            @click="handleDevLogin(0)"
          >
            {{ devLoggingIn ? '登录中...' : '开发者 A' }}
          </button>
          <button
            type="button"
            class="flex-1 h-9 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-sm disabled:opacity-60"
            :disabled="devLoggingIn"
            @click="handleDevLogin(1)"
          >
            {{ devLoggingIn ? '登录中...' : '开发者 B' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useToast } from '~/composables/useToast'
import { useUserStore } from '~/stores/user'
import { apiUrl, resolvePublicApiBase } from '~/utils/publicApiBase'

definePageMeta({
  layout: 'unauth',
})

const router = useRouter()
const toast = useToast()
const config = useRuntimeConfig()
const userStore = useUserStore()
const { sendSMS, sendEmailCode, signIn, signInWithEmail, devLogin } = useApi()

const tab = ref<'phone' | 'email'>('phone')
const phone = ref('')
const email = ref('')
const code = ref('')
const loading = ref(false)
const countdown = ref(0)
const devLoggingIn = ref(false)
let countdownTimer: ReturnType<typeof setInterval> | null = null

const isDev = computed(() => {
  if (import.meta.server) return false
  if (import.meta.dev) return true
  const url = config.public.apiUrl || ''
  return url.includes('localhost') || url.includes('127.0.0.1')
})

const canSendCode = computed(() => {
  if (tab.value === 'phone') return /^\d{11}$/.test(phone.value.trim())
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())
})

const canSubmit = computed(() => canSendCode.value && /^\d{6}$/.test(code.value.trim()))

const startCountdown = () => {
  if (countdownTimer) clearInterval(countdownTimer)
  countdown.value = 60
  countdownTimer = setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0 && countdownTimer) {
      clearInterval(countdownTimer)
      countdownTimer = null
    }
  }, 1000)
}

onBeforeUnmount(() => {
  if (countdownTimer) clearInterval(countdownTimer)
})

const mapUser = (raw: Record<string, unknown>) => ({
  id: String(raw.id),
  phone: raw.phone as string | undefined,
  email: raw.email as string | undefined,
  handle: raw.handle as string | undefined,
  name: raw.name as string | undefined,
  bio: raw.bio as string | undefined,
  avatar: (raw.avatar || raw.image_url) as string | undefined,
  phone_verified: Boolean(raw.phone_verified ?? true),
  isSystemAdmin: Boolean(raw.isSystemAdmin),
  userType: 'member' as const,
  isProfileSetup: !!(raw.name || raw.handle),
})

const finishLogin = async () => {
  await userStore.getUser(true)
  if (!userStore.user) {
    throw new Error('登录成功但会话未生效，请确认 SESSION_SECRET 已配置')
  }
  toast.add({
    title: '登录成功',
    description: `已登录为 ${userStore.user.name || userStore.user.phone || userStore.user.email || '用户'}`,
    color: 'green',
  })
  await router.push('/')
}

const handleSendCode = async () => {
  if (!canSendCode.value || countdown.value > 0) return
  loading.value = true
  try {
    if (tab.value === 'phone') {
      const data = await sendSMS(phone.value.trim()) as { result: string; code?: string }
      toast.add({
        title: '验证码已发送',
        description: data.code ? `开发环境验证码：${data.code}` : '请查收短信',
        color: 'green',
      })
      if (data.code) code.value = data.code
    } else {
      const data = await sendEmailCode(email.value.trim()) as { result: string; code?: string }
      toast.add({
        title: '验证码已发送',
        description: data.code ? `开发环境验证码：${data.code}` : '请查收邮件',
        color: 'green',
      })
      if (data.code) code.value = data.code
    }
    startCountdown()
  } catch (error: any) {
    toast.add({ title: '发送失败', description: error.message || '请稍后重试', color: 'red' })
  } finally {
    loading.value = false
  }
}

const handleSubmit = async () => {
  if (!canSubmit.value) return
  loading.value = true
  try {
    if (tab.value === 'phone') {
      const data = await signIn(phone.value.trim(), code.value.trim())
      if (data.result !== 'ok') throw new Error('登录失败')
    } else {
      const data = await signInWithEmail(email.value.trim(), code.value.trim())
      if (data.result !== 'ok') throw new Error('登录失败')
    }
    await finishLogin()
  } catch (error: any) {
    toast.add({ title: '登录失败', description: error.message || '请检查验证码', color: 'red' })
  } finally {
    loading.value = false
  }
}

const handleDevLogin = async (userIndex: number) => {
  devLoggingIn.value = true
  try {
    const data = await devLogin(userIndex)
    if (!data.auth_token) throw new Error('未返回登录凭证')
    if (data.user) userStore.setUser(mapUser(data.user))
    await finishLogin()
  } catch (error: any) {
    toast.add({ title: '开发者登录失败', description: error.message, color: 'red' })
  } finally {
    devLoggingIn.value = false
  }
}

const handleOAuth2Login = () => {
  const base = resolvePublicApiBase(config.public.apiUrl as string)
  const returnOrigin = encodeURIComponent(window.location.origin)
  window.location.href = apiUrl(`/api/auth/semi/login?return_origin=${returnOrigin}`, base)
}
</script>
