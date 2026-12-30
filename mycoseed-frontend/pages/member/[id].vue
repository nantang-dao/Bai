<template>
  <div class="mx-auto w-full max-w-[1180px] pb-6" data-testid="member-profile-page">
    <!-- 页面标题 -->
    <div class="mb-4 flex flex-wrap items-center justify-between gap-4">
      <div class="min-w-0">
        <h1 class="text-2xl font-semibold leading-8 tracking-[0.005em] text-text-title">个人主页</h1>
        <p class="mt-[3px] text-[13px] leading-5 text-text-body">查看个人资料、链上身份与任务动态</p>
      </div>
      <span class="inline-flex h-[34px] shrink-0 items-center gap-[7px] whitespace-nowrap rounded-full border border-border bg-card px-3 text-[12.5px] font-medium text-text-body">
        <span class="h-[7px] w-[7px] rounded-full bg-success" />
        当前社区 <b class="font-semibold text-text-title">{{ currentCommunityName }}</b>
      </span>
    </div>

    <!-- Hero：资料卡 + 数字身份卡（移动端为翻转卡） -->
    <section
      class="mb-5"
      data-testid="profile-hero"
    >
      <div
        class="flip-card-container"
        :class="{ 'is-flipped': isFlipped, 'cursor-pointer': canFlip, 'cursor-default': !canFlip }"
        data-testid="profile-flip-card"
        @click="handleFlipCardClick"
      >
        <div class="flip-card-inner">
          <!-- 资料卡（移动端正面） -->
          <div
            class="flip-card-face flip-card-front relative flex min-w-0 flex-col rounded-xl border border-border bg-card px-5 pb-0 pt-5 shadow-soft sm:px-[26px] sm:pt-6"
            data-testid="profile-card"
          >
        <!-- 移动端翻转提示（仅已绑定 Semi 可见，位于卡片右上角） -->
        <span
          v-if="walletAddress"
          data-testid="profile-flip-hint"
          class="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-1 text-[10.5px] font-medium leading-none text-primary lg:hidden sm:static sm:mb-2 sm:self-end"
        >
          <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
          </svg>
          点击翻转查看数字身份
        </span>
        <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-[18px]">
          <!-- 头像 -->
          <div class="shrink-0">
            <PixelAvatar
              v-if="member?.avatar"
              :src="member.avatar"
              size="xl"
              class="!h-[88px] !w-[88px]"
              data-testid="profile-avatar"
            />
            <PixelAvatar
              v-else
              :seed="member?.name || member?.avatarSeed || 'user'"
              size="xl"
              class="!h-[88px] !w-[88px]"
              data-testid="profile-avatar"
            />
          </div>

          <!-- 姓名 / 标识 / 简介 -->
          <div class="min-w-0 flex-1 pt-0.5">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-[22px] font-semibold leading-7 tracking-[0.005em] text-text-title" data-testid="profile-name">
                {{ member?.name || '—' }}
              </h2>
              <span class="inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-full bg-[#EEF1F6] px-2 text-[11.5px] font-semibold leading-none text-text-body">
                成员
              </span>
              <span
                v-if="walletAddress"
                data-testid="profile-wallet-badge"
                class="inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-full bg-success-soft px-2 text-[11.5px] font-semibold leading-none text-success"
              >
                <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="m4.5 12.75 6 6 9-13.5" />
                </svg>
                已关联 Semi
              </span>
            </div>

            <div class="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px] text-text-placeholder">
              <span class="font-mono" data-testid="profile-handle">ID · {{ profileHandle || memberShortId }}</span>
              <template v-if="joinedText">
                <span class="h-[3px] w-[3px] rounded-full bg-[#C5CBDA]" />
                <span data-testid="profile-joined">加入于 {{ joinedText }}</span>
              </template>
              <template v-if="currentCommunityName">
                <span class="h-[3px] w-[3px] rounded-full bg-[#C5CBDA]" />
                <span data-testid="profile-community">{{ currentCommunityName }}</span>
              </template>
            </div>

            <p
              v-if="member?.bio"
              class="mt-2.5 max-w-[460px] text-[13.5px] leading-[22px] text-text-body"
              data-testid="profile-bio"
            >
              {{ member.bio }}
            </p>
          </div>

          <!-- 本人操作 -->
          <div v-if="isMyProfile" class="flex shrink-0 items-center gap-2 pt-1">
            <NuxtLink
              to="/settings#profile"
              data-testid="profile-edit-link"
              class="inline-flex h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-[15px] text-[13.5px] font-semibold text-white transition-colors hover:bg-primary-hover"
              @click.stop
            >
              <svg class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
              </svg>
              编辑资料
            </NuxtLink>
            <NuxtLink
              to="/settings"
              title="设置"
              aria-label="设置"
              data-testid="profile-settings-link"
              class="inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-border bg-card text-text-body transition-colors hover:border-border-strong hover:bg-muted hover:text-text-title"
              @click.stop
            >
              <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 0 1 0 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 0 1 0-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281Z" />
                <path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
              </svg>
            </NuxtLink>
          </div>
        </div>

        <div class="flex-1" aria-hidden="true" />

        <!-- 统计 -->
        <div
          class="mt-[22px] grid grid-cols-3 border-t border-[#EEF1F6]"
          data-testid="profile-stats"
        >
          <div
            v-for="stat in profileStats"
            :key="stat.key"
            class="relative flex flex-col gap-0.5 px-3.5 pb-[18px] pt-4 first:pl-0"
          >
            <span class="inline-flex items-center gap-[5px] text-[22px] font-bold leading-7 tracking-[-0.01em] tabular-nums text-text-title">
              {{ stat.value }}
            </span>
            <span class="inline-flex items-center gap-1 text-xs text-text-placeholder">{{ stat.label }}</span>
          </div>
        </div>
          </div>

          <!-- 数字身份卡（移动端背面；点击空白区域翻回正面） -->
          <aside
            class="flip-card-face flip-card-back flex min-w-0 flex-col rounded-xl border border-border bg-card px-5 pb-4 pt-5 shadow-soft"
            aria-label="数字身份"
            data-testid="profile-card-back"
          >
            <div class="flex min-h-0 flex-1 flex-col" data-testid="profile-wallet">
        <div class="mb-3.5 flex items-center justify-between gap-2.5">
          <div class="flex items-center gap-2.5">
            <span class="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] bg-primary-soft text-primary">
              <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 12a2.25 2.25 0 0 0-2.25-2.25H15a3 3 0 1 1-6 0H5.25A2.25 2.25 0 0 0 3 12m18 0v6a2.25 2.25 0 0 1-2.25 2.25H5.25A2.25 2.25 0 0 1 3 18v-6m18 0V9M3 12V9m18 0a2.25 2.25 0 0 0-2.25-2.25H5.25A2.25 2.25 0 0 0 3 9m18 0V6a2.25 2.25 0 0 0-2.25-2.25H5.25A2.25 2.25 0 0 0 3 6v3" />
              </svg>
            </span>
            <div>
              <div class="text-sm font-semibold leading-[19px] text-text-title">数字身份</div>
              <div class="mt-px text-[11.5px] leading-4 text-text-placeholder">Semi 与链上钱包</div>
            </div>
          </div>
          <span
            v-if="walletAddress"
            class="inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-full bg-success-soft px-2 text-[11.5px] font-semibold leading-none text-success"
          >
            <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m4.5 12.75 6 6 9-13.5" />
            </svg>
            已关联
          </span>
          <span
            v-else
            class="inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-full bg-[#EEF1F6] px-2 text-[11.5px] font-semibold leading-none text-text-body"
          >
            未关联
          </span>
        </div>

        <!-- 已关联钱包 -->
        <div
          v-if="walletAddress"
          class="rounded-[10px] border border-border bg-muted p-3"
          data-testid="member-wallet-bar"
        >
          <div class="mb-2 flex items-center justify-between gap-2">
            <span class="text-[11.5px] font-medium tracking-[0.01em] text-text-placeholder">链上地址</span>
            <span class="inline-flex h-[22px] items-center gap-[5px] whitespace-nowrap rounded-full border border-border bg-card px-2 text-[11px] font-semibold text-text-title">
              <span class="h-[7px] w-[7px] rounded-full bg-[#FF0420]" />
              {{ currentChain.name }}
            </span>
          </div>
          <div class="flex items-center gap-1.5">
            <span
              class="flex h-[34px] min-w-0 flex-1 items-center overflow-hidden whitespace-nowrap rounded-lg border border-border bg-card px-2.5 font-mono text-[12.5px] tracking-[0.01em] text-text-title"
              :title="walletAddress"
              data-testid="profile-wallet-address"
            >
              {{ truncatedAddress }}
            </span>
            <button
              type="button"
              class="inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[7px] border border-border bg-card text-text-body transition-colors hover:border-border-strong hover:bg-muted hover:text-text-title"
              title="复制地址"
              aria-label="复制地址"
              data-testid="profile-wallet-copy"
              @click.stop="copyAddress"
            >
              <svg class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 0 1-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 0 1 1.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 0 0-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 0 1-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 0 0-3.375-3.375h-1.5a1.125 1.125 0 0 1-1.125-1.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H9.75" />
              </svg>
            </button>
            <a
              :href="explorerUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[7px] border border-border bg-card text-text-body transition-colors hover:border-border-strong hover:bg-muted hover:text-text-title"
              title="在区块浏览器中查看"
              aria-label="在区块浏览器中查看"
              data-testid="profile-wallet-explorer"
              @click.stop
            >
              <svg class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
              </svg>
            </a>
          </div>
          <div class="mt-2.5 flex items-center gap-3">
            <div
              class="h-[58px] w-[58px] shrink-0 rounded-lg border border-border bg-white p-1"
              aria-label="钱包地址二维码"
              data-testid="member-qr"
              @click.stop
            >
              <svg viewBox="0 0 21 21" shape-rendering="crispEdges" class="h-full w-full" aria-hidden="true">
                <rect
                  v-for="(cell, idx) in qrRects"
                  :key="idx"
                  :x="cell.x"
                  :y="cell.y"
                  :width="cell.w"
                  :height="cell.h"
                  :fill="cell.fill"
                />
              </svg>
            </div>
            <div class="min-w-0 text-xs leading-[18px] text-text-body">
              <b class="block text-[12.5px] font-semibold text-text-title">Semi 账号已关联</b>
              扫码或复制地址即可向该钱包转账
              <div class="mt-0.5 text-[11.5px] text-text-placeholder">网络 {{ currentChain.name }} · 原生代币 {{ currentChain.nativeCurrency.symbol }}</div>
              <div v-if="semiId" class="mt-0.5 truncate font-mono text-[11px] text-text-placeholder" data-testid="profile-semi-id">
                Semi ID · {{ semiId }}
              </div>
            </div>
          </div>
        </div>

        <!-- 未关联钱包 -->
        <div
          v-else
          class="flex flex-col gap-2.5 rounded-[10px] border border-dashed border-border-strong bg-muted p-3.5"
          data-testid="profile-wallet-unlinked"
        >
          <div class="flex items-center justify-between gap-2.5">
            <div class="min-w-0">
              <div class="text-[13px] font-semibold text-text-title">数字身份</div>
              <div class="mt-0.5 text-xs leading-[18px] text-text-placeholder">
                {{ isMyProfile ? '尚未关联 Semi，关联后将自动同步链上地址' : '对方尚未关联 Semi 钱包' }}
              </div>
            </div>
            <span class="inline-flex h-[22px] shrink-0 items-center whitespace-nowrap rounded-full bg-[#EEF1F6] px-2 text-[11.5px] font-semibold leading-none text-text-body">
              未关联
            </span>
          </div>
          <div v-if="isMyProfile">
            <NuxtLink
              to="/settings#security"
              data-testid="profile-link-semi"
              class="inline-flex h-[34px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3 text-[13px] font-semibold text-white transition-colors hover:bg-primary-hover"
              @click.stop
            >
              <svg class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M13.19 8.688a4.5 4.5 0 0 1 1.242 7.244l-4.5 4.5a4.5 4.5 0 0 1-6.364-6.364l1.757-1.757m13.35-.622 1.757-1.757a4.5 4.5 0 0 0-6.364-6.364l-4.5 4.5a4.5 4.5 0 0 1 1.242 7.244" />
              </svg>
              关联 Semi
            </NuxtLink>
          </div>
        </div>

        <!-- 底部关联信息 -->
        <div class="mt-auto flex items-center justify-between gap-2 pt-3 text-xs text-text-placeholder">
          <span class="min-w-0 truncate">{{ walletFootText }}</span>
          <NuxtLink
            v-if="isMyProfile"
            to="/settings#wallet"
            data-testid="profile-manage-link"
            class="inline-flex shrink-0 items-center gap-1 text-[12.5px] font-medium text-primary hover:text-primary-hover"
            @click.stop
          >
            管理关联
            <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m8.25 4.5 7.5 7.5-7.5 7.5" />
            </svg>
          </NuxtLink>
        </div>
            </div>
          </aside>
        </div>
      </div>
    </section>

    <!-- 积分资产（仅自己可见，跨社区汇总；独立卡片位于资料卡/翻转卡下方） -->
    <section
      v-if="isMyProfile"
      class="mb-5 rounded-xl border border-border bg-card px-5 py-[18px] shadow-soft sm:px-[26px]"
      data-testid="profile-points-assets"
    >
      <div class="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span class="inline-flex items-center gap-1.5 text-[13px] font-semibold text-text-title">
          <svg class="h-3.5 w-3.5 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 12a2.25 2.25 0 0 0-2.25-2.25H15a3 3 0 1 1-6 0H5.25A2.25 2.25 0 0 0 3 12m18 0v6a2.25 2.25 0 0 1-2.25 2.25H5.25A2.25 2.25 0 0 1 3 18v-6m18 0V9M3 12V9m18 0a2.25 2.25 0 0 0-2.25-2.25H5.25A2.25 2.25 0 0 0 3 9m18 0V6a2.25 2.25 0 0 0-2.25-2.25H5.25A2.25 2.25 0 0 0 3 6v3" />
          </svg>
          积分资产
          <span class="font-normal text-text-placeholder">· 全部社区</span>
        </span>
        <span class="inline-flex items-center gap-[3px] text-[11px] text-text-placeholder">
          <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
          </svg>
          仅自己可见
        </span>
      </div>
      <div data-testid="member-points">
        <div v-if="hasAnyPoints" class="flex flex-wrap gap-2">
          <div
            v-if="showNt"
            data-testid="member-nt"
            class="inline-flex max-w-full items-center gap-2 rounded-lg border border-primary/15 bg-primary-soft px-2.5 py-1.5"
          >
            <span class="inline-flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold leading-none text-white">NT</span>
            <span class="truncate text-[12px] font-medium text-text-body">{{ ntAssetLabel }}</span>
            <span class="shrink-0 text-[13px] font-semibold tabular-nums text-primary">{{ ntBalanceDisplay }}</span>
          </div>
          <div
            v-for="row in offchainPoints"
            :key="row.communityId"
            data-testid="member-offchain-row"
            class="inline-flex max-w-full items-center gap-2 rounded-lg border border-border bg-muted px-2.5 py-1.5"
          >
            <span class="inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
              <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="8.25" />
                <path d="M12 7.5v9M14.6 9.6c-.5-.55-1.4-.9-2.6-.9-1.35 0-2.4.6-2.4 1.65 0 1 .8 1.45 2.4 1.8 1.6.35 2.4.85 2.4 1.85 0 1.05-1.05 1.65-2.4 1.65-1.2 0-2.1-.35-2.6-.9" />
              </svg>
            </span>
            <span class="truncate text-[12px] font-medium text-text-body">{{ row.communityName }} · {{ row.pointName }}</span>
            <span class="shrink-0 text-[13px] font-semibold tabular-nums text-text-title">{{ formatPoints(row.balance) }}</span>
          </div>
        </div>
        <div
          v-else
          data-testid="member-points-empty"
          class="rounded-lg border border-dashed border-border-strong bg-muted px-3.5 py-3 text-center text-[12px] text-text-placeholder"
        >
          暂无积分资产
        </div>
      </div>
    </section>

    <!-- 商城付款提示 -->
    <div
      v-if="marketPayHint"
      class="mb-5 flex items-start gap-3.5 rounded-xl border border-[#FDE3BE] bg-[#FFFBF4] px-[18px] py-4"
      data-testid="profile-pay-hint"
    >
      <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-warning-soft text-warning">
        <svg class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Z" />
        </svg>
      </span>
      <div class="min-w-0 flex-1">
        <div class="mb-[3px] flex items-center gap-2 text-[13.5px] font-semibold text-[#7C3A07]">商城付款信息</div>
        <p class="text-[12.5px] leading-5 text-[#8A4B12]">
          <template v-if="marketPayToId">
            请将款项转至
            <NuxtLink :to="`/member/${marketPayToId}`" class="font-semibold text-primary underline underline-offset-2">卖家主页</NuxtLink>
            展示的钱包地址。
          </template>
          <template v-else>请在钱包转账时填写以下金额与备注。</template>
        </p>
        <div class="mt-2.5 flex flex-wrap items-center gap-2">
          <span class="inline-flex h-8 items-center gap-[7px] rounded-lg border border-[#FDE3BE] bg-white px-2.5 text-[12.5px] text-[#7C3A07]">
            金额 <b class="font-mono font-semibold text-[#5C2C05]">{{ marketPayHint.amount }} {{ pointName }}</b>
          </span>
          <span class="inline-flex min-h-8 max-w-full items-center gap-[7px] rounded-lg border border-[#FDE3BE] bg-white px-2.5 py-1 text-[12.5px] text-[#7C3A07]">
            备注 <b class="break-all font-mono font-semibold text-[#5C2C05]">{{ marketPayHint.remark }}</b>
          </span>
        </div>
        <div class="mt-3 flex items-center gap-2">
          <button
            type="button"
            class="inline-flex h-[30px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[7px] border border-[#FDE3BE] bg-white px-2.5 text-[12.5px] font-medium text-[#8A4B12] transition-colors hover:bg-[#FFF7EB]"
            data-testid="profile-pay-copy"
            @click="copyMarketPaySummary"
          >
            <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 0 1-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 0 1 1.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 0 0-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 0 1-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 0 0-3.375-3.375h-1.5a1.125 1.125 0 0 1-1.125-1.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H9.75" />
            </svg>
            复制金额与备注
          </button>
        </div>
      </div>
    </div>

    <!-- Tabs + 状态筛选 -->
    <section
      class="mb-[18px] rounded-xl border border-border bg-card px-[18px] py-3.5 shadow-soft"
      aria-label="任务筛选"
      data-testid="profile-tabs"
    >
      <div
        class="inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-[10px] bg-muted p-1 ring-1 ring-inset ring-border"
        role="tablist"
        aria-label="内容分类"
      >
        <button
          v-for="tab in visibleTabs"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.id"
          :data-testid="`profile-tab-${tab.id.toLowerCase()}`"
          class="inline-flex h-8 items-center gap-[7px] whitespace-nowrap rounded-lg px-[13px] text-[13px] font-medium transition-colors"
          :class="activeTab === tab.id ? 'bg-card font-semibold text-primary shadow-[0_1px_2px_rgba(16,24,40,0.06),0_1px_3px_rgba(16,24,40,0.08)]' : 'text-text-body hover:text-text-title'"
          @click="selectTab(tab.id)"
        >
          {{ tab.label }}
          <span
            class="inline-flex h-[18px] min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold leading-none tabular-nums"
            :class="activeTab === tab.id
              ? 'bg-primary-soft text-primary'
              : (tab.id === 'PAYMENT' ? 'bg-warning-soft text-warning' : 'bg-[#EEF1F6] text-text-body')"
            :data-testid="`profile-tab-count-${tab.id.toLowerCase()}`"
          >
            {{ tabCount(tab.id) }}
          </span>
        </button>
      </div>

      <div
        v-if="currentFilterTabs.length > 0"
        class="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF1F6] pt-3"
      >
        <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="任务状态筛选" data-testid="profile-filters">
          <button
            v-for="filter in currentFilterTabs"
            :key="filter.id"
            type="button"
            :data-testid="`profile-filter-${filter.id}`"
            class="inline-flex h-[30px] items-center whitespace-nowrap rounded-lg border px-3 text-[12.5px] font-medium transition-colors"
            :class="activeFilter === filter.id
              ? 'border-primary bg-primary font-semibold text-white'
              : 'border-border bg-card text-text-body hover:border-border-strong hover:bg-muted hover:text-text-title'"
            @click="activeFilter = filter.id"
          >
            {{ filter.label }}
          </button>
        </div>
        <span class="whitespace-nowrap text-xs tabular-nums text-text-placeholder" data-testid="profile-result-count">
          共 {{ resultCount }} 项
        </span>
      </div>
      <div v-else class="mt-3 flex items-center justify-end border-t border-[#EEF1F6] pt-3">
        <span class="whitespace-nowrap text-xs tabular-nums text-text-placeholder" data-testid="profile-result-count">
          共 {{ resultCount }} 项
        </span>
      </div>
    </section>

    <!-- Tab 内容 -->
    <div class="min-h-[300px]">
      <!-- 加载状态 -->
      <div
        v-if="isLoadingCurrentTab"
        class="flex items-center justify-center gap-2 py-10 text-text-placeholder"
        data-testid="profile-loading"
      >
        <svg class="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
        </svg>
        <span>加载中...</span>
      </div>

      <template v-else>
        <!-- 任务列表加载失败 -->
        <div
          v-if="tasksLoadError && activeTab !== 'PAYMENT'"
          class="flex flex-col items-center rounded-xl border border-[#EEF1F6] bg-card px-5 py-10 text-center"
          data-testid="profile-feed-error"
        >
          <span class="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-destructive-soft text-destructive">
            <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
            </svg>
          </span>
          <div class="mb-4 text-sm text-text-body">{{ tasksLoadError }}</div>
          <button
            type="button"
            class="inline-flex h-[34px] items-center justify-center rounded-lg bg-primary px-3 text-[13px] font-semibold text-white transition-colors hover:bg-primary-hover"
            data-testid="profile-retry"
            @click="retryLoadTasks"
          >
            点击重试
          </button>
        </div>

        <!-- 待付款 Tab -->
        <template v-else-if="activeTab === 'PAYMENT'">
          <div v-if="pendingFeed.length > 0" class="grid grid-cols-1 gap-4 md:grid-cols-2" data-testid="profile-feed">
            <article
              v-for="item in pendingFeed"
              :key="item.id"
              class="flex min-w-0 cursor-pointer flex-col rounded-xl border border-border bg-card px-[18px] pb-3.5 pt-4 shadow-soft transition-shadow hover:border-border-strong"
              data-testid="profile-feed-card"
              :data-kind="item.type"
              @click="navigateTo(item.sourceUrl)"
            >
              <div class="mb-2.5 flex items-center justify-between gap-2.5">
                <div class="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span class="inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-md bg-[#F1F4F9] px-2 text-[11.5px] font-medium text-text-body">
                    <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
                    </svg>
                    {{ item.typeLabel }}
                  </span>
                </div>
                <span class="inline-flex h-[22px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-warning-soft px-2 text-[11.5px] font-semibold leading-none text-warning">
                  {{ getEventPaymentStatusLabel(item.status) }}
                </span>
              </div>
              <h3 class="text-[15px] font-semibold leading-[22px] text-text-title">{{ item.title }}</h3>
              <div class="mt-3 flex flex-wrap items-center justify-between gap-2.5 text-[12.5px]">
                <span class="inline-flex items-center gap-[5px] font-semibold tabular-nums text-warning">
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="8.25" />
                    <path d="M12 7.5v9M14.6 9.6c-.5-.55-1.4-.9-2.6-.9-1.35 0-2.4.6-2.4 1.65 0 1 .8 1.45 2.4 1.8 1.6.35 2.4.85 2.4 1.85 0 1.05-1.05 1.65-2.4 1.65-1.2 0-2.1-.35-2.6-.9" />
                  </svg>
                  {{ item.amount }} 积分
                </span>
              </div>
              <div class="mt-3.5 flex items-center justify-between gap-2.5 border-t border-[#EEF1F6] pt-3">
                <span class="inline-flex items-center gap-[5px] whitespace-nowrap text-xs text-text-placeholder">
                  <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.36 48.36 0 0 0 12 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75Z" />
                  </svg>
                  {{ pendingSourceLabel(item) }}
                </span>
                <div class="ml-auto flex items-center gap-1.5">
                  <button
                    type="button"
                    class="inline-flex h-[30px] items-center justify-center whitespace-nowrap rounded-[7px] border border-border bg-card px-2.5 text-[12.5px] font-medium text-text-title transition-colors hover:border-border-strong hover:bg-muted"
                    data-testid="profile-card-detail"
                    @click.stop="navigateTo(item.sourceUrl)"
                  >
                    查看详情
                  </button>
                  <button
                    v-if="item.status !== 'pending_transfer'"
                    type="button"
                    class="inline-flex h-[30px] items-center justify-center whitespace-nowrap rounded-[7px] bg-primary px-2.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-primary-hover"
                    @click.stop="navigateTo(item.sourceUrl)"
                  >
                    去付款
                  </button>
                </div>
              </div>
            </article>
          </div>
          <div
            v-else
            class="flex flex-col items-center rounded-xl border border-[#EEF1F6] bg-gradient-to-b from-[#FBFCFF] to-white px-5 pb-8 pt-[34px] text-center"
            data-testid="profile-empty"
          >
            <span class="mb-3.5 flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary ring-1 ring-inset ring-primary/10">
              <svg class="h-[26px] w-[26px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M9 12h3.75M9 15h3.75M9 18h3.75m3-6v7.5M7.5 3h9a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-9a2.25 2.25 0 0 1-2.25-2.25V5.25A2.25 2.25 0 0 1 7.5 3Z" />
              </svg>
            </span>
            <h3 class="text-[15px] font-semibold text-text-title" data-testid="profile-empty-title">{{ emptyTabMessage }}</h3>
            <p class="mt-1.5 max-w-[320px] text-[12.5px] text-text-placeholder">当前没有待付款项，新的付款提醒会显示在这里。</p>
          </div>
        </template>

        <!-- 我参与的 / 我发布的：任务 + 活动混排 -->
        <template v-else-if="currentFeed.length > 0">
          <div class="grid grid-cols-1 gap-4 md:grid-cols-2" data-testid="profile-feed">
            <article
              v-for="item in currentFeed"
              :key="item.id"
              class="flex min-w-0 cursor-pointer flex-col rounded-xl border border-border bg-card px-[18px] pb-3.5 pt-4 shadow-soft transition-shadow hover:border-border-strong"
              data-testid="profile-feed-card"
              :data-kind="item.kind"
              @click="navigateTo(item.sourceUrl)"
            >
              <div class="mb-2.5 flex items-center justify-between gap-2.5">
                <div class="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span
                    class="inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-md px-2 text-[11.5px] font-medium"
                    :class="item.kind === 'event' ? 'bg-[#F1EEFF] text-[#5B3FC4]' : 'bg-[#F1F4F9] text-text-body'"
                  >
                    <svg v-if="item.kind === 'event'" class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
                    </svg>
                    <svg v-else class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M9 12h3.75M9 15h3.75M9 18h3.75m3-6v7.5M7.5 3h9a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-9a2.25 2.25 0 0 1-2.25-2.25V5.25A2.25 2.25 0 0 1 7.5 3Z" />
                    </svg>
                    {{ item.kind === 'event' ? '活动' : '任务' }}
                  </span>
                  <span
                    v-if="item.needsPayment && activeTab === 'ACCEPTED'"
                    class="inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-full bg-warning-soft px-2 text-[11.5px] font-semibold leading-none text-warning"
                  >
                    待付款
                  </span>
                </div>

                <!-- 右上角状态徽章 -->
                <template v-if="item.kind === 'task' && item.task">
                  <span
                    v-if="item.task.status === 'completed' && activeTab === 'ACCEPTED'"
                    class="inline-flex h-[22px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-success-soft px-2 text-[11.5px] font-semibold leading-none text-success"
                  >
                    <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="m4.5 12.75 6 6 9-13.5" />
                    </svg>
                    已完成
                  </span>
                  <span
                    v-else-if="settlementText(item)"
                    class="inline-flex h-[22px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 text-[11.5px] font-semibold leading-none"
                    :class="badgeClass(settlementTone(item))"
                    data-testid="profile-settlement-badge"
                  >
                    {{ settlementText(item) }}
                  </span>
                  <span
                    v-else-if="item.statusText"
                    class="inline-flex h-[22px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 text-[11.5px] font-semibold leading-none"
                    :class="badgeClass(statusTone(item.statusText))"
                    data-testid="profile-status-badge"
                  >
                    {{ item.statusText }}
                  </span>
                </template>
              </div>

              <h3 class="text-[15px] font-semibold leading-[22px] text-text-title line-clamp-1" data-testid="profile-card-title">
                {{ item.title }}
              </h3>
              <p
                v-if="item.description"
                class="mt-1.5 text-[13px] leading-5 line-clamp-2"
                :class="isRejectedItem(item) ? 'text-[#8A3A3A]' : 'text-text-body'"
                data-testid="profile-card-desc"
              >
                {{ item.description }}
              </p>

              <div class="mt-3 flex flex-wrap items-center justify-between gap-2.5 text-[12.5px]">
                <span
                  v-if="item.kind === 'task' && item.task && item.task.status === 'completed' && activeTab === 'ACCEPTED'"
                  class="inline-flex items-center gap-[5px] font-semibold tabular-nums text-success"
                  data-testid="profile-card-reward"
                >
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="8.25" />
                    <path d="M12 7.5v9M14.6 9.6c-.5-.55-1.4-.9-2.6-.9-1.35 0-2.4.6-2.4 1.65 0 1 .8 1.45 2.4 1.8 1.6.35 2.4.85 2.4 1.85 0 1.05-1.05 1.65-2.4 1.65-1.2 0-2.1-.35-2.6-.9" />
                  </svg>
                  +{{ item.task.reward }} {{ taskRewardSymbols[item.task.id] || '积分' }}
                </span>
                <span
                  v-else-if="item.amountLabel"
                  class="inline-flex items-center gap-[5px] font-semibold tabular-nums"
                  :class="item.needsPayment ? 'text-warning' : 'text-primary'"
                >
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="8.25" />
                    <path d="M12 7.5v9M14.6 9.6c-.5-.55-1.4-.9-2.6-.9-1.35 0-2.4.6-2.4 1.65 0 1 .8 1.45 2.4 1.8 1.6.35 2.4.85 2.4 1.85 0 1.05-1.05 1.65-2.4 1.65-1.2 0-2.1-.35-2.6-.9" />
                  </svg>
                  {{ item.amountLabel }}
                </span>
                <span v-else-if="item.kind === 'task' && item.task" class="inline-flex items-center gap-[5px] font-semibold tabular-nums text-text-title">
                  <svg class="h-3.5 w-3.5 text-text-placeholder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="8.25" />
                    <path d="M12 7.5v9M14.6 9.6c-.5-.55-1.4-.9-2.6-.9-1.35 0-2.4.6-2.4 1.65 0 1 .8 1.45 2.4 1.8 1.6.35 2.4.85 2.4 1.85 0 1.05-1.05 1.65-2.4 1.65-1.2 0-2.1-.35-2.6-.9" />
                  </svg>
                  {{ item.task.reward }} {{ taskRewardSymbols[item.task.id] || '积分' }}
                </span>
                <span v-if="item.dateLabel" class="inline-flex items-center gap-[5px] whitespace-nowrap text-xs text-text-placeholder" data-testid="profile-card-time">
                  <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="8.25" />
                    <path d="M12 7.5V12l3 1.75" />
                  </svg>
                  {{ item.dateLabel }}
                </span>
              </div>

              <div class="mt-3.5 flex items-center justify-between gap-2.5 border-t border-[#EEF1F6] pt-3">
                <span class="inline-flex items-center gap-[5px] whitespace-nowrap text-xs text-text-placeholder">
                  <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.36 48.36 0 0 0 12 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75Z" />
                  </svg>
                  {{ feedSourceLabel(item) }}
                </span>
                <div class="ml-auto flex items-center gap-1.5">
                  <button
                    type="button"
                    class="inline-flex h-[30px] items-center justify-center whitespace-nowrap rounded-[7px] border border-border bg-card px-2.5 text-[12.5px] font-medium text-text-title transition-colors hover:border-border-strong hover:bg-muted"
                    data-testid="profile-card-detail"
                    @click.stop="navigateTo(item.sourceUrl)"
                  >
                    查看详情
                  </button>
                  <button
                    v-if="canSubmitTask(item)"
                    type="button"
                    class="inline-flex h-[30px] items-center justify-center whitespace-nowrap rounded-[7px] bg-primary px-2.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-primary-hover"
                    data-testid="profile-card-submit"
                    @click.stop="navigateTo(item.sourceUrl)"
                  >
                    提交凭证
                  </button>
                </div>
              </div>
            </article>
          </div>
        </template>

        <!-- 空状态 -->
        <div
          v-else
          class="flex flex-col items-center rounded-xl border border-[#EEF1F6] bg-gradient-to-b from-[#FBFCFF] to-white px-5 pb-8 pt-[34px] text-center"
          data-testid="profile-empty"
        >
          <span class="mb-3.5 flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary ring-1 ring-inset ring-primary/10">
            <svg class="h-[26px] w-[26px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M9 12h3.75M9 15h3.75M9 18h3.75m3-6v7.5M7.5 3h9a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-9a2.25 2.25 0 0 1-2.25-2.25V5.25A2.25 2.25 0 0 1 7.5 3Z" />
            </svg>
          </span>
          <h3 class="text-[15px] font-semibold text-text-title" data-testid="profile-empty-title">{{ emptyTabMessage }}</h3>
          <p class="mt-1.5 max-w-[320px] text-[12.5px] text-text-placeholder">当前筛选下还没有内容，可以切换其他状态查看，或发布一个新任务。</p>
          <div class="mt-4 flex items-center gap-2">
            <button
              v-if="activeFilter !== 'all'"
              type="button"
              class="inline-flex h-[34px] items-center justify-center whitespace-nowrap rounded-lg border border-border bg-card px-3 text-[13px] font-medium text-text-title transition-colors hover:border-border-strong hover:bg-muted"
              data-testid="profile-empty-reset"
              @click="activeFilter = 'all'"
            >
              查看全部
            </button>
            <NuxtLink
              v-if="isMyProfile && activeTab === 'PUBLISHED'"
              to="/tasks/create"
              class="inline-flex h-[34px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3 text-[13px] font-semibold text-white transition-colors hover:bg-primary-hover"
              data-testid="profile-empty-create"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              创建任务
            </NuxtLink>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onActivated } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '~/stores/user'
import { useCommunityStore } from '~/stores/community'
import PixelAvatar from '~/components/pixel/PixelAvatar.vue'
import {
  getCommunities,
  getMyTasks,
  getMyPaymentsPending,
  getMyParticipatedEvents,
  getMyPublishedEvents,
  getMyPointsSummary,
  getApiBaseUrl,
  getTasksTransactions,
  DEFAULT_COMMUNITY_UUID,
  type Task,
  type MyPaymentsPendingResponse,
  type EventParticipationItem,
  type EventPublicationItem,
  type PointsSummaryOffchain,
} from '~/utils/api'
import { getTaskRewardSymbol, weiToToken, getPointLabel } from '~/utils/display'
import {
  getTaskStatusText,
  getEventPaymentStatusLabel,
} from '~/utils/taskStatus'
import {
  buildAcceptedFeed,
  buildPublishedFeed,
  buildPendingPaymentFeed,
  filterPublishedTasks,
  filterAcceptedTasks,
  type StandardFeedItem,
  type PendingFeedItem,
} from '~/utils/participationFeed'

definePageMeta({
  layout: 'default'
})

const route = useRoute()
const router = useRouter()
const memberId = route.params.id as string

const userStore = useUserStore()
const communityStore = useCommunityStore()
const toast = useToast()
const pointName = computed(() => getPointLabel(communityStore.currentCommunity?.pointName))

// 商城付款提示（从预订跳转而来，默认在买家本人主页展示付款金额与备注）
const marketPayHint = computed(() => {
  const amount = route.query.marketAmount as string | undefined
  const remark = route.query.marketRemark as string | undefined
  if (!amount && !remark) return null
  return { amount: amount || '—', remark: remark || '—' }
})

const marketPayToId = computed(() => (route.query.marketPayTo as string) || '')

async function copyMarketPaySummary() {
  const amount = route.query.marketAmount as string | undefined
  const remark = route.query.marketRemark as string | undefined
  const text = `金额：${amount || ''}\n备注：${remark || ''}`
  try {
    await navigator.clipboard.writeText(text)
    toast.add({ title: '已复制', color: 'green' })
  } catch {
    toast.add({ title: '请手动复制：' + text, color: 'red' })
  }
}

const activeTab = ref('ACCEPTED')

// 钱包相关状态
const walletAddress = ref('')

// 资料扩展字段（handle / 加入时间 / Semi ID）
type ProfileUserDetail = {
  id?: string
  name?: string | null
  bio?: string | null
  avatar?: string | null
  handle?: string | null
  created_at?: string | null
  semi_id?: string | null
  evm_chain_address?: string | null
}
const profileDetail = ref<ProfileUserDetail | null>(null)

// 自己的积分汇总（仅 isMyProfile 加载）
const offchainPoints = ref<PointsSummaryOffchain[]>([])
const ntBalance = ref<string | null>(null)
const currentChain = ref({
  id: 10,
  name: 'OP Mainnet',
  shortName: 'OP',
  nativeCurrency: {
    symbol: 'ETH'
  }
})

// 截断的钱包地址
const truncatedAddress = computed(() => {
  if (walletAddress.value.length <= 10) return walletAddress.value
  return `${walletAddress.value.slice(0, 6)}...${walletAddress.value.slice(-4)}`
})

const explorerUrl = computed(() => {
  if (!walletAddress.value) return 'https://optimistic.etherscan.io'
  return `https://optimistic.etherscan.io/address/${walletAddress.value}`
})

// 判断是否是当前用户自己的页面
const isMyProfile = computed(() => {
  return userStore.user?.id === memberId
})

const showNt = computed(() => {
  const n = Number(ntBalance.value)
  return ntBalance.value != null && Number.isFinite(n) && n > 0
})

const ntBalanceDisplay = computed(() => {
  if (!showNt.value || ntBalance.value == null) return ''
  const n = Number(ntBalance.value)
  if (!Number.isFinite(n)) return ntBalance.value
  return n.toLocaleString('zh-CN', { maximumFractionDigits: 6 })
})

const hasAnyPoints = computed(() => showNt.value || offchainPoints.value.length > 0)

// NT 为链上 Semi 钱包余额，归属南塘社区积分（命名与社区列表保持一致）
const ntAssetLabel = computed(() => {
  const community = fetchedCommunities.value.find((c: any) => String(c.id) === DEFAULT_COMMUNITY_UUID)
  return `${community?.name || '南塘'} · NT`
})

// 移动端翻转卡：仅绑定 Semi（有钱包地址）时可翻转
const isFlipped = ref(false)
const canFlip = computed(() => !!walletAddress.value)

watch(canFlip, (bound) => {
  if (!bound) isFlipped.value = false
})

function handleFlipCardClick(event: MouseEvent) {
  if (!canFlip.value) return
  const target = event.target as HTMLElement | null
  if (target?.closest('a, button')) return
  // 桌面端为双栏静态布局，不触发翻转
  if (typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches) return
  // 点击正面空白翻到背面，点击背面空白翻回正面
  isFlipped.value = !isFlipped.value
}

const tabs = [
  { id: 'ACCEPTED', label: '我参与的' },
  { id: 'PUBLISHED', label: '我发布的' },
  { id: 'PAYMENT', label: '待付款' },
]

const visibleTabs = computed(() => {
  if (isMyProfile.value) return tabs
  return tabs.filter((t) => t.id !== 'PAYMENT')
})

const publishedFilterTabs = [
  { id: 'all', label: '全部' },
  { id: 'pending_payment', label: '待付款' },
  { id: 'pending', label: '可领取' },
  { id: 'unsubmit', label: '待审核' },
  { id: 'completed', label: '已完成' },
  { id: 'expired', label: '已失效' },
]

const claimedFilterTabs = [
  { id: 'all', label: '全部' },
  { id: 'to_submit', label: '待提交' },
  { id: 'reviewing', label: '审核中' },
  { id: 'completed', label: '已完成' },
  { id: 'rejected', label: '已驳回' },
  { id: 'expired', label: '已过期' },
]

const currentFilterTabs = computed(() => {
  if (activeTab.value === 'PAYMENT') return []
  return activeTab.value === 'PUBLISHED' ? publishedFilterTabs : claimedFilterTabs
})

const isLoadingCurrentTab = computed(() => {
  if (activeTab.value === 'PAYMENT') return loadingPending.value
  // 已有任务时不必等待非关键的活动列表，先把任务 feed 渲染出来
  return loadingTasks.value || (loadingEvents.value && allTasks.value.length === 0)
})

// Mock Data
const member = ref<any>(null)
const fetchedCommunities = ref<any[]>([])
const allTasks = ref<Task[]>([])
const tasksLoadError = ref<string | null>(null)
const loadingTasks = ref(false)
const loadingPending = ref(false)
const loadingEvents = ref(false)
const pendingPayments = ref<MyPaymentsPendingResponse | null>(null)
const participatedEvents = ref<EventParticipationItem[]>([])
const publishedEvents = ref<EventPublicationItem[]>([])
const taskRewardSymbols = ref<Record<number, string>>({})
const taskChainMap = ref<Record<string, any[]>>({})
const activeFilter = ref('all')

const navigateTo = (path: string) => {
  router.push(path)
}

// 复制地址
const copyAddress = async () => {
  const text = walletAddress.value

  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      toast.add({ title: '地址已复制到剪贴板', color: 'green' })
      return
    } catch (err) {
      console.error('Clipboard API 失败:', err)
    }
  }

  try {
    const textArea = document.createElement('textarea')
    textArea.value = text
    textArea.style.position = 'fixed'
    textArea.style.left = '-999999px'
    textArea.style.top = '-999999px'
    document.body.appendChild(textArea)
    textArea.focus()
    textArea.select()

    const successful = document.execCommand('copy')
    document.body.removeChild(textArea)

    if (successful) {
      toast.add({ title: '地址已复制到剪贴板', color: 'green' })
    } else {
      throw new Error('execCommand 失败')
    }
  } catch (err) {
    console.error('复制失败:', err)
    toast.add({ title: `请手动复制: ${text}`, color: 'red' })
  }
}

const formatPoints = (points: number): string => {
  return points.toLocaleString('zh-CN')
}

const formatCount = (count: number): string => {
  return count.toLocaleString('zh-CN')
}

// 头像二维码（本地生成确定性占位图案，避免依赖外部服务）
type QrRect = { x: number; y: number; w: number; h: number; fill: string }
const qrRects = computed<QrRect[]>(() => {
  const seedSource = walletAddress.value || 'semi'
  let seed = 2166136261
  for (let i = 0; i < seedSource.length; i++) {
    seed ^= seedSource.charCodeAt(i)
    seed = Math.imul(seed, 16777619) >>> 0
  }
  const size = 21
  const dark = '#1A1D2E'
  const light = '#FFFFFF'
  const rects: QrRect[] = []
  const push = (x: number, y: number, w: number, h: number, fill: string) => {
    rects.push({ x, y, w, h, fill })
  }
  const finder = (ox: number, oy: number) => {
    push(ox, oy, 7, 7, dark)
    push(ox + 1, oy + 1, 5, 5, light)
    push(ox + 2, oy + 2, 3, 3, dark)
  }
  finder(0, 0)
  finder(size - 7, 0)
  finder(0, size - 7)
  let r = seed || 0x9c2e7a3f
  const rnd = () => {
    r = (Math.imul(r, 1664525) + 1013904223) >>> 0
    return r / 4294967296
  }
  const inFinder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (inFinder(x, y)) continue
      if (x >= 8 && x <= 12 && y >= 8 && y <= 12) continue
      if (rnd() > 0.52) push(x, y, 1, 1, dark)
    }
  }
  return rects
})

const memberShortId = computed(() => String(memberId || '').slice(0, 8))

const profileHandle = computed(() => profileDetail.value?.handle || '')

const semiId = computed(() => profileDetail.value?.semi_id || '')

const joinedText = computed(() => {
  const raw = profileDetail.value?.created_at
  if (!raw) return ''
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}年${d.getMonth() + 1}月`
})

const currentCommunityName = computed(() => {
  if (communityStore.currentCommunity?.name) return communityStore.currentCommunity.name
  const fallback = fetchedCommunities.value.find((c) => String(c.id) === DEFAULT_COMMUNITY_UUID)
    || fetchedCommunities.value[0]
  return fallback?.name || '社区'
})

const walletFootText = computed(() => {
  if (walletAddress.value) {
    const since = joinedText.value ? `关联于 ${joinedText.value}` : '已关联'
    return `${since} · Semi`
  }
  return '尚未关联 Semi'
})

const loadMyPointsSummary = async () => {
  if (!isMyProfile.value) {
    offchainPoints.value = []
    ntBalance.value = null
    return
  }
  try {
    const summary = await getMyPointsSummary()
    offchainPoints.value = (summary.offchain || []).filter((r) => Number(r.balance) > 0)
    const n = summary.nt != null ? Number(summary.nt) : 0
    ntBalance.value = summary.nt != null && Number.isFinite(n) && n > 0 ? summary.nt : null
  } catch (error) {
    console.error('Failed to load points summary:', error)
    offchainPoints.value = []
    ntBalance.value = null
  }
}

const uid = computed(() => userStore.user?.id || '')

const acceptedTasksTotal = computed(() => {
  const id = uid.value
  if (!id) return []
  return allTasks.value.filter((t) => t.claimerId === id)
})

const publishedTasksTotal = computed(() => {
  const id = uid.value
  if (!id) return []
  return allTasks.value.filter((t) => t.creatorId === id)
})

const hasChainTxMap = computed(() => {
  const map: Record<string, boolean> = {}
  for (const [id, txs] of Object.entries(taskChainMap.value)) {
    map[id] = !!(txs as unknown[])?.length
  }
  return map
})

// 发布的任务（我是创建者）
const filteredPublishedTasks = computed(() =>
  filterPublishedTasks(publishedTasksTotal.value, activeFilter.value, hasChainTxMap.value)
)

// 领取的任务（我是领取者）
const filteredAcceptedTasks = computed(() =>
  filterAcceptedTasks(acceptedTasksTotal.value, activeFilter.value)
)

const acceptedFeed = computed(() =>
  buildAcceptedFeed(
    filteredAcceptedTasks.value,
    participatedEvents.value,
    activeFilter.value,
    getTaskStatusText,
    () => '',
    formatTaskDate
  )
)

const publishedFeed = computed(() =>
  buildPublishedFeed(
    filteredPublishedTasks.value,
    publishedEvents.value,
    activeFilter.value,
    hasChainTxMap.value,
    getTaskStatusText,
    () => '',
    formatTaskDate
  )
)

const currentFeed = computed(() => {
  if (activeTab.value === 'ACCEPTED') return acceptedFeed.value
  if (activeTab.value === 'PUBLISHED') return publishedFeed.value
  return []
})

const pendingFeed = computed(() => {
  if (!pendingPayments.value) return []
  return buildPendingPaymentFeed(
    pendingPayments.value.asPublisher,
    pendingPayments.value.asParticipant
  )
})

const pendingPaymentCount = computed(() => pendingFeed.value.length)

const acceptedCount = computed(() => acceptedTasksTotal.value.length + participatedEvents.value.length)
const publishedCount = computed(() => publishedTasksTotal.value.length + publishedEvents.value.length)

function tabCount(tabId: string): number {
  if (tabId === 'ACCEPTED') return acceptedCount.value
  if (tabId === 'PUBLISHED') return publishedCount.value
  if (tabId === 'PAYMENT') return pendingPaymentCount.value
  return 0
}

const resultCount = computed(() => {
  if (activeTab.value === 'PAYMENT') return pendingFeed.value.length
  return currentFeed.value.length
})

const profileStats = computed(() => [
  { key: 'accepted', label: '参与任务', value: formatCount(acceptedTasksTotal.value.length + participatedEvents.value.length) },
  { key: 'published', label: '发布任务', value: formatCount(publishedTasksTotal.value.length + publishedEvents.value.length) },
  { key: 'completed', label: '已完成', value: formatCount(acceptedTasksTotal.value.filter((t) => t.status === 'completed').length) },
])

const communityNameById = computed(() => {
  const map: Record<string, string> = {}
  for (const c of fetchedCommunities.value) {
    map[String(c.id)] = c.name
  }
  return map
})

function feedSourceLabel(item: StandardFeedItem): string {
  if (item.kind === 'task') {
    const cid = item.task?.communityId
    return (cid && communityNameById.value[String(cid)]) || '社区'
  }
  const cid = (item.event as any)?.communityId
  return (cid && communityNameById.value[String(cid)]) || '社区'
}

function pendingSourceLabel(item: PendingFeedItem): string {
  const cid = (item as any).communityId
  return (cid && communityNameById.value[String(cid)]) || '社区'
}

type BadgeTone = 'success' | 'primary' | 'neutral' | 'warning' | 'danger' | 'violet'

function badgeClass(tone: BadgeTone): string {
  const map: Record<BadgeTone, string> = {
    success: 'bg-success-soft text-success',
    primary: 'bg-primary-soft text-primary',
    neutral: 'bg-[#EEF1F6] text-text-body',
    warning: 'bg-warning-soft text-warning',
    danger: 'bg-destructive-soft text-destructive',
    violet: 'bg-[#F1EEFF] text-[#5B3FC4]'
  }
  return map[tone]
}

function statusTone(statusText: string): BadgeTone {
  if (statusText === '已完成' || statusText === '已转账') return 'success'
  if (statusText === '已终止' || statusText === '已驳回' || statusText === '已截止') return 'danger'
  if (statusText === '审核中' || statusText === '已提交') return 'violet'
  if (statusText === '待提交' || statusText === '已领取' || statusText === '进行中') return 'primary'
  if (statusText === '未领取' || statusText === '未领完') return 'warning'
  return 'neutral'
}

function settlementBadge(item: StandardFeedItem): { text: string; tone: BadgeTone } | null {
  if (item.kind !== 'task' || !item.task) return null
  if (item.task.status !== 'completed' || activeTab.value !== 'PUBLISHED') return null
  const txs = taskChainMap.value[item.task.id]
  if (txs && txs.length > 0) {
    const token = weiToToken(txs[0]?.actual_amount || txs[0]?.amount) || item.task.reward
    return { text: `已转账 ${token} 积分`, tone: 'success' }
  }
  if (item.task.transferredAt) {
    return { text: `已标记转账 ${item.task.reward} 积分`, tone: 'warning' }
  }
  return { text: `待转账 ${item.task.reward} 积分`, tone: 'warning' }
}

function settlementText(item: StandardFeedItem): string {
  return settlementBadge(item)?.text || ''
}

function settlementTone(item: StandardFeedItem): BadgeTone {
  return settlementBadge(item)?.tone || 'neutral'
}

function isRejectedItem(item: StandardFeedItem): boolean {
  if (item.kind !== 'task' || !item.task) return false
  return item.statusText === '已驳回' || item.statusText === '已终止' || item.task.status === 'rejected'
}

function canSubmitTask(item: StandardFeedItem): boolean {
  if (activeTab.value !== 'ACCEPTED') return false
  if (item.kind !== 'task' || !item.task) return false
  return item.statusText === '待提交' || item.statusText === '已领取'
}

const emptyTabMessage = computed(() => {
  if (activeTab.value === 'PAYMENT') return '暂无待付款项'
  if (activeTab.value === 'PUBLISHED') {
    if (activeFilter.value === 'pending_payment') return '暂无待付款的任务'
    return '还没有发布任何内容'
  }
  if (activeFilter.value !== 'all') return '暂无符合条件的任务'
  return '还没有参与任何内容'
})

function selectTab(tabId: string) {
  activeTab.value = tabId
  activeFilter.value = 'all'
}

async function loadParticipatedEvents() {
  if (!isMyProfile.value) {
    participatedEvents.value = []
    return
  }
  try {
    const res = await getMyParticipatedEvents(getApiBaseUrl())
    participatedEvents.value = res.events
  } catch (error) {
    console.error('Failed to load participated events:', error)
    participatedEvents.value = []
  }
}

async function loadPublishedEventsList() {
  if (!isMyProfile.value) {
    publishedEvents.value = []
    return
  }
  try {
    const res = await getMyPublishedEvents(getApiBaseUrl())
    publishedEvents.value = res.events
  } catch (error) {
    console.error('Failed to load published events:', error)
    publishedEvents.value = []
  }
}

async function loadEventsData() {
  loadingEvents.value = true
  try {
    await Promise.all([loadParticipatedEvents(), loadPublishedEventsList()])
  } finally {
    loadingEvents.value = false
  }
}

async function refreshProfileLists() {
  await Promise.all([loadClaimedTasks(), loadPendingPayments(), loadEventsData()])
}

async function loadPendingPayments() {
  if (!isMyProfile.value) {
    pendingPayments.value = null
    return
  }
  loadingPending.value = true
  try {
    pendingPayments.value = await getMyPaymentsPending(getApiBaseUrl())
  } catch (error) {
    console.error('Failed to load pending payments:', error)
    pendingPayments.value = { counts: { asPublisher: 0, asParticipant: 0 }, asPublisher: [], asParticipant: [] }
  } finally {
    loadingPending.value = false
  }
}

async function retryLoadTasks() {
  tasksLoadError.value = null
  await loadClaimedTasks()
}

// 加载任务列表
const loadClaimedTasks = async () => {
  loadingTasks.value = true
  tasksLoadError.value = null
  try {
    const baseUrl = getApiBaseUrl()
    // 任务列表与社区列表互不依赖，并行加载
    const [tasks, allCommunities] = await Promise.all([
      getMyTasks(baseUrl),
      getCommunities(),
    ])
    allTasks.value = tasks
    fetchedCommunities.value = allCommunities || []

    // 为每个任务获取对应的积分符号（按社区/创建者去重，避免重复请求）
    const symbolTargets = new Map<string, Task>()
    for (const task of allTasks.value) {
      const key = `${task.communityId || ''}|${task.creatorId || ''}|${(task as any).currency || ''}`
      if (!symbolTargets.has(key)) symbolTargets.set(key, task)
    }

    // 积分符号解析与已完成任务的链上交易记录（批量接口）并行加载
    const completedTasks = tasks.filter(t => t.status === 'completed')
    const memberCache = new Map<string, Promise<any>>()
    // 主页用户资料已由 loadProfileDetail 单独加载，且该接口不含 communities，预置缓存避免重复请求
    memberCache.set(memberId, Promise.resolve({ communities: [] }))
    const [resolvedSymbols, chainMap] = await Promise.all([
      Promise.all(
        [...symbolTargets.entries()].map(async ([key, task]) => {
          const symbol = await getTaskRewardSymbol(task, allCommunities, baseUrl, memberCache)
          return [key, symbol] as const
        })
      ),
      completedTasks.length > 0
        ? getTasksTransactions(completedTasks.map(t => t.id), baseUrl).catch(() => ({} as Record<string, any[]>))
        : Promise.resolve({} as Record<string, any[]>),
    ])

    const symbolByKey: Record<string, string> = {}
    for (const [key, symbol] of resolvedSymbols) symbolByKey[key] = symbol
    const nextSymbols: Record<string, string> = {}
    for (const task of allTasks.value) {
      const key = `${task.communityId || ''}|${task.creatorId || ''}|${(task as any).currency || ''}`
      nextSymbols[task.id] = symbolByKey[key] || '积分'
    }
    taskRewardSymbols.value = nextSymbols
    taskChainMap.value = chainMap || {}
  } catch (error: any) {
    console.error('Failed to load tasks:', error)
    allTasks.value = []
    tasksLoadError.value = error?.message || '加载失败，请稍后重试'
  } finally {
    loadingTasks.value = false
  }
}

// 格式化任务日期
const formatTaskDate = (task: Task): string => {
  let dateStr = ''
  let action = ''

  if (task.completedAt) {
    dateStr = task.completedAt
    action = '完成于'
  } else if (task.submittedAt) {
    dateStr = task.submittedAt
    action = '提交于'
  } else if (task.claimedAt) {
    dateStr = task.claimedAt
    action = '领取于'
  } else {
    dateStr = task.createdAt
    action = '创建于'
  }

  const date = new Date(dateStr)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  const hours = Math.floor(diff / (1000 * 60 * 60))
  const minutes = Math.floor(diff / (1000 * 60))

  let timeStr = ''
  if (days > 0) {
    timeStr = `${days}天前`
  } else if (hours > 0) {
    timeStr = `${hours}小时前`
  } else if (minutes > 0) {
    timeStr = `${minutes}分钟前`
  } else {
    timeStr = '刚刚'
  }

  return `${action} ${timeStr}`
}

async function loadProfileDetail() {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/auth/users/${memberId}`, {
      headers: { 'Content-Type': 'application/json' }
    })
    if (!res.ok) return
    const data = await res.json()
    if (data?.result === 'ok' && data.user) {
      const user = data.user as ProfileUserDetail
      profileDetail.value = user
      // 复用同一次用户接口响应构建资料卡与钱包地址，避免重复请求
      member.value = {
        id: parseInt(String(user.id || memberId).slice(0, 8), 16) || 0,
        name: user.name || '未知用户',
        bio: user.bio || undefined,
        avatar: user.avatar || undefined,
        title: undefined,
        reputation: 0,
        totalContributions: 0,
        completedTasks: 0,
        totalReward: 0,
        skills: [],
        communities: [],
        participationScore: 0,
        activityScore: 0,
        avatarSeed: user.id || memberId,
      }
      walletAddress.value = user.evm_chain_address || ''
    }
  } catch {
    // 扩展资料加载失败不影响主资料展示
  }
}

onMounted(async () => {
  // 资料卡与任务列表不依赖当前登录用户，先与用户信息并行加载
  const userPromise = userStore.getUser()
  const profilePromise = loadProfileDetail()
  const tasksPromise = loadClaimedTasks()

  await userPromise

  // 积分、待付款、活动列表依赖 isMyProfile，用户信息就绪后与前述请求并行
  await Promise.all([
    profilePromise,
    tasksPromise,
    loadMyPointsSummary(),
    loadPendingPayments(),
    loadEventsData(),
  ])
})

onActivated(() => {
  if (isMyProfile.value) {
    refreshProfileLists()
  }
})
</script>

<style scoped>
.line-clamp-1 {
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
}

.line-clamp-2 {
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

/* 移动端翻转卡：正反两面叠放在同一网格单元中，容器高度取两者最大值，两面等高 */
.flip-card-container {
  width: 100%;
  perspective: 1000px;
}

.flip-card-inner {
  position: relative;
  display: grid;
  width: 100%;
  transform-style: preserve-3d;
  transition: transform 0.6s cubic-bezier(0.4, 0, 0.2, 1);
}

.flip-card-container.is-flipped .flip-card-inner {
  transform: rotateY(180deg);
}

.flip-card-face {
  grid-area: 1 / 1;
  width: 100%;
  min-width: 0;
  align-self: stretch;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

.flip-card-front {
  position: relative;
}

.flip-card-back {
  position: relative;
  transform: rotateY(180deg);
  visibility: hidden;
}

.flip-card-container.is-flipped .flip-card-front {
  visibility: hidden;
}

.flip-card-container.is-flipped .flip-card-back {
  visibility: visible;
}

/* 桌面端（lg 及以上）：还原为左右双栏静态布局 */
@media (min-width: 1024px) {
  .flip-card-container {
    perspective: none;
    cursor: default;
  }

  .flip-card-container .flip-card-inner,
  .flip-card-container.is-flipped .flip-card-inner {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 372px;
    gap: 20px;
    align-items: stretch;
    transform: none;
    transform-style: flat;
    transition: none;
  }

  .flip-card-container .flip-card-face,
  .flip-card-container.is-flipped .flip-card-face {
    grid-area: auto;
    align-self: stretch;
    backface-visibility: visible;
    -webkit-backface-visibility: visible;
  }

  .flip-card-container .flip-card-front,
  .flip-card-container.is-flipped .flip-card-front {
    transform: none;
    visibility: visible;
  }

  .flip-card-container .flip-card-back,
  .flip-card-container.is-flipped .flip-card-back {
    transform: none;
    visibility: visible;
  }
}
</style>
