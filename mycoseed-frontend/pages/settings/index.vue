<template>
  <div class="min-h-screen bg-background pb-24">
    <!-- 顶部导航 -->
    <header class="sticky top-0 z-40 bg-card border-b border-border px-4 py-3 flex items-center justify-between">
      <button
        class="p-2 -ml-2 rounded-xl hover:bg-input-bg text-text-title transition-colors"
        @click="router.back()"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <h1 class="text-lg font-bold text-text-title">设置</h1>
      <div class="w-9" />
    </header>

    <!-- 用户信息区 -->
    <div class="px-4 pt-6 pb-4 flex flex-col items-center">
      <PixelAvatar
        v-if="user?.avatar"
        :src="user.avatar"
        size="xl"
      />
      <PixelAvatar
        v-else
        :seed="user?.name || user?.id || 'user'"
        size="xl"
      />
      <h2 class="mt-3 text-xl font-bold text-text-title">{{ user?.name || '未设置昵称' }}</h2>
      <p class="mt-1 text-sm text-text-placeholder">u1 • {{ shortAddress }}</p>
    </div>

    <!-- 账号 -->
    <section class="px-4 mt-6">
      <h3 class="text-sm font-bold text-text-body mb-2">账号</h3>
      <div class="bg-card rounded-2xl shadow-soft overflow-hidden border border-border">
        <button
          type="button"
          class="w-full flex items-center gap-3 px-4 py-4 border-b border-border active:bg-input-bg transition-colors text-left"
          @click="openProfileModal"
        >
          <span class="w-10 h-10 rounded-xl bg-input-bg flex items-center justify-center text-xl">👤</span>
          <div class="flex-1">
            <div class="font-medium text-text-title">个人信息</div>
            <div class="text-sm text-text-placeholder">点击修改基本信息</div>
          </div>
          <svg class="w-5 h-5 text-text-placeholder" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
          </svg>
        </button>
        <NuxtLink
          :to="walletLink"
          class="flex items-center gap-3 px-4 py-4 active:bg-input-bg transition-colors"
        >
          <span class="w-10 h-10 rounded-xl bg-input-bg flex items-center justify-center text-xl">👛</span>
          <div class="flex-1 text-left">
            <div class="font-medium text-text-title">数字钱包</div>
            <div class="text-sm text-text-placeholder">查看资产与交易记录</div>
          </div>
          <svg class="w-5 h-5 text-text-placeholder" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
          </svg>
        </NuxtLink>
      </div>
    </section>

    <!-- 账号安全：绑定 / 解绑 / 注销 -->
    <section class="px-4 mt-6" data-testid="account-security">
      <h3 class="text-sm font-bold text-text-body mb-2">账号安全</h3>
      <div class="bg-card rounded-2xl shadow-soft overflow-hidden border border-border">
        <div class="flex items-center gap-3 px-4 py-4 border-b border-border">
          <span class="w-10 h-10 rounded-xl bg-input-bg flex items-center justify-center text-xl">📱</span>
          <div class="flex-1 text-left min-w-0">
            <div class="font-medium text-text-title">手机号</div>
            <div class="text-sm text-text-placeholder truncate">{{ hasPhone ? maskPhone(user?.phone) : '未绑定' }}</div>
          </div>
          <button
            v-if="!hasPhone"
            type="button"
            data-testid="bind-phone"
            class="text-sm font-medium text-blue-600 px-2 py-1"
            @click="openBindModal('phone')"
          >绑定</button>
          <button
            v-else
            type="button"
            data-testid="unbind-phone"
            class="text-sm font-medium text-slate-500 px-2 py-1"
            @click="confirmUnbind('phone')"
          >解绑</button>
        </div>
        <div class="flex items-center gap-3 px-4 py-4 border-b border-border">
          <span class="w-10 h-10 rounded-xl bg-input-bg flex items-center justify-center text-xl">✉️</span>
          <div class="flex-1 text-left min-w-0">
            <div class="font-medium text-text-title">邮箱</div>
            <div class="text-sm text-text-placeholder truncate">{{ hasEmail ? maskEmail(user?.email) : '未绑定' }}</div>
          </div>
          <button
            v-if="!hasEmail"
            type="button"
            data-testid="bind-email"
            class="text-sm font-medium text-blue-600 px-2 py-1"
            @click="openBindModal('email')"
          >绑定</button>
          <button
            v-else
            type="button"
            data-testid="unbind-email"
            class="text-sm font-medium text-slate-500 px-2 py-1"
            @click="confirmUnbind('email')"
          >解绑</button>
        </div>
        <div class="flex items-center gap-3 px-4 py-4 border-b border-border">
          <span class="w-10 h-10 rounded-xl bg-input-bg flex items-center justify-center text-xl">🔗</span>
          <div class="flex-1 text-left min-w-0">
            <div class="font-medium text-text-title">Semi</div>
            <div class="text-sm text-text-placeholder truncate">{{ hasSemi ? '已关联' : '未关联' }}</div>
          </div>
          <button
            v-if="!hasSemi"
            type="button"
            data-testid="bind-semi"
            class="text-sm font-medium text-blue-600 px-2 py-1"
            @click="linkSemi"
          >关联</button>
          <button
            v-else
            type="button"
            data-testid="unbind-semi"
            class="text-sm font-medium text-slate-500 px-2 py-1"
            @click="confirmUnbind('semi')"
          >解绑</button>
        </div>
        <button
          type="button"
          data-testid="delete-account"
          class="w-full flex items-center gap-3 px-4 py-4 active:bg-input-bg transition-colors text-left"
          @click="showDeleteModal = true"
        >
          <span class="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center text-xl">⚠️</span>
          <div class="flex-1">
            <div class="font-medium text-destructive">注销账号</div>
            <div class="text-sm text-text-placeholder">仅注销 BAI，不影响 Semi</div>
          </div>
        </button>
      </div>
    </section>

    <!-- 社区管理（仅当前社区管理员可见） -->
    <section v-if="communityStore.currentCommunityId && isCommunityAdmin" class="px-4 mt-6">
      <h3 class="text-sm font-bold text-text-body mb-2">社区管理</h3>
      <div class="bg-card rounded-2xl shadow-soft overflow-hidden border border-border">
        <NuxtLink
          :to="{ path: `/community/${communityStore.currentCommunityId}/manage`, query: { tab: 'members' } }"
          class="flex items-center gap-3 px-4 py-4 border-b border-border active:bg-input-bg transition-colors"
        >
          <span class="w-10 h-10 rounded-xl bg-input-bg flex items-center justify-center text-xl">👥</span>
          <div class="flex-1 text-left">
            <div class="font-medium text-text-title">成员管理</div>
            <div class="text-sm text-text-placeholder">{{ communityStore.currentCommunity?.name }} · 成员、审批、转让</div>
          </div>
          <svg class="w-5 h-5 text-text-placeholder" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
          </svg>
        </NuxtLink>
        <NuxtLink
          v-if="isSuperAdmin"
          :to="{ path: `/community/${communityStore.currentCommunityId}/manage`, query: { tab: 'permissions' } }"
          class="flex items-center gap-3 px-4 py-4 border-b border-border active:bg-input-bg transition-colors"
        >
          <span class="w-10 h-10 rounded-xl bg-input-bg flex items-center justify-center text-xl">🔐</span>
          <div class="flex-1 text-left">
            <div class="font-medium text-text-title">社区发布权限管理</div>
            <div class="text-sm text-text-placeholder">设置谁可以发任务、谁可以发活动</div>
          </div>
          <svg class="w-5 h-5 text-text-placeholder" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
          </svg>
        </NuxtLink>
        <NuxtLink
          v-if="isSuperAdmin"
          :to="{ path: `/community/${communityStore.currentCommunityId}/manage`, query: { tab: 'settings' } }"
          class="flex items-center gap-3 px-4 py-4 border-b border-border active:bg-input-bg transition-colors"
        >
          <span class="w-10 h-10 rounded-xl bg-input-bg flex items-center justify-center text-xl">⚙️</span>
          <div class="flex-1 text-left">
            <div class="font-medium text-text-title">社区功能设置</div>
            <div class="text-sm text-text-placeholder">社区公开可见性，社区标签管理，社区功能包管理</div>
          </div>
          <svg class="w-5 h-5 text-text-placeholder" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
          </svg>
        </NuxtLink>
        <NuxtLink
          v-if="isSuperAdmin && billingEnabled"
          :to="`/community/${communityStore.currentCommunityId}/billing-settings`"
          class="flex items-center gap-3 px-4 py-4 active:bg-input-bg transition-colors"
        >
          <span class="w-10 h-10 rounded-xl bg-input-bg flex items-center justify-center text-xl">💰</span>
          <div class="flex-1 text-left">
            <div class="font-medium text-text-title">社区抽成设置</div>
            <div class="text-sm text-text-placeholder">按类目设置服务费率（封顶 20%）</div>
          </div>
          <svg class="w-5 h-5 text-text-placeholder" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
          </svg>
        </NuxtLink>
      </div>
    </section>

    <!-- 通用 -->
    <section class="px-4 mt-6">
      <h3 class="text-sm font-bold text-text-body mb-2">通用</h3>
      <div class="bg-card rounded-2xl shadow-soft overflow-hidden border border-border">
        <NuxtLink
          v-if="billingEnabled"
          to="/bills"
          class="flex items-center gap-3 px-4 py-4 border-b border-border active:bg-input-bg transition-colors"
        >
          <span class="w-10 h-10 rounded-xl bg-input-bg flex items-center justify-center text-xl">🧾</span>
          <div class="flex-1 text-left">
            <div class="font-medium text-text-title">账单中心</div>
            <div class="text-sm text-text-placeholder">历史账单、付款进度、收据与退款</div>
          </div>
          <svg class="w-5 h-5 text-text-placeholder" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
          </svg>
        </NuxtLink>
        <NuxtLink
          v-if="userStore.isSystemAdmin && billingEnabled"
          to="/admin/billing-anomalies"
          class="flex items-center gap-3 px-4 py-4 border-b border-border active:bg-input-bg transition-colors"
        >
          <span class="w-10 h-10 rounded-xl bg-input-bg flex items-center justify-center text-xl">🚨</span>
          <div class="flex-1 text-left">
            <div class="font-medium text-text-title">账单异常与代币白名单</div>
            <div class="text-sm text-text-placeholder">平台超管：异常队列、代币白名单</div>
          </div>
          <svg class="w-5 h-5 text-text-placeholder" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
          </svg>
        </NuxtLink>
        <NuxtLink
          to="/settings/notifications"
          class="flex items-center gap-3 px-4 py-4 border-b border-border active:bg-input-bg transition-colors"
        >
          <span class="w-10 h-10 rounded-xl bg-input-bg flex items-center justify-center text-xl">🔔</span>
          <div class="flex-1 text-left">
            <div class="font-medium text-text-title">消息通知</div>
            <div class="text-sm text-text-placeholder">管理推送消息</div>
          </div>
          <svg class="w-5 h-5 text-text-placeholder" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
          </svg>
        </NuxtLink>
        <div class="flex items-center gap-3 px-4 py-4 border-b border-border cursor-not-allowed opacity-70">
          <span class="w-10 h-10 rounded-xl bg-input-bg flex items-center justify-center text-xl">🌙</span>
          <div class="flex-1 text-left">
            <div class="font-medium text-text-title">外观设置</div>
            <div class="text-sm text-text-placeholder">切换深色模式</div>
          </div>
          <span class="text-sm text-text-placeholder">浅色</span>
          <svg class="w-5 h-5 text-text-placeholder" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
          </svg>
        </div>
        <div class="flex items-center gap-3 px-4 py-4 cursor-not-allowed opacity-70">
          <span class="w-10 h-10 rounded-xl bg-input-bg flex items-center justify-center text-xl">⚙️</span>
          <div class="flex-1 text-left">
            <div class="font-medium text-text-title">系统设置</div>
            <div class="text-sm text-text-placeholder">语言、缓存管理</div>
          </div>
          <svg class="w-5 h-5 text-text-placeholder" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </div>
    </section>

    <!-- 其他 -->
    <section class="px-4 mt-6">
      <h3 class="text-sm font-bold text-text-body mb-2">其他</h3>
      <div class="bg-card rounded-2xl shadow-soft overflow-hidden border border-border">
        <NuxtLink
          to="/settings/help"
          class="flex items-center gap-3 px-4 py-4 active:bg-input-bg transition-colors"
        >
          <span class="w-10 h-10 rounded-xl bg-input-bg flex items-center justify-center text-xl">❓</span>
          <div class="flex-1 text-left">
            <div class="font-medium text-text-title">帮助与反馈</div>
            <div class="text-sm text-text-placeholder">FAQ、联系我们</div>
          </div>
          <svg class="w-5 h-5 text-text-placeholder" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
          </svg>
        </NuxtLink>
      </div>
    </section>

    <!-- 退出登录 -->
    <div class="px-4 mt-8">
      <button
        class="w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-destructive text-white font-medium hover:opacity-90 transition-opacity"
        @click="showLogoutModal = true"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
        </svg>
        退出登录
      </button>
    </div>

    <!-- 个人信息弹窗（个人中心） -->
    <Transition name="modal">
      <div
        v-if="showProfileModal"
        class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
        @click.self="closeProfileModal"
      >
        <div class="bg-card rounded-3xl shadow-soft-lg max-w-sm w-full max-h-[90vh] overflow-y-auto">
          <div class="p-6">
            <h3 class="text-xl font-bold text-text-title mb-4">个人中心</h3>

            <!-- 头像 -->
            <div class="flex flex-col items-center mb-4">
              <div class="relative">
                <div v-if="profilePreviewUrl || profileForm.avatar" class="w-24 h-24 rounded-2xl border border-border overflow-hidden bg-input-bg">
                  <img :src="profilePreviewUrl || profileForm.avatar" alt="头像" class="w-full h-full object-cover" />
                </div>
                <div v-else class="w-24 h-24 rounded-2xl border border-border bg-input-bg flex items-center justify-center">
                  <span class="text-3xl">👤</span>
                </div>
              </div>
              <input
                ref="profileAvatarInput"
                type="file"
                accept="image/*"
                class="hidden"
                @change="onProfileAvatarChange"
              />
              <div class="flex gap-2 mt-2">
                <PixelButton variant="secondary" size="sm" :disabled="profileUploading" @click="profileAvatarInput?.click()">
                  {{ profileUploading ? '上传中...' : '更换头像' }}
                </PixelButton>
                <PixelButton v-if="profilePreviewUrl || profileForm.avatar" variant="secondary" size="sm" @click="clearProfileAvatar">
                  清除
                </PixelButton>
              </div>
              <p v-if="profileUploadError" class="text-destructive text-xs mt-1">{{ profileUploadError }}</p>
            </div>

            <!-- 昵称 -->
            <div class="mb-4">
              <label class="block text-sm font-bold text-text-body mb-1">昵称 *</label>
              <input
                v-model="profileForm.name"
                type="text"
                placeholder="输入昵称"
                class="w-full h-11 px-3 bg-input-bg border border-border rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-primary/20"
                :disabled="profileSaving"
              />
            </div>

            <!-- 个人简介 -->
            <div class="mb-4">
              <label class="block text-sm font-bold text-text-body mb-1">个人简介</label>
              <textarea
                v-model="profileForm.bio"
                placeholder="介绍一下自己..."
                rows="3"
                class="w-full px-3 py-2 bg-input-bg border border-border rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                :disabled="profileSaving"
              />
            </div>

            <!-- 身份信息（只读） -->
            <div class="mb-4 p-3 bg-input-bg rounded-xl border border-border">
              <div class="text-sm font-bold text-text-body mb-2">身份信息</div>
              <div class="text-sm text-text-placeholder space-y-1">
                <div>用户 ID：<span class="text-text-body">{{ displayUserId }}</span></div>
                <div v-if="profileForm.userType">身份类型：<span class="text-text-body">{{ profileForm.userType === 'community' ? '社区' : '成员' }}</span></div>
              </div>
            </div>

            <p v-if="profileError" class="text-destructive text-sm mb-3">{{ profileError }}</p>

            <div class="flex gap-3">
              <PixelButton variant="secondary" block @click="closeProfileModal" :disabled="profileSaving">取消</PixelButton>
              <PixelButton variant="primary" block @click="saveProfile" :disabled="profileSaving || !profileForm.name?.trim() || profileUploading">
                {{ profileSaving ? '保存中...' : '确认' }}
              </PixelButton>
            </div>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 登出确认弹窗 -->
    <!-- bind phone/email modal -->
    <Transition name="modal">
      <div
        v-if="showBindModal"
        class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
        data-testid="bind-modal"
        @click.self="closeBindModal"
      >
        <div class="bg-card rounded-3xl shadow-soft-lg p-6 max-w-sm w-full">
          <h3 class="text-xl font-bold text-text-title mb-4">
            {{ bindKind === 'phone' ? '绑定手机号' : '绑定邮箱' }}
          </h3>
          <div class="space-y-3 mb-4">
            <input
              v-if="bindKind === 'phone'"
              v-model="bindIdentifier"
              data-testid="bind-identifier"
              type="tel"
              maxlength="11"
              placeholder="11 位手机号"
              class="w-full h-11 px-3 bg-input-bg border border-border rounded-xl"
              :disabled="bindLoading"
            />
            <input
              v-else
              v-model="bindIdentifier"
              data-testid="bind-identifier"
              type="email"
              placeholder="name@example.com"
              class="w-full h-11 px-3 bg-input-bg border border-border rounded-xl"
              :disabled="bindLoading"
            />
            <div class="flex gap-2">
              <input
                v-model="bindCode"
                data-testid="bind-code"
                type="text"
                maxlength="6"
                placeholder="6 位验证码"
                class="flex-1 h-11 px-3 bg-input-bg border border-border rounded-xl"
                :disabled="bindLoading"
              />
              <button
                type="button"
                data-testid="bind-send-code"
                class="shrink-0 h-11 px-3 rounded-xl border border-border text-sm text-blue-600 disabled:opacity-50"
                :disabled="bindLoading || bindCountdown > 0 || !canSendBindCode"
                @click="sendBindCode"
              >
                {{ bindCountdown > 0 ? `${bindCountdown}s` : '获取验证码' }}
              </button>
            </div>
          </div>
          <p v-if="bindError" class="text-destructive text-sm mb-3">{{ bindError }}</p>
          <div class="flex gap-3">
            <PixelButton variant="secondary" block :disabled="bindLoading" @click="closeBindModal">取消</PixelButton>
            <PixelButton
              variant="primary"
              block
              data-testid="bind-submit"
              :disabled="bindLoading || !canSubmitBind"
              @click="submitBind"
            >
              {{ bindLoading ? '提交中...' : '确认绑定' }}
            </PixelButton>
          </div>
        </div>
      </div>
    </Transition>

    <!-- delete account modal -->
    <Transition name="modal">
      <div
        v-if="showDeleteModal"
        class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
        data-testid="delete-modal"
        @click.self="showDeleteModal = false"
      >
        <div class="bg-card rounded-3xl shadow-soft-lg p-6 max-w-sm w-full">
          <h3 class="text-xl font-bold text-text-title mb-2">注销 BAI 账号</h3>
          <p class="text-sm text-text-body mb-3">
            注销后将无法登录本账号；手机号/邮箱可被重新注册。不影响你的 Semi 账号。
          </p>
          <p class="text-sm text-text-placeholder mb-2">请输入「注销」确认：</p>
          <input
            v-model="deleteConfirmText"
            data-testid="delete-confirm-input"
            type="text"
            class="w-full h-11 px-3 mb-3 bg-input-bg border border-border rounded-xl"
            placeholder="注销"
          />
          <p v-if="deleteError" class="text-destructive text-sm mb-3">{{ deleteError }}</p>
          <div class="flex gap-3">
            <PixelButton variant="secondary" block :disabled="deleteLoading" @click="showDeleteModal = false">取消</PixelButton>
            <PixelButton
              variant="primary"
              block
              data-testid="delete-confirm"
              :disabled="deleteLoading || deleteConfirmText !== '注销'"
              @click="confirmDeleteAccount"
            >
              {{ deleteLoading ? '注销中...' : '确认注销' }}
            </PixelButton>
          </div>
        </div>
      </div>
    </Transition>

    <Transition name="modal">
      <div
        v-if="showLogoutModal"
        class="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
        @click.self="showLogoutModal = false"
      >
        <div class="bg-card rounded-3xl shadow-soft-lg p-6 max-w-sm w-full mx-4">
          <h3 class="text-xl font-bold text-text-title mb-4">确认登出</h3>
          <p class="text-text-body mb-6">确定要登出吗？登出后需要重新登录。</p>
          <div class="flex gap-3">
            <PixelButton variant="primary" block @click="confirmLogout">确认登出</PixelButton>
            <PixelButton variant="secondary" block @click="showLogoutModal = false">取消</PixelButton>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import PixelButton from '~/components/pixel/PixelButton.vue'
import PixelAvatar from '~/components/pixel/PixelAvatar.vue'
import { apiUrl, resolvePublicApiBase } from '~/utils/publicApiBase'

definePageMeta({
  layout: 'default',
  middleware: 'auth'
})

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const communityStore = useCommunityStore()
const isCommunityAdmin = computed(() => {
  const r = communityStore.currentCommunity?.myRole
  return r === 'super_admin' || r === 'sub_admin'
})
const isSuperAdmin = computed(() => communityStore.currentCommunity?.myRole === 'super_admin')
// 账单/收银台开关：未开启时不展示账单相关入口（功能代码保留）
const billingEnabled = computed(() => communityStore.currentCommunity?.billingEnabled === true)
const toast = useToast()
const {
  updateUserProfile,
  getMe,
  linkSendSms,
  linkPhone,
  linkSendEmail,
  linkEmail,
  unlinkLoginMethod,
  softDeleteAccount,
} = useApi()
const {
  uploading: profileUploading,
  previewUrl: profilePreviewUrl,
  error: profileUploadError,
  uploadFile: profileUploadFile,
  clearPreview: clearProfilePreview
} = useFileUpload()

const showLogoutModal = ref(false)
const showBindModal = ref(false)
const showDeleteModal = ref(false)
const bindKind = ref<'phone' | 'email'>('phone')
const bindIdentifier = ref('')
const bindCode = ref('')
const bindLoading = ref(false)
const bindError = ref('')
const bindCountdown = ref(0)
let bindTimer: ReturnType<typeof setInterval> | null = null
const deleteConfirmText = ref('')
const deleteLoading = ref(false)
const deleteError = ref('')

const hasPhone = computed(() => !!(user.value as any)?.phone || !!(user.value as any)?.hasPhone)
const hasEmail = computed(() => !!(user.value as any)?.email || !!(user.value as any)?.hasEmail)
const hasSemi = computed(() => !!(user.value as any)?.semi_id || !!(user.value as any)?.hasSemi)

const canSendBindCode = computed(() => {
  if (bindKind.value === 'phone') return /^\d{11}$/.test(bindIdentifier.value.trim())
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bindIdentifier.value.trim())
})
const canSubmitBind = computed(() => canSendBindCode.value && /^\d{6}$/.test(bindCode.value.trim()))

const maskPhone = (p?: string) => {
  if (!p || p.length < 7) return p || ''
  return p.slice(0, 3) + '****' + p.slice(-4)
}
const maskEmail = (e?: string) => {
  if (!e || !e.includes('@')) return e || ''
  const [a, b] = e.split('@')
  return (a.slice(0, 2) || '*') + '***@' + b
}

const refreshMe = async () => {
  const me = await getMe()
  userStore.setUser({
    ...me,
    userType: (me as any).userType || 'member',
  })
}

const openBindModal = (kind: 'phone' | 'email') => {
  bindKind.value = kind
  bindIdentifier.value = ''
  bindCode.value = ''
  bindError.value = ''
  showBindModal.value = true
}
const closeBindModal = () => {
  showBindModal.value = false
  bindLoading.value = false
}

const startBindCountdown = () => {
  if (bindTimer) clearInterval(bindTimer)
  bindCountdown.value = 60
  bindTimer = setInterval(() => {
    bindCountdown.value -= 1
    if (bindCountdown.value <= 0 && bindTimer) {
      clearInterval(bindTimer)
      bindTimer = null
    }
  }, 1000)
}

const sendBindCode = async () => {
  if (!canSendBindCode.value || bindCountdown.value > 0) return
  bindLoading.value = true
  bindError.value = ''
  try {
    if (bindKind.value === 'phone') {
      const data = await linkSendSms(bindIdentifier.value.trim())
      if (data.code) bindCode.value = String(data.code)
    } else {
      const data = await linkSendEmail(bindIdentifier.value.trim())
      if (data.code) bindCode.value = String(data.code)
    }
    startBindCountdown()
    toast.add({ title: '验证码已发送', color: 'green' })
  } catch (e: any) {
    bindError.value = e.message || '发送失败'
  } finally {
    bindLoading.value = false
  }
}

const submitBind = async () => {
  if (!canSubmitBind.value) return
  bindLoading.value = true
  bindError.value = ''
  try {
    if (bindKind.value === 'phone') {
      await linkPhone(bindIdentifier.value.trim(), bindCode.value.trim())
    } else {
      await linkEmail(bindIdentifier.value.trim(), bindCode.value.trim())
    }
    await refreshMe()
    closeBindModal()
    toast.add({ title: '绑定成功', color: 'green' })
  } catch (e: any) {
    bindError.value = e.message || '绑定失败'
  } finally {
    bindLoading.value = false
  }
}

const confirmUnbind = async (method: 'phone' | 'email' | 'semi') => {
  if (!confirm(method === 'semi' ? '确定解绑 Semi？' : '确定解绑该登录方式？')) return
  try {
    await unlinkLoginMethod(method)
    await refreshMe()
    toast.add({ title: '已解绑', color: 'green' })
  } catch (e: any) {
    toast.add({ title: '解绑失败', description: e.message, color: 'red' })
  }
}

const linkSemi = () => {
  const config = useRuntimeConfig()
  const base = resolvePublicApiBase(config.public.apiUrl as string)
  const returnOrigin = encodeURIComponent(window.location.origin)
  window.location.href = apiUrl(`/api/auth/semi/login?mode=link&return_origin=${returnOrigin}`, base)
}

const confirmDeleteAccount = async () => {
  if (deleteConfirmText.value !== '注销') return
  deleteLoading.value = true
  deleteError.value = ''
  try {
    await softDeleteAccount()
    showDeleteModal.value = false
    await userStore.signout()
    if (typeof window !== 'undefined') {
      localStorage.clear()
      sessionStorage.clear()
    }
    toast.add({ title: '账号已注销', color: 'green' })
    await router.replace('/auth/login')
  } catch (e: any) {
    deleteError.value = e.message || '注销失败'
  } finally {
    deleteLoading.value = false
  }
}

onMounted(() => {
  const q = route.query
  if (q.linked === 'semi') {
    toast.add({ title: 'Semi 关联成功', color: 'green' })
    refreshMe().catch(() => {})
  }
  if (typeof q.link_error === 'string' && q.link_error) {
    toast.add({ title: '关联失败', description: decodeURIComponent(q.link_error), color: 'red' })
  }
})

onBeforeUnmount(() => {
  if (bindTimer) clearInterval(bindTimer)
})

const showProfileModal = ref(false)
const profileAvatarInput = ref<HTMLInputElement | null>(null)
const profileSaving = ref(false)
const profileError = ref<string | null>(null)

const profileForm = reactive({
  name: '',
  bio: '',
  avatar: '',
  userType: '' as '' | 'member' | 'community'
})

const user = computed(() => userStore.user)

const shortAddress = computed(() => {
  const id = user.value?.id
  if (!id || typeof id !== 'string') return '—'
  if (id.length <= 12) return id
  return `${id.slice(0, 6)}...${id.slice(-4)}`
})

const displayUserId = computed(() => shortAddress.value)

const walletLink = computed(() => {
  const id = user.value?.id
  if (!id) return '/'
  return `/member/${id}`
})

function openProfileModal() {
  const u = userStore.user
  if (!u) return
  profileForm.name = u.name || ''
  profileForm.bio = u.bio || ''
  profileForm.avatar = u.avatar || ''
  profileForm.userType = (u as any).userType || 'member'
  profilePreviewUrl.value = u.avatar || null
  profileError.value = null
  showProfileModal.value = true
}

function closeProfileModal() {
  showProfileModal.value = false
  profileError.value = null
  clearProfilePreview()
}

async function onProfileAvatarChange(e: Event) {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  const url = await profileUploadFile(file)
  if (url) profileForm.avatar = url
  target.value = ''
}

function clearProfileAvatar() {
  clearProfilePreview()
  profileForm.avatar = ''
}

async function saveProfile() {
  const name = profileForm.name?.trim()
  if (!name) {
    profileError.value = '请输入昵称'
    return
  }
  if (name.length > 50) {
    profileError.value = '昵称不能超过50个字符'
    return
  }
  const u = userStore.user
  if (!u?.id) {
    profileError.value = '用户信息获取失败，请重新登录'
    return
  }

  profileSaving.value = true
  profileError.value = null
  try {
    const result = await updateUserProfile(u.id, {
      name,
      bio: profileForm.bio?.trim() || undefined,
      avatar: profileForm.avatar || undefined
    })
    if (result.success) {
      const updatedUser = await getMe()
      userStore.setUser({
        ...updatedUser,
        userType: (updatedUser as any).userType || 'member'
      })
      toast.add({ title: '保存成功', description: '个人信息已更新' })
      closeProfileModal()
    } else {
      profileError.value = result.message || '保存失败，请重试'
    }
  } catch (err) {
    console.error('Save profile error:', err)
    profileError.value = '保存失败，请重试'
  } finally {
    profileSaving.value = false
  }
}

const confirmLogout = async () => {
  showLogoutModal.value = false
  await userStore.signout()
  if (typeof window !== 'undefined') {
    localStorage.clear()
    sessionStorage.clear()
  }
  await router.replace('/auth/login')
  if (typeof window !== 'undefined') {
    window.location.href = '/auth/login'
  }
}
</script>

<style scoped>
.modal-enter-active,
.modal-leave-active {
  transition: all 0.3s ease;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
.modal-enter-from > div,
.modal-leave-to > div {
  transform: scale(0.9);
}
</style>
