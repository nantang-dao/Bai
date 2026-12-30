<template>
  <div class="mx-auto w-full max-w-[1120px] min-w-0" data-testid="settings-page">
    <!-- 页头 -->
    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div class="min-w-0">
        <h1 class="text-2xl font-semibold leading-8 tracking-[0.005em] text-text-title">设置</h1>
        <p class="mt-0.5 text-[13px] leading-5 text-text-body">管理个人资料、账号安全、数字钱包与帮助反馈</p>
      </div>
      <span
        class="inline-flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card px-3 text-xs font-medium text-text-body"
        data-testid="settings-community-chip"
      >
        <span class="h-[7px] w-[7px] rounded-full bg-success" />
        <span>当前社区 <b class="font-semibold text-text-title">{{ communityName }}</b></span>
      </span>
    </div>

    <div class="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[226px_minmax(0,1fr)] lg:gap-5" data-testid="settings-layout">
      <!-- 设置子导航：桌面端粘性侧栏，移动端横向滚动 pills -->
      <nav
        class="sticky top-14 z-20 flex min-w-0 items-center gap-1.5 overflow-x-auto rounded-xl border border-border bg-card p-2 shadow-soft lg:top-[76px] lg:block"
        aria-label="设置分组"
        data-testid="settings-subnav"
      >
        <div class="flex shrink-0 items-center gap-1.5 lg:mb-3 lg:block">
          <div class="hidden px-2.5 mb-1 text-[11px] font-medium leading-4 tracking-[0.03em] text-text-placeholder lg:block">个人</div>
          <a
            v-for="item in personalNav"
            :key="item.id"
            :href="`#${item.id}`"
            class="flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-[13px] transition-colors lg:mb-0.5 lg:w-full lg:px-2.5"
            :class="activeSection === item.id ? 'bg-primary-soft font-semibold text-primary' : 'font-medium text-text-body hover:bg-muted hover:text-text-title'"
            :aria-current="activeSection === item.id ? 'true' : undefined"
            :data-testid="`settings-nav-${item.id}`"
            @click="activeSection = item.id"
          >
            <svg
              class="h-[17px] w-[17px] shrink-0"
              :class="activeSection === item.id ? 'text-primary' : 'text-text-placeholder'"
              viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
            >
              <path v-for="(d, i) in ICONS[item.icon]" :key="i" :d="d" />
            </svg>
            <span>{{ item.label }}</span>
          </a>
        </div>

        <div class="flex shrink-0 items-center gap-1.5 lg:block">
          <div class="hidden px-2.5 mb-1 text-[11px] font-medium leading-4 tracking-[0.03em] text-text-placeholder lg:block">更多</div>
          <a
            v-for="item in moreNav"
            :key="item.id"
            :href="`#${item.id}`"
            class="flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-[13px] transition-colors lg:mb-0.5 lg:w-full lg:px-2.5"
            :class="activeSection === item.id ? 'bg-primary-soft font-semibold text-primary' : 'font-medium text-text-body hover:bg-muted hover:text-text-title'"
            :aria-current="activeSection === item.id ? 'true' : undefined"
            :data-testid="`settings-nav-${item.id}`"
            @click="activeSection = item.id"
          >
            <svg
              class="h-[17px] w-[17px] shrink-0"
              :class="activeSection === item.id ? 'text-primary' : 'text-text-placeholder'"
              viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
            >
              <path v-for="(d, i) in ICONS[item.icon]" :key="i" :d="d" />
            </svg>
            <span>{{ item.label }}</span>
          </a>
          <a
            v-if="isCommunityAdmin"
            href="#admin"
            class="flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-[13px] transition-colors lg:mb-0.5 lg:w-full lg:px-2.5"
            :class="activeSection === 'admin' ? 'bg-primary-soft font-semibold text-primary' : 'font-medium text-text-body hover:bg-muted hover:text-text-title'"
            :aria-current="activeSection === 'admin' ? 'true' : undefined"
            data-testid="settings-nav-admin"
            @click="activeSection = 'admin'"
          >
            <svg
              class="h-[17px] w-[17px] shrink-0"
              :class="activeSection === 'admin' ? 'text-primary' : 'text-text-placeholder'"
              viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
            >
              <path v-for="(d, i) in ICONS.users" :key="i" :d="d" />
            </svg>
            <span>社区管理</span>
          </a>
        </div>

        <div class="shrink-0 lg:mt-2 lg:border-t lg:border-[#EEF1F6] lg:pt-2">
          <button
            type="button"
            class="flex h-9 w-full items-center gap-2 whitespace-nowrap rounded-lg px-3 text-left text-[13px] font-medium text-destructive transition-colors hover:bg-destructive-soft"
            data-testid="settings-nav-logout"
            @click="showLogoutModal = true"
          >
            <svg class="h-[17px] w-[17px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path v-for="(d, i) in ICONS.logout" :key="i" :d="d" />
            </svg>
            <span>退出登录</span>
          </button>
        </div>
      </nav>

      <!-- 主内容列 -->
      <div class="flex min-w-0 flex-col gap-4">
        <!-- 个人概览 Hero -->
        <section
          id="profile"
          data-settings-section
          class="flex min-w-0 scroll-mt-24 flex-col items-stretch gap-4 rounded-xl border border-border bg-card p-5 shadow-soft sm:flex-row sm:items-center sm:gap-[18px] lg:scroll-mt-20"
          aria-label="个人概览"
          data-testid="settings-hero"
        >
          <div
            class="avatar-gradient flex h-[68px] w-[68px] shrink-0 items-center justify-center overflow-hidden rounded-full text-[26px] font-bold text-primary"
            aria-label="头像"
          >
            <img v-if="user?.avatar" :src="user.avatar" alt="头像" class="h-full w-full object-cover" />
            <span v-else>{{ avatarInitial }}</span>
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="min-w-0 break-words text-[21px] font-semibold leading-7 tracking-[0.005em] text-text-title">{{ user?.name || '未设置昵称' }}</h2>
              <span class="inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-full bg-[#EEF1F6] px-2 text-[11.5px] font-semibold leading-none text-text-body">{{ roleLabel }}</span>
              <span
                v-if="hasSemi"
                class="inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-full bg-success-soft px-2 text-[11.5px] font-semibold leading-none text-success"
              >
                <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.check" :key="i" :d="d" />
                </svg>
                已关联 Semi
              </span>
            </div>
            <div class="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-text-placeholder">
              <template v-if="user?.handle">
                <span class="break-all font-medium text-text-body">@{{ user.handle }}</span>
                <span class="h-[3px] w-[3px] rounded-full bg-[#C5CBDA]" />
              </template>
              <span class="break-all font-mono" data-testid="hero-user-id">ID · {{ shortUserId }}</span>
              <template v-if="joinedLabel">
                <span class="h-[3px] w-[3px] rounded-full bg-[#C5CBDA]" />
                <span class="break-words">{{ joinedLabel }}</span>
              </template>
              <template v-if="communityName">
                <span class="h-[3px] w-[3px] rounded-full bg-[#C5CBDA]" />
                <span class="break-words">{{ communityName }}</span>
              </template>
            </div>
            <p class="mt-2 min-w-0 whitespace-pre-wrap break-words text-[13.5px] leading-[21px] text-text-body" data-testid="hero-bio">{{ user?.bio || '这个人很懒，还没有填写个人简介。' }}</p>
          </div>
          <div class="flex shrink-0 flex-row items-center justify-between gap-2 sm:flex-col sm:items-end sm:justify-start">
            <span class="inline-flex items-center gap-1.5 text-xs text-text-placeholder" data-testid="hero-nt-points">
              NT 积分 <b class="text-sm font-bold tabular-nums text-primary">{{ ntPoints }}</b>
            </span>
            <NuxtLink
              :to="walletLink"
              class="inline-flex h-[34px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-card px-3.5 text-[13px] font-medium text-text-title transition-colors hover:border-border-strong hover:bg-muted"
              data-testid="hero-profile-link"
            >
              <svg class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path v-for="(d, i) in ICONS.external" :key="i" :d="d" />
              </svg>
              查看个人主页
            </NuxtLink>
          </div>
        </section>

        <!-- 个人资料（内联编辑） -->
        <section class="min-w-0 rounded-xl border border-border bg-card shadow-soft" aria-label="个人资料" data-testid="settings-profile-section">
          <div class="flex items-center justify-between gap-3 border-b border-[#EEF1F6] px-5 py-4">
            <div class="flex min-w-0 items-center gap-2.5">
              <span class="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.user" :key="i" :d="d" />
                </svg>
              </span>
              <div class="min-w-0">
                <div class="text-sm font-semibold leading-[19px] text-text-title">个人资料</div>
                <div class="mt-0.5 text-[11.5px] leading-4 text-text-placeholder">头像、昵称与个人简介</div>
              </div>
            </div>
            <button
              v-if="!profileEditing"
              type="button"
              class="inline-flex h-[32px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-primary-hover"
              data-testid="profile-edit-btn"
              @click="startProfileEdit"
            >
              <svg class="h-[14px] w-[14px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path v-for="(d, i) in ICONS.pencil" :key="i" :d="d" />
              </svg>
              修改
            </button>
            <span v-else class="whitespace-nowrap text-xs text-text-placeholder">修改后点击保存</span>
          </div>
          <div class="px-5 pb-5 pt-4">
            <!-- 只读展示 -->
            <template v-if="!profileEditing">
              <!-- 头像 -->
              <div class="grid grid-cols-1 gap-2 border-t border-[#EEF1F6] py-3.5 first:border-t-0 first:pt-0 sm:grid-cols-[128px_minmax(0,1fr)] sm:gap-4" data-testid="profile-avatar-display-row">
                <div class="text-[13px] font-medium text-text-title sm:pt-[9px]">头像</div>
                <div class="flex min-w-0 items-center gap-3">
                  <div class="avatar-gradient flex h-[54px] w-[54px] shrink-0 items-center justify-center overflow-hidden rounded-xl text-[21px] font-bold text-primary ring-1 ring-inset ring-primary/20" aria-label="当前头像" data-testid="profile-avatar-display">
                    <img v-if="user?.avatar" :src="user.avatar" alt="当前头像" class="h-full w-full object-cover" />
                    <span v-else>{{ avatarInitial }}</span>
                  </div>
                  <span class="min-w-0 break-words text-[13px] text-text-body">{{ user?.avatar ? '已设置头像' : '暂未设置头像' }}</span>
                </div>
              </div>

              <!-- 昵称 -->
              <div class="grid grid-cols-1 gap-2 border-t border-[#EEF1F6] py-3.5 sm:grid-cols-[128px_minmax(0,1fr)] sm:gap-4" data-testid="profile-name-display-row">
                <div class="text-[13px] font-medium text-text-title">昵称</div>
                <div class="min-w-0 break-words text-[13.5px] font-medium leading-[21px] text-text-title" data-testid="profile-name-display">{{ user?.name || '未设置昵称' }}</div>
              </div>

              <!-- 个人简介 -->
              <div class="grid grid-cols-1 gap-2 border-t border-[#EEF1F6] py-3.5 sm:grid-cols-[128px_minmax(0,1fr)] sm:gap-4" data-testid="profile-bio-display-row">
                <div class="text-[13px] font-medium text-text-title">个人简介</div>
                <div class="min-w-0 whitespace-pre-wrap break-words text-[13.5px] leading-[21px] text-text-body" data-testid="profile-bio-display">{{ user?.bio || '这个人很懒，还没有填写个人简介。' }}</div>
              </div>
            </template>

            <!-- 编辑态 -->
            <template v-else>
              <!-- 头像 -->
              <div class="grid grid-cols-1 gap-2 py-3.5 first:pt-0 sm:grid-cols-[128px_minmax(0,1fr)] sm:gap-4">
                <div class="text-[13px] font-medium text-text-title sm:pt-[9px]">头像</div>
                <div class="min-w-0">
                  <div class="flex items-center gap-3">
                    <div class="avatar-gradient flex h-[54px] w-[54px] shrink-0 items-center justify-center overflow-hidden rounded-xl text-[21px] font-bold text-primary ring-1 ring-inset ring-primary/20" aria-label="当前头像">
                      <img v-if="profileAvatarSrc" :src="profileAvatarSrc" alt="当前头像" class="h-full w-full object-cover" />
                      <span v-else>{{ avatarInitial }}</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                      <input
                        ref="profileAvatarInput"
                        type="file"
                        accept="image/*"
                        class="hidden"
                        data-testid="profile-avatar-input"
                        @change="onProfileAvatarChange"
                      />
                      <button
                        type="button"
                        class="inline-flex h-[30px] items-center gap-1.5 rounded-[7px] border border-border bg-card px-2.5 text-[12.5px] font-medium text-text-title transition-colors hover:border-border-strong hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                        :disabled="profileUploading || profileSaving"
                        data-testid="profile-avatar-upload"
                        @click="profileAvatarInput?.click()"
                      >
                        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path v-for="(d, i) in ICONS.image" :key="i" :d="d" />
                        </svg>
                        {{ profileUploading ? '上传中...' : '更换头像' }}
                      </button>
                      <button
                        type="button"
                        class="inline-flex h-[30px] items-center rounded-[7px] border border-border bg-card px-2.5 text-[12.5px] font-medium text-text-body transition-colors hover:border-border-strong hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                        :disabled="profileUploading || profileSaving || !profileAvatarSrc"
                        data-testid="profile-avatar-clear"
                        @click="clearProfileAvatar"
                      >清除</button>
                    </div>
                  </div>
                  <div class="mt-1.5 text-xs text-text-placeholder">支持 JPG / PNG，建议使用 1:1 方形图片</div>
                  <p v-if="profileUploadError" class="mt-1 text-xs text-destructive">{{ profileUploadError }}</p>
                </div>
              </div>

              <!-- 昵称 -->
              <div class="grid grid-cols-1 gap-2 border-t border-[#EEF1F6] py-3.5 sm:grid-cols-[128px_minmax(0,1fr)] sm:gap-4">
                <label for="settings-profile-name" class="text-[13px] font-medium text-text-title sm:pt-[9px]">
                  昵称<span class="ml-0.5 text-destructive">*</span>
                </label>
                <div class="min-w-0">
                  <input
                    id="settings-profile-name"
                    ref="profileNameInput"
                    v-model="profileForm.name"
                    type="text"
                    maxlength="50"
                    placeholder="输入昵称"
                    aria-label="昵称"
                    :disabled="profileSaving"
                    class="h-[38px] w-full rounded-[9px] border border-border bg-card px-3 text-[13.5px] text-text-title placeholder:text-text-placeholder focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/15 disabled:opacity-60"
                    data-testid="profile-name-input"
                  />
                  <div v-if="profileNameEmpty" class="mt-1.5 text-xs text-destructive" data-testid="profile-name-error">请输入昵称</div>
                  <div v-else class="mt-1.5 text-xs text-text-placeholder">最多 50 个字符</div>
                </div>
              </div>

              <!-- 个人简介 -->
              <div class="grid grid-cols-1 gap-2 border-t border-[#EEF1F6] py-3.5 sm:grid-cols-[128px_minmax(0,1fr)] sm:gap-4">
                <label for="settings-profile-bio" class="text-[13px] font-medium text-text-title sm:pt-[9px]">个人简介</label>
                <div class="min-w-0">
                  <textarea
                    id="settings-profile-bio"
                    v-model="profileForm.bio"
                    rows="3"
                    placeholder="简单介绍一下自己"
                    aria-label="个人简介"
                    :disabled="profileSaving"
                    class="min-h-[76px] w-full resize-none rounded-[9px] border border-border bg-card px-3 py-2 text-[13.5px] leading-5 text-text-title placeholder:text-text-placeholder focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/15 disabled:opacity-60"
                    data-testid="profile-bio-input"
                  />
                  <div class="mt-1.5 text-xs text-text-placeholder">简单介绍一下自己</div>
                </div>
              </div>
            </template>

            <!-- 身份信息（只读） -->
            <div class="grid grid-cols-1 gap-2 border-t border-[#EEF1F6] py-3.5 sm:grid-cols-[128px_minmax(0,1fr)] sm:gap-4">
              <div class="text-[13px] font-medium text-text-title sm:pt-[9px]">身份信息</div>
              <div class="min-w-0">
                <div class="grid grid-cols-1 gap-3 rounded-[9px] border border-[#EEF1F6] bg-muted p-3.5 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] sm:gap-4">
                  <div class="min-w-0">
                    <div class="text-[11.5px] leading-4 text-text-placeholder">用户 ID</div>
                    <div class="mt-0.5 break-all font-mono text-[13px] font-medium text-text-title" data-testid="profile-user-id">{{ user?.id || '—' }}</div>
                  </div>
                  <div>
                    <div class="text-[11.5px] leading-4 text-text-placeholder">身份类型</div>
                    <div class="mt-0.5 text-[13px] font-medium text-text-title" data-testid="profile-user-type">{{ identityTypeLabel }}</div>
                  </div>
                </div>
                <div class="mt-1.5 text-xs text-text-placeholder">只读信息，如需变更请联系社区管理员</div>
              </div>
            </div>

            <div v-if="profileEditing" class="mt-4 flex flex-col-reverse gap-3 border-t border-[#EEF1F6] pt-3.5 sm:flex-row sm:items-center sm:justify-between">
              <span class="inline-flex items-center gap-1.5 text-xs text-text-placeholder">
                <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.info" :key="i" :d="d" />
                </svg>
                个人资料保存后立即生效
              </span>
              <div class="flex items-center justify-end gap-2">
                <button
                  type="button"
                  class="inline-flex h-[34px] items-center justify-center rounded-lg border border-border bg-card px-3.5 text-[13px] font-medium text-text-title transition-colors hover:border-border-strong hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                  :disabled="profileSaving"
                  data-testid="profile-cancel"
                  @click="cancelProfile"
                >取消</button>
                <button
                  type="button"
                  class="inline-flex h-[34px] items-center justify-center rounded-lg bg-primary px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                  :disabled="profileSaving || profileUploading || profileNameEmpty"
                  data-testid="profile-save"
                  @click="saveProfile"
                >{{ profileSaving ? '保存中...' : '保存修改' }}</button>
              </div>
            </div>
            <p v-if="profileEditing && profileError" class="mt-2 text-xs text-destructive" data-testid="profile-error">{{ profileError }}</p>
          </div>
        </section>

        <!-- 账号与安全 -->
        <section
          id="security"
          data-settings-section
          class="min-w-0 scroll-mt-24 rounded-xl border border-border bg-card shadow-soft lg:scroll-mt-20"
          aria-label="账号与安全"
          data-testid="settings-security-section"
        >
          <div class="flex items-center justify-between gap-3 border-b border-[#EEF1F6] px-5 py-4">
            <div class="flex min-w-0 items-center gap-2.5">
              <span class="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.shield" :key="i" :d="d" />
                </svg>
              </span>
              <div class="min-w-0">
                <div class="text-sm font-semibold leading-[19px] text-text-title">账号与安全</div>
                <div class="mt-0.5 text-[11.5px] leading-4 text-text-placeholder">登录方式、第三方关联与账号注销</div>
              </div>
            </div>
            <span class="hidden whitespace-nowrap text-xs text-text-placeholder sm:inline">已绑定 {{ boundCount }} 项登录方式</span>
          </div>
          <div class="min-w-0">
            <!-- 手机号 -->
            <div class="flex min-w-0 flex-wrap items-center gap-3 border-t border-[#EEF1F6] px-4 py-3.5 first:border-t-0" data-testid="security-phone-row">
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#F1F4F9] text-text-body">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.phone" :key="i" :d="d" />
                </svg>
              </span>
              <div class="min-w-0 flex-1">
                <div class="text-[13.5px] font-semibold leading-[19px] text-text-title">手机号</div>
                <div class="mt-0.5 truncate text-[12.5px] leading-[18px] text-text-placeholder">
                  {{ hasPhone ? maskPhone(user?.phone) : '未绑定' }}
                </div>
              </div>
              <div class="flex shrink-0 items-center gap-2">
                <template v-if="hasPhone">
                  <span class="inline-flex h-[22px] items-center whitespace-nowrap rounded-full bg-success-soft px-2 text-[11.5px] font-semibold leading-none text-success">已绑定</span>
                  <button
                    type="button"
                    class="inline-flex h-[30px] items-center rounded-[7px] border border-border bg-card px-2.5 text-[12.5px] font-medium text-text-title transition-colors hover:border-border-strong hover:bg-muted"
                    data-testid="unbind-phone"
                    @click="confirmUnbind('phone')"
                  >解绑</button>
                </template>
                <template v-else>
                  <span class="inline-flex h-[22px] items-center whitespace-nowrap rounded-full bg-[#EEF1F6] px-2 text-[11.5px] font-semibold leading-none text-text-body">未绑定</span>
                  <button
                    type="button"
                    class="inline-flex h-[30px] items-center rounded-[7px] bg-primary px-2.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-primary-hover"
                    data-testid="bind-phone"
                    @click="openBindModal('phone')"
                  >绑定</button>
                </template>
              </div>
            </div>

            <!-- 邮箱 -->
            <div class="flex min-w-0 flex-wrap items-center gap-3 border-t border-[#EEF1F6] px-4 py-3.5" data-testid="security-email-row">
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#F1F4F9] text-text-body">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.mail" :key="i" :d="d" />
                </svg>
              </span>
              <div class="min-w-0 flex-1">
                <div class="text-[13.5px] font-semibold leading-[19px] text-text-title">邮箱</div>
                <div class="mt-0.5 truncate text-[12.5px] leading-[18px] text-text-placeholder">
                  {{ hasEmail ? maskEmail(user?.email) : '未绑定' }}
                </div>
              </div>
              <div class="flex shrink-0 items-center gap-2">
                <template v-if="hasEmail">
                  <span class="inline-flex h-[22px] items-center whitespace-nowrap rounded-full bg-success-soft px-2 text-[11.5px] font-semibold leading-none text-success">已绑定</span>
                  <button
                    type="button"
                    class="inline-flex h-[30px] items-center rounded-[7px] border border-border bg-card px-2.5 text-[12.5px] font-medium text-text-title transition-colors hover:border-border-strong hover:bg-muted"
                    data-testid="unbind-email"
                    @click="confirmUnbind('email')"
                  >解绑</button>
                </template>
                <template v-else>
                  <span class="inline-flex h-[22px] items-center whitespace-nowrap rounded-full bg-[#EEF1F6] px-2 text-[11.5px] font-semibold leading-none text-text-body">未绑定</span>
                  <button
                    type="button"
                    class="inline-flex h-[30px] items-center rounded-[7px] bg-primary px-2.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-primary-hover"
                    data-testid="bind-email"
                    @click="openBindModal('email')"
                  >绑定</button>
                </template>
              </div>
            </div>

            <!-- Semi -->
            <div class="flex min-w-0 flex-wrap items-center gap-3 border-t border-[#EEF1F6] px-4 py-3.5" data-testid="security-semi-row">
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#F1F4F9] text-text-body">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.link" :key="i" :d="d" />
                </svg>
              </span>
              <div class="min-w-0 flex-1">
                <div class="text-[13.5px] font-semibold leading-[19px] text-text-title">Semi</div>
                <div class="mt-0.5 truncate text-[12.5px] leading-[18px] text-text-placeholder">
                  <template v-if="hasSemi">
                    已关联<template v-if="semiId"> · <span class="font-mono">Semi ID · {{ semiId }}</span></template>
                  </template>
                  <template v-else>未关联</template>
                </div>
              </div>
              <div class="flex shrink-0 items-center gap-2">
                <template v-if="hasSemi">
                  <span class="inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-full bg-success-soft px-2 text-[11.5px] font-semibold leading-none text-success">
                    <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path v-for="(d, i) in ICONS.check" :key="i" :d="d" />
                    </svg>
                    已关联
                  </span>
                  <button
                    type="button"
                    class="inline-flex h-[30px] items-center rounded-[7px] border border-border bg-card px-2.5 text-[12.5px] font-medium text-text-title transition-colors hover:border-border-strong hover:bg-muted"
                    data-testid="unbind-semi"
                    @click="confirmUnbind('semi')"
                  >解绑</button>
                </template>
                <template v-else>
                  <span class="inline-flex h-[22px] items-center whitespace-nowrap rounded-full bg-[#EEF1F6] px-2 text-[11.5px] font-semibold leading-none text-text-body">未关联</span>
                  <button
                    type="button"
                    class="inline-flex h-[30px] items-center rounded-[7px] bg-primary px-2.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-primary-hover"
                    data-testid="bind-semi"
                    @click="linkSemi"
                  >关联</button>
                </template>
              </div>
            </div>

            <!-- 注销账号 -->
            <button
              type="button"
              class="flex w-full min-w-0 flex-wrap items-center gap-3 border-t border-[#EEF1F6] bg-[#FFFBFB] px-4 py-3.5 text-left transition-colors hover:bg-destructive-soft/40"
              data-testid="delete-account"
              @click="showDeleteModal = true"
            >
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-destructive-soft text-destructive">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.warning" :key="i" :d="d" />
                </svg>
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-[13.5px] font-semibold leading-[19px] text-destructive">注销账号</span>
                <span class="mt-0.5 block text-[12.5px] leading-[18px] text-text-placeholder">仅注销 BAI 账号，不影响 Semi；手机号 / 邮箱可被重新注册</span>
              </span>
              <svg class="h-4 w-4 shrink-0 text-[#B6BDCD]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path v-for="(d, i) in ICONS.chevronRight" :key="i" :d="d" />
              </svg>
            </button>
          </div>
        </section>

        <!-- 数字钱包 -->
        <section
          id="wallet"
          data-settings-section
          class="min-w-0 scroll-mt-24 rounded-xl border border-border bg-card shadow-soft lg:scroll-mt-20"
          aria-label="数字钱包"
          data-testid="settings-wallet-section"
        >
          <div class="flex items-center justify-between gap-3 border-b border-[#EEF1F6] px-5 py-4">
            <div class="flex min-w-0 items-center gap-2.5">
              <span class="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.wallet" :key="i" :d="d" />
                </svg>
              </span>
              <div class="min-w-0">
                <div class="text-sm font-semibold leading-[19px] text-text-title">数字钱包</div>
                <div class="mt-0.5 text-[11.5px] leading-4 text-text-placeholder">Semi 关联、链上地址与积分资产</div>
              </div>
            </div>
            <span
              v-if="hasSemi"
              class="inline-flex h-[22px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-success-soft px-2 text-[11.5px] font-semibold leading-none text-success"
            >
              <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path v-for="(d, i) in ICONS.check" :key="i" :d="d" />
              </svg>
              已关联
            </span>
            <span v-else class="inline-flex h-[22px] shrink-0 items-center whitespace-nowrap rounded-full bg-[#EEF1F6] px-2 text-[11.5px] font-semibold leading-none text-text-body">未关联</span>
          </div>
          <div class="px-5 pb-5 pt-4">
            <div class="min-w-0 rounded-[10px] border border-border bg-muted p-3">
              <div class="mb-2 flex items-center justify-between gap-2">
                <span class="text-[11.5px] font-medium tracking-[0.01em] text-text-placeholder">链上地址</span>
                <span class="inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card px-2 text-[11px] font-semibold text-text-title">
                  <span class="h-[7px] w-[7px] rounded-full bg-[#FF0420]" />
                  OP Mainnet
                </span>
              </div>
              <div class="flex min-w-0 items-center gap-1.5">
                <span
                  class="flex h-[34px] min-w-0 flex-1 items-center overflow-hidden whitespace-nowrap rounded-lg border border-border bg-card px-2.5 text-[12.5px] tracking-[0.01em] text-text-title"
                  :title="walletAddress || '未关联 Semi'"
                  :data-address="walletAddress"
                  data-testid="wallet-address"
                >
                  <span class="truncate font-mono">{{ walletAddress ? shortWalletAddress : '未关联 Semi' }}</span>
                </span>
                <button
                  type="button"
                  class="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[7px] border border-border bg-card text-text-body transition-colors hover:border-border-strong hover:bg-muted hover:text-text-title disabled:cursor-not-allowed disabled:opacity-40"
                  title="复制地址"
                  aria-label="复制地址"
                  :disabled="!walletAddress"
                  data-testid="wallet-copy"
                  @click="copyWalletAddress"
                >
                  <svg class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path v-for="(d, i) in ICONS.copy" :key="i" :d="d" />
                  </svg>
                </button>
                <a
                  v-if="walletAddress"
                  :href="explorerUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[7px] border border-border bg-card text-text-body transition-colors hover:border-border-strong hover:bg-muted hover:text-text-title"
                  title="在区块浏览器中查看"
                  aria-label="在区块浏览器中查看"
                  data-testid="wallet-explorer"
                >
                  <svg class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path v-for="(d, i) in ICONS.external" :key="i" :d="d" />
                  </svg>
                </a>
                <button
                  v-else
                  type="button"
                  disabled
                  class="flex h-[30px] w-[30px] shrink-0 cursor-not-allowed items-center justify-center rounded-[7px] border border-border bg-card text-text-body opacity-40"
                  title="在区块浏览器中查看"
                  aria-label="在区块浏览器中查看"
                  data-testid="wallet-explorer"
                >
                  <svg class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path v-for="(d, i) in ICONS.external" :key="i" :d="d" />
                  </svg>
                </button>
              </div>
              <div class="mt-2.5 flex items-center gap-3">
                <div class="h-[58px] w-[58px] shrink-0 rounded-lg border border-border bg-white p-1" aria-label="钱包地址二维码" data-testid="wallet-qr">
                  <svg viewBox="0 0 21 21" shape-rendering="crispEdges" class="h-full w-full" aria-hidden="true">
                    <rect
                      v-for="(r, i) in qrRects"
                      :key="i"
                      :x="r.x"
                      :y="r.y"
                      :width="r.w"
                      :height="r.h"
                      :fill="r.fill || '#1A1D2E'"
                    />
                  </svg>
                </div>
                <div class="min-w-0 text-xs leading-[18px] text-text-body">
                  <b class="block text-[12.5px] font-semibold text-text-title">{{ hasSemi ? 'Semi 账号已关联' : 'Semi 账号未关联' }}</b>
                  <span class="break-words">扫码或复制地址即可向该钱包转账</span>
                  <div class="mt-0.5 text-[11.5px] text-text-placeholder">网络 OP Mainnet · 原生代币 ETH</div>
                  <div class="mt-0.5 break-all font-mono text-[11px] tracking-[0.01em] text-text-placeholder" data-testid="wallet-semi-id">Semi ID · {{ semiId || '—' }}</div>
                </div>
              </div>
            </div>

            <div class="mt-3.5 border-t border-[#EEF1F6] pt-3">
              <div class="mb-1 flex items-center justify-between gap-2">
                <span class="text-[11.5px] font-medium tracking-[0.01em] text-text-placeholder">积分资产</span>
                <span class="inline-flex items-center gap-1 text-[11px] text-text-placeholder">
                  <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path v-for="(d, i) in ICONS.lock" :key="i" :d="d" />
                  </svg>
                  仅自己可见
                </span>
              </div>
              <div class="flex items-center justify-between gap-2.5 py-1.5 text-[12.5px] text-text-body">
                <span class="inline-flex min-w-0 items-center gap-1.5">
                  <span class="inline-flex h-[18px] min-w-[24px] items-center justify-center rounded-full bg-primary-soft px-1.5 text-[10.5px] font-bold leading-none text-primary">NT</span>
                  <span class="font-semibold text-text-title">NT</span>
                </span>
                <span class="text-sm font-bold tabular-nums text-primary" data-testid="wallet-nt-points">{{ ntPoints }}</span>
              </div>
            </div>

            <div class="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#EEF1F6] pt-3 text-xs text-text-placeholder">
              <span>{{ hasSemi ? '已关联 Semi · ' : '' }}仅自己可见</span>
              <NuxtLink
                :to="walletLink"
                class="inline-flex items-center gap-1 text-[12.5px] font-medium text-primary hover:text-primary-hover"
                data-testid="wallet-manage-link"
              >
                在个人主页查看资产与交易记录
                <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.chevronRight" :key="i" :d="d" />
                </svg>
              </NuxtLink>
            </div>
          </div>
        </section>

        <!-- 社区管理（仅当前社区管理员可见） -->
        <section
          v-if="communityStore.currentCommunityId && isCommunityAdmin"
          id="admin"
          data-settings-section
          class="min-w-0 scroll-mt-24 rounded-xl border border-border bg-card shadow-soft lg:scroll-mt-20"
          aria-label="社区管理"
          data-testid="settings-admin-section"
        >
          <div class="flex items-center justify-between gap-3 border-b border-[#EEF1F6] px-5 py-4">
            <div class="flex min-w-0 items-center gap-2.5">
              <span class="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.users" :key="i" :d="d" />
                </svg>
              </span>
              <div class="min-w-0">
                <div class="text-sm font-semibold leading-[19px] text-text-title">社区管理</div>
                <div class="mt-0.5 text-[11.5px] leading-4 text-text-placeholder">{{ communityName }} · 成员、权限与功能设置</div>
              </div>
            </div>
            <span class="hidden whitespace-nowrap text-xs text-text-placeholder sm:inline">按角色显示</span>
          </div>
          <div class="min-w-0">
            <NuxtLink
              :to="{ path: `/community/${communityStore.currentCommunityId}/manage`, query: { tab: 'members' } }"
              class="flex min-w-0 items-center gap-3 border-t border-[#EEF1F6] px-4 py-3.5 transition-colors first:border-t-0 hover:bg-[#FBFCFF]"
              data-testid="admin-members"
            >
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#F1F4F9] text-text-body">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.users" :key="i" :d="d" />
                </svg>
              </span>
              <div class="min-w-0 flex-1">
                <div class="text-[13.5px] font-semibold leading-[19px] text-text-title">成员管理</div>
                <div class="mt-0.5 truncate text-[12.5px] leading-[18px] text-text-placeholder">{{ communityName }} · 成员、审批、转让</div>
              </div>
              <span class="inline-flex h-[22px] shrink-0 items-center whitespace-nowrap rounded-full bg-primary-soft px-2 text-[11.5px] font-semibold leading-none text-primary">管理员</span>
              <svg class="h-4 w-4 shrink-0 text-[#B6BDCD]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path v-for="(d, i) in ICONS.chevronRight" :key="i" :d="d" />
              </svg>
            </NuxtLink>

            <NuxtLink
              v-if="isSuperAdmin"
              :to="{ path: `/community/${communityStore.currentCommunityId}/manage`, query: { tab: 'permissions' } }"
              class="flex min-w-0 items-center gap-3 border-t border-[#EEF1F6] px-4 py-3.5 transition-colors hover:bg-[#FBFCFF]"
              data-testid="admin-permissions"
            >
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#F1F4F9] text-text-body">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.key" :key="i" :d="d" />
                </svg>
              </span>
              <div class="min-w-0 flex-1">
                <div class="text-[13.5px] font-semibold leading-[19px] text-text-title">社区发布权限管理</div>
                <div class="mt-0.5 truncate text-[12.5px] leading-[18px] text-text-placeholder">设置谁可以发任务、谁可以发活动</div>
              </div>
              <span class="inline-flex h-[22px] shrink-0 items-center whitespace-nowrap rounded-full bg-[#EEF1F6] px-2 text-[11.5px] font-semibold leading-none text-text-body">超级管理员</span>
              <svg class="h-4 w-4 shrink-0 text-[#B6BDCD]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path v-for="(d, i) in ICONS.chevronRight" :key="i" :d="d" />
              </svg>
            </NuxtLink>

            <NuxtLink
              v-if="isSuperAdmin"
              :to="{ path: `/community/${communityStore.currentCommunityId}/manage`, query: { tab: 'settings' } }"
              class="flex min-w-0 items-center gap-3 border-t border-[#EEF1F6] px-4 py-3.5 transition-colors hover:bg-[#FBFCFF]"
              data-testid="admin-community-settings"
            >
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#F1F4F9] text-text-body">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.cog" :key="i" :d="d" />
                </svg>
              </span>
              <div class="min-w-0 flex-1">
                <div class="text-[13.5px] font-semibold leading-[19px] text-text-title">社区功能设置</div>
                <div class="mt-0.5 truncate text-[12.5px] leading-[18px] text-text-placeholder">社区公开可见性，社区标签管理，社区功能包管理</div>
              </div>
              <span class="inline-flex h-[22px] shrink-0 items-center whitespace-nowrap rounded-full bg-[#EEF1F6] px-2 text-[11.5px] font-semibold leading-none text-text-body">超级管理员</span>
              <svg class="h-4 w-4 shrink-0 text-[#B6BDCD]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path v-for="(d, i) in ICONS.chevronRight" :key="i" :d="d" />
              </svg>
            </NuxtLink>

            <NuxtLink
              v-if="isSuperAdmin && billingEnabled"
              :to="`/community/${communityStore.currentCommunityId}/billing-settings`"
              class="flex min-w-0 items-center gap-3 border-t border-[#EEF1F6] px-4 py-3.5 transition-colors hover:bg-[#FBFCFF]"
              data-testid="admin-commission"
            >
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#F1F4F9] text-text-body">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.cash" :key="i" :d="d" />
                </svg>
              </span>
              <div class="min-w-0 flex-1">
                <div class="text-[13.5px] font-semibold leading-[19px] text-text-title">社区抽成设置</div>
                <div class="mt-0.5 truncate text-[12.5px] leading-[18px] text-text-placeholder">按类目设置服务费率（封顶 20%）</div>
              </div>
              <span class="inline-flex h-[22px] shrink-0 items-center whitespace-nowrap rounded-full bg-[#EEF1F6] px-2 text-[11.5px] font-semibold leading-none text-text-body">超级管理员</span>
              <svg class="h-4 w-4 shrink-0 text-[#B6BDCD]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path v-for="(d, i) in ICONS.chevronRight" :key="i" :d="d" />
              </svg>
            </NuxtLink>
          </div>
        </section>

        <!-- 帮助与反馈 -->
        <section
          id="help"
          data-settings-section
          class="min-w-0 scroll-mt-24 rounded-xl border border-border bg-card shadow-soft lg:scroll-mt-20"
          aria-label="帮助与反馈"
          data-testid="settings-help-section"
        >
          <div class="flex items-center justify-between gap-3 border-b border-[#EEF1F6] px-5 py-4">
            <div class="flex min-w-0 items-center gap-2.5">
              <span class="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] bg-[#F1F4F9] text-text-body">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.help" :key="i" :d="d" />
                </svg>
              </span>
              <div class="min-w-0">
                <div class="text-sm font-semibold leading-[19px] text-text-title">帮助与反馈</div>
                <div class="mt-0.5 text-[11.5px] leading-4 text-text-placeholder">常见问题与使用说明</div>
              </div>
            </div>
            <NuxtLink
              to="/settings/help"
              class="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[12.5px] font-medium text-primary hover:text-primary-hover"
              data-testid="help-all-link"
            >
              全部帮助
              <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path v-for="(d, i) in ICONS.chevronRight" :key="i" :d="d" />
              </svg>
            </NuxtLink>
          </div>
          <div class="min-w-0">
            <NuxtLink
              to="/settings/help/faq"
              class="flex min-w-0 items-center gap-3 border-t border-[#EEF1F6] px-4 py-3.5 transition-colors first:border-t-0 hover:bg-[#FBFCFF]"
              data-testid="help-faq-link"
            >
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#F1F4F9] text-text-body">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path v-for="(d, i) in ICONS.book" :key="i" :d="d" />
                </svg>
              </span>
              <div class="min-w-0 flex-1">
                <div class="text-[13.5px] font-semibold leading-[19px] text-text-title">常见问题</div>
                <div class="mt-0.5 truncate text-[12.5px] leading-[18px] text-text-placeholder">常见问题、流程说明、功能介绍</div>
              </div>
              <svg class="h-4 w-4 shrink-0 text-[#B6BDCD]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path v-for="(d, i) in ICONS.chevronRight" :key="i" :d="d" />
              </svg>
            </NuxtLink>
          </div>
        </section>
      </div>
    </div>

    <!-- 绑定手机号 / 邮箱弹窗 -->
    <Transition name="modal">
      <div
        v-if="showBindModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        data-testid="bind-modal"
        @click.self="closeBindModal"
      >
        <div class="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-soft-lg" role="dialog" aria-modal="true">
          <div class="mb-4 flex items-center gap-2.5">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-primary-soft text-primary">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path v-for="(d, i) in (bindKind === 'phone' ? ICONS.phone : ICONS.mail)" :key="i" :d="d" />
              </svg>
            </span>
            <div>
              <h3 class="text-[15px] font-semibold leading-[21px] text-text-title">{{ bindKind === 'phone' ? '绑定手机号' : '绑定邮箱' }}</h3>
              <p class="text-[11.5px] leading-4 text-text-placeholder">{{ bindKind === 'phone' ? '验证手机号后完成绑定' : '验证邮箱后完成绑定' }}</p>
            </div>
          </div>
          <div class="mb-4 space-y-2">
            <input
              v-if="bindKind === 'phone'"
              v-model="bindIdentifier"
              data-testid="bind-identifier"
              type="tel"
              maxlength="11"
              placeholder="11 位手机号"
              aria-label="手机号"
              class="h-10 w-full rounded-lg border border-border bg-input-bg px-3 text-sm text-text-title placeholder:text-text-placeholder focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/15"
              :disabled="bindLoading"
            />
            <input
              v-else
              v-model="bindIdentifier"
              data-testid="bind-identifier"
              type="email"
              placeholder="name@example.com"
              aria-label="邮箱"
              class="h-10 w-full rounded-lg border border-border bg-input-bg px-3 text-sm text-text-title placeholder:text-text-placeholder focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/15"
              :disabled="bindLoading"
            />
            <div class="flex gap-2">
              <input
                v-model="bindCode"
                data-testid="bind-code"
                type="text"
                maxlength="6"
                placeholder="6 位验证码"
                aria-label="验证码"
                class="h-10 min-w-0 flex-1 rounded-lg border border-border bg-input-bg px-3 text-sm text-text-title placeholder:text-text-placeholder focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/15"
                :disabled="bindLoading"
              />
              <button
                type="button"
                data-testid="bind-send-code"
                class="inline-flex h-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-text-title transition-colors hover:border-border-strong hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                :disabled="bindLoading || bindCountdown > 0 || !canSendBindCode"
                @click="sendBindCode"
              >
                {{ bindCountdown > 0 ? `${bindCountdown}s` : '获取验证码' }}
              </button>
            </div>
          </div>
          <p v-if="bindError" class="mb-3 text-xs text-destructive">{{ bindError }}</p>
          <div class="flex gap-2">
            <button
              type="button"
              class="inline-flex h-[34px] flex-1 items-center justify-center rounded-lg border border-border bg-card text-[12.5px] font-medium text-text-title transition-colors hover:border-border-strong hover:bg-muted disabled:opacity-50"
              :disabled="bindLoading"
              @click="closeBindModal"
            >取消</button>
            <button
              type="button"
              data-testid="bind-submit"
              class="inline-flex h-[34px] flex-1 items-center justify-center rounded-lg bg-primary text-[12.5px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              :disabled="bindLoading || !canSubmitBind"
              @click="submitBind"
            >{{ bindLoading ? '提交中...' : '确认绑定' }}</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 注销账号弹窗 -->
    <Transition name="modal">
      <div
        v-if="showDeleteModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        data-testid="delete-modal"
        @click.self="showDeleteModal = false"
      >
        <div class="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-soft-lg" role="dialog" aria-modal="true">
          <div class="mb-3 flex items-center gap-2.5">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-destructive-soft text-destructive">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path v-for="(d, i) in ICONS.warning" :key="i" :d="d" />
              </svg>
            </span>
            <div>
              <h3 class="text-[15px] font-semibold leading-[21px] text-text-title">注销 BAI 账号</h3>
              <p class="text-[11.5px] leading-4 text-text-placeholder">二次确认</p>
            </div>
          </div>
          <p class="mb-3 text-[12.5px] leading-[19px] text-text-body">
            注销后将无法登录本账号；手机号 / 邮箱可被重新注册。不影响你的 Semi 账号。
          </p>
          <div class="mb-1.5 text-[11.5px] text-text-placeholder">请输入「注销」确认：</div>
          <input
            v-model="deleteConfirmText"
            data-testid="delete-confirm-input"
            type="text"
            class="mb-3 h-10 w-full rounded-lg border border-border bg-input-bg px-3 text-sm text-text-title placeholder:text-text-placeholder focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/15"
            placeholder="注销"
            aria-label="输入注销确认"
          />
          <p v-if="deleteError" class="mb-3 text-xs text-destructive">{{ deleteError }}</p>
          <div class="flex gap-2">
            <button
              type="button"
              class="inline-flex h-[34px] flex-1 items-center justify-center rounded-lg border border-border bg-card text-[12.5px] font-medium text-text-title transition-colors hover:border-border-strong hover:bg-muted disabled:opacity-50"
              :disabled="deleteLoading"
              @click="showDeleteModal = false"
            >取消</button>
            <button
              type="button"
              data-testid="delete-confirm"
              class="inline-flex h-[34px] flex-1 items-center justify-center rounded-lg bg-destructive text-[12.5px] font-semibold text-white transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              :disabled="deleteLoading || deleteConfirmText !== '注销'"
              @click="confirmDeleteAccount"
            >{{ deleteLoading ? '注销中...' : '确认注销' }}</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 登出确认弹窗 -->
    <Transition name="modal">
      <div
        v-if="showLogoutModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        data-testid="logout-modal"
        @click.self="showLogoutModal = false"
      >
        <div class="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-soft-lg" role="dialog" aria-modal="true">
          <div class="mb-3 flex items-center gap-2.5">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#F1F4F9] text-text-body">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path v-for="(d, i) in ICONS.logout" :key="i" :d="d" />
              </svg>
            </span>
            <div>
              <h3 class="text-[15px] font-semibold leading-[21px] text-text-title">确认登出</h3>
              <p class="text-[11.5px] leading-4 text-text-placeholder">退出当前账号</p>
            </div>
          </div>
          <p class="mb-4 text-[12.5px] leading-[19px] text-text-body">确定要登出吗？登出后需要重新登录。</p>
          <div class="flex gap-2">
            <button
              type="button"
              data-testid="logout-cancel"
              class="inline-flex h-[34px] flex-1 items-center justify-center rounded-lg border border-border bg-card text-[12.5px] font-medium text-text-title transition-colors hover:border-border-strong hover:bg-muted"
              @click="showLogoutModal = false"
            >取消</button>
            <button
              type="button"
              data-testid="logout-confirm"
              class="inline-flex h-[34px] flex-1 items-center justify-center rounded-lg bg-primary text-[12.5px] font-semibold text-white transition-colors hover:bg-primary-hover"
              @click="confirmLogout"
            >确认登出</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiUrl, resolvePublicApiBase } from '~/utils/publicApiBase'
import { useUserStore } from '~/stores/user'
import { useCommunityStore } from '~/stores/community'

definePageMeta({
  layout: 'default',
  middleware: 'auth'
})

const ICONS: Record<string, string[]> = {
  user: ['M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z'],
  shield: ['M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z'],
  wallet: ['M21 12a2.25 2.25 0 0 0-2.25-2.25H15a3 3 0 1 1-6 0H5.25A2.25 2.25 0 0 0 3 12m18 0v6a2.25 2.25 0 0 1-2.25 2.25H5.25A2.25 2.25 0 0 1 3 18v-6m18 0V9M3 12V9m18 0a2.25 2.25 0 0 0-2.25-2.25H5.25A2.25 2.25 0 0 0 3 9m18 0V6a2.25 2.25 0 0 0-2.25-2.25H5.25A2.25 2.25 0 0 0 3 6v3'],
  pencil: ['m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10'],
  help: ['M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 5.25h.008v.008H12v-.008Z'],
  logout: ['M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9'],
  external: ['M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25'],
  image: ['m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z'],
  info: ['m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z'],
  phone: ['M10.5 1.5H8.25A2.25 2.25 0 0 0 6 3.75v16.5a2.25 2.25 0 0 0 2.25 2.25h7.5A2.25 2.25 0 0 0 18 20.25V3.75a2.25 2.25 0 0 0-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3'],
  mail: ['M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75'],
  link: ['M13.19 8.688a4.5 4.5 0 0 1 1.242 7.244l-4.5 4.5a4.5 4.5 0 0 1-6.364-6.364l1.757-1.757m13.35-.622 1.757-1.757a4.5 4.5 0 0 0-6.364-6.364l-4.5 4.5a4.5 4.5 0 0 1 1.242 7.244'],
  warning: ['M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z'],
  lock: ['M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z'],
  copy: ['M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 0 1-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 0 1 1.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 0 0-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 0 1-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 0 0-3.375-3.375h-1.5a1.125 1.125 0 0 1-1.125-1.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H9.75'],
  book: ['M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25'],
  chevronRight: ['m8.25 4.5 7.5 7.5-7.5 7.5'],
  check: ['m4.5 12.75 6 6 9-13.5'],
  cog: ['M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 0 1 0 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 0 1 0-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281Z', 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'],
  users: ['M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z'],
  key: ['M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z'],
  cash: ['M2.25 18.75a60.07 60.07 0 0 1 15.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 0 1 3 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 0 0-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 0 1-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 0 0 3 15h-.75M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm3 0h.008v.008H18V10.5Zm-12 0h.008v.008H6V10.5Z'],
}

const personalNav = [
  { id: 'profile', label: '个人资料', icon: 'user' },
  { id: 'security', label: '账号与安全', icon: 'shield' },
  { id: 'wallet', label: '数字钱包', icon: 'wallet' },
]
const moreNav = [
  { id: 'help', label: '帮助与反馈', icon: 'help' },
]

const router = useRouter()
const route = useRoute()
const runtimeConfig = useRuntimeConfig()
const userStore = useUserStore()
const communityStore = useCommunityStore()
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
  clearPreview: clearProfilePreview,
} = useFileUpload()

const user = computed(() => userStore.user)

// ---------- 社区 / 角色 ----------
const communityStoreReady = ref(false)
const communityName = computed(() => communityStore.currentCommunity?.name || '未选择社区')
const isSuperAdmin = computed(() => {
  const c = communityStore.currentCommunity
  if (!c) return false
  return c.myRole === 'super_admin' || (!!user.value?.id && c.superAdminId === user.value.id)
})
const isCommunityAdmin = computed(() => {
  const r = communityStore.currentCommunity?.myRole
  return isSuperAdmin.value || r === 'sub_admin'
})
// 账单/收银台开关：未开启时不展示账单相关入口（功能代码保留）
const billingEnabled = computed(() => communityStore.currentCommunity?.billingEnabled === true)
const roleLabel = computed(() => {
  const r = communityStore.currentCommunity?.myRole
  if (isSuperAdmin.value || r === 'super_admin') return '超级管理员'
  if (r === 'sub_admin') return '管理员'
  return '成员'
})
const ntPoints = computed(() => {
  const v = communityStore.currentCommunity?.myPoints
  return typeof v === 'number' ? v : Number(v || 0) || 0
})

// ---------- 基础资料展示 ----------
const shortUserId = computed(() => {
  const id = user.value?.id
  if (!id || typeof id !== 'string') return '—'
  if (id.length <= 12) return id
  return `${id.slice(0, 6)}...${id.slice(-4)}`
})
const avatarInitial = computed(() => {
  const n = (user.value?.name || '用户').trim()
  return n ? n[0] : '?'
})
const identityTypeLabel = computed(() => ((user.value as any)?.userType === 'community' ? '社区' : '成员'))
const joinedLabel = computed(() => {
  const raw = (user.value as any)?.created_at
  if (!raw) return ''
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return ''
  return `加入于 ${d.getFullYear()}年${d.getMonth() + 1}月`
})
const walletLink = computed(() => {
  const id = user.value?.id
  if (!id) return '/'
  return `/member/${id}`
})

// ---------- 账号安全 ----------
const hasPhone = computed(() => !!(user.value as any)?.phone || !!(user.value as any)?.hasPhone)
const hasEmail = computed(() => !!(user.value as any)?.email || !!(user.value as any)?.hasEmail)
const hasSemi = computed(() => !!(user.value as any)?.semi_id || !!(user.value as any)?.hasSemi)
const semiId = computed(() => (user.value as any)?.semi_id || '')
const boundCount = computed(() => [hasPhone.value, hasEmail.value, hasSemi.value].filter(Boolean).length)

const maskPhone = (p?: string) => {
  if (!p || p.length < 7) return p || ''
  return p.slice(0, 3) + '****' + p.slice(-4)
}
const maskEmail = (e?: string) => {
  if (!e || !e.includes('@')) return e || ''
  const [a, b] = e.split('@')
  return (a.slice(0, 2) || '*') + '***@' + b
}

const showBindModal = ref(false)
const showDeleteModal = ref(false)
const showLogoutModal = ref(false)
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

const canSendBindCode = computed(() => {
  if (bindKind.value === 'phone') return /^\d{11}$/.test(bindIdentifier.value.trim())
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bindIdentifier.value.trim())
})
const canSubmitBind = computed(() => canSendBindCode.value && /^\d{6}$/.test(bindCode.value.trim()))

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
  const base = resolvePublicApiBase(runtimeConfig.public.apiUrl as string)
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

// ---------- 个人资料编辑（默认只读） ----------
const profileAvatarInput = ref<HTMLInputElement | null>(null)
const profileNameInput = ref<HTMLInputElement | null>(null)
const profileEditing = ref(false)
const profileSaving = ref(false)
const profileError = ref<string | null>(null)
const profileForm = reactive({
  name: '',
  bio: '',
  avatar: '',
  userType: '' as '' | 'member' | 'community',
})
const profileAvatarSrc = computed(() => profilePreviewUrl.value || profileForm.avatar || '')
const profileNameEmpty = computed(() => !profileForm.name?.trim())

function syncProfileFormFromUser() {
  const u = userStore.user
  if (!u) return
  profileForm.name = u.name || ''
  profileForm.bio = u.bio || ''
  profileForm.avatar = u.avatar || ''
  profileForm.userType = (u as any).userType || 'member'
}
watch(() => userStore.user, () => {
  if (!profileEditing.value) syncProfileFormFromUser()
}, { immediate: true })
watch([() => profileForm.name, () => profileForm.bio], () => {
  if (profileEditing.value && profileError.value) profileError.value = null
})

function resetProfileForm() {
  syncProfileFormFromUser()
  profileError.value = null
  clearProfilePreview()
}

function startProfileEdit() {
  if (profileSaving.value || profileUploading.value) return
  resetProfileForm()
  profileEditing.value = true
  nextTick(() => profileNameInput.value?.focus())
}

function cancelProfile() {
  if (profileSaving.value) return
  resetProfileForm()
  profileEditing.value = false
}

async function onProfileAvatarChange(e: Event) {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  try {
    const url = await profileUploadFile(file)
    if (url) profileForm.avatar = url
  } finally {
    target.value = ''
  }
}

function clearProfileAvatar() {
  clearProfilePreview()
  profileForm.avatar = ''
}

async function saveProfile() {
  if (profileSaving.value || profileUploading.value) return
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
      bio: profileForm.bio?.trim() || '',
      avatar: profileForm.avatar || '',
    })
    if (result.success) {
      const updatedUser = await getMe()
      userStore.setUser({
        ...updatedUser,
        userType: (updatedUser as any).userType || 'member',
      })
      clearProfilePreview()
      syncProfileFormFromUser()
      profileEditing.value = false
      toast.add({ title: '保存成功', description: '个人信息已更新' })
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

// ---------- 数字钱包 ----------
const walletAddress = computed(() => (user.value as any)?.evm_chain_address || '')
const shortWalletAddress = computed(() => {
  const a = walletAddress.value
  if (!a) return ''
  if (a.length <= 12) return a
  return `${a.slice(0, 6)}...${a.slice(-4)}`
})
const explorerUrl = computed(() =>
  walletAddress.value ? `https://optimistic.etherscan.io/address/${walletAddress.value}` : 'https://optimistic.etherscan.io'
)

type QrRect = { x: number; y: number; w: number; h: number; fill?: string }
const qrRects = computed<QrRect[]>(() => {
  const size = 21
  const rects: QrRect[] = []
  let r = 0x53d7c0de
  const rnd = () => {
    r = (Math.imul(r, 1664525) + 1013904223) >>> 0
    return r / 4294967296
  }
  const inFinder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7)
  const finder = (ox: number, oy: number) => {
    rects.push({ x: ox, y: oy, w: 7, h: 7 })
    rects.push({ x: ox + 1, y: oy + 1, w: 5, h: 5, fill: '#FFFFFF' })
    rects.push({ x: ox + 2, y: oy + 2, w: 3, h: 3 })
  }
  finder(0, 0)
  finder(size - 7, 0)
  finder(0, size - 7)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (inFinder(x, y)) continue
      if (x >= 8 && x <= 12 && y >= 8 && y <= 12) continue
      if (rnd() > 0.52) rects.push({ x, y, w: 1, h: 1 })
    }
  }
  return rects
})

const copyWalletAddress = async () => {
  const addr = walletAddress.value
  if (!addr) return
  const fallbackCopy = () => {
    const ta = document.createElement('textarea')
    ta.value = addr
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    if (!ok) throw new Error('copy failed')
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(addr)
    } else {
      fallbackCopy()
    }
    toast.add({ title: '已复制钱包地址', color: 'green' })
  } catch {
    try {
      fallbackCopy()
      toast.add({ title: '已复制钱包地址', color: 'green' })
    } catch {
      toast.add({ title: '复制失败，请手动复制', color: 'red' })
    }
  }
}

// ---------- 子导航滚动高亮 & hash 定位 ----------
const activeSection = ref('profile')
const sectionOrder = computed(() => {
  const ids = ['profile', 'security', 'wallet']
  if (isCommunityAdmin.value) ids.push('admin')
  ids.push('help')
  return ids
})

function onWindowScroll() {
  const offset = typeof window !== 'undefined' && window.innerWidth >= 1024 ? 96 : 150
  let current = sectionOrder.value[0]
  for (const id of sectionOrder.value) {
    const el = document.getElementById(id)
    if (!el) continue
    if (el.getBoundingClientRect().top <= offset) current = id
  }
  // 最后一个分区可能因页面高度不足无法滚动到顶部，触底时高亮最后一项
  if (typeof window !== 'undefined' && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
    const lastId = [...sectionOrder.value].reverse().find((id) => document.getElementById(id))
    if (lastId) current = lastId
  }
  activeSection.value = current
}

function scrollToHash() {
  const hash = (route.hash || '').replace('#', '')
  if (!hash) return
  nextTick(() => {
    setTimeout(() => {
      const el = document.getElementById(hash)
      if (el) {
        el.scrollIntoView({ behavior: 'auto', block: 'start' })
        activeSection.value = hash
      }
    }, 60)
  })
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

onMounted(async () => {
  if (typeof window !== 'undefined') {
    window.addEventListener('scroll', onWindowScroll, { passive: true })
  }
  onWindowScroll()
  scrollToHash()
  await userStore.getUser()
  if (!communityStore.currentCommunity) {
    if (!communityStore.currentCommunityId) communityStore.loadFromStorage()
    if (communityStore.currentCommunityId) {
      try {
        communityStoreReady.value = true
        await communityStore.initialize()
      } catch {
        // ignore
      }
    }
  }

  const q = route.query
  if (q.linked === 'semi') {
    toast.add({ title: 'Semi 关联成功', color: 'green' })
    refreshMe().catch(() => {})
  }
  if (typeof q.link_error === 'string' && q.link_error) {
    toast.add({ title: '关联失败', description: decodeURIComponent(q.link_error), color: 'red' })
  }
})

watch(() => route.hash, () => {
  scrollToHash()
})

onBeforeUnmount(() => {
  if (bindTimer) clearInterval(bindTimer)
  clearProfilePreview()
  if (typeof window !== 'undefined') {
    window.removeEventListener('scroll', onWindowScroll)
  }
})
</script>

<style scoped>
.avatar-gradient {
  background: linear-gradient(140deg, #DBEAFE 0%, #EFF6FF 60%, #FFFFFF 100%);
  box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.18);
}

.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
.modal-enter-active > div,
.modal-leave-active > div {
  transition: transform 0.2s ease;
}
.modal-enter-from > div,
.modal-leave-to > div {
  transform: scale(0.96);
}
</style>
