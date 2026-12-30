<template>
  <div class="mx-auto w-full max-w-[1120px] pb-8" data-testid="messages-page">
    <!-- Page header -->
    <div
      class="mb-[18px] flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      data-testid="messages-header"
    >
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2.5">
          <h1
            class="m-0 text-2xl font-semibold leading-8 tracking-[0.005em] text-text-title"
            data-testid="messages-title"
          >
            消息
          </h1>
          <span
            class="inline-flex h-[22px] items-center whitespace-nowrap rounded-full bg-primary-soft px-2 text-[11.5px] font-semibold leading-none text-primary"
            data-testid="messages-unread-badge"
          >
            {{ unreadTotal }} 条未读
          </span>
        </div>
        <p class="mb-0 mt-[3px] text-[13px] leading-5 text-text-body">
          查看社区互动、任务进度与到期提醒
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2 sm:shrink-0">
        <button
          type="button"
          class="inline-flex h-[34px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-card px-[13px] text-[13px] font-medium text-text-title transition-colors hover:border-border-strong hover:bg-muted"
          aria-haspopup="dialog"
          :aria-expanded="settingsOpen"
          data-testid="messages-settings-button"
          @click="openSettingsModal"
        >
          <svg class="h-[15px] w-[15px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 0 1 0 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 0 1 0-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281Z" />
            <path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
          </svg>
          消息设置
        </button>
      </div>
    </div>

    <p
      v-if="actionError"
      class="mb-3 text-xs leading-5 text-destructive"
      data-testid="messages-action-error"
    >
      {{ actionError }}
    </p>

    <!-- Inbox layout -->
    <div class="grid grid-cols-1 items-start gap-4 lg:grid-cols-[268px_minmax(0,1fr)] lg:gap-5">
      <!-- Left rail -->
      <aside class="flex min-w-0 flex-col gap-4" aria-label="消息分类" data-testid="messages-rail">
        <section class="rounded-xl border border-border bg-card px-3 pb-3 pt-3 shadow-soft">
          <div
            class="flex w-full max-w-full flex-row gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:pb-0"
            role="tablist"
            aria-label="消息分类"
            data-testid="messages-category-list"
          >
            <button
              v-for="c in categoryCards"
              :key="c.key"
              type="button"
              role="tab"
              :aria-selected="activeCategory === c.key"
              class="flex shrink-0 items-center gap-2.5 rounded-[9px] px-2.5 py-[9px] text-left transition-colors lg:w-full"
              :class="activeCategory === c.key ? 'bg-primary-soft' : 'hover:bg-muted'"
              :data-testid="`messages-category-${c.key}`"
              @click="selectCategory(c.key)"
            >
              <span
                class="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg"
                :class="activeCategory === c.key
                  ? 'bg-white text-primary ring-1 ring-inset ring-[#BFDBFE]'
                  : 'bg-[#F1F4F9] text-text-body'"
              >
                <svg v-if="c.key === 'all'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M2.25 13.5h3.86a2.25 2.25 0 0 1 2.012 1.244l.256.512a2.25 2.25 0 0 0 2.013 1.244h3.218a2.25 2.25 0 0 0 2.013-1.244l.256-.512a2.25 2.25 0 0 1 2.013-1.244h3.859m-19.5.338V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18v-4.162c0-.224-.034-.447-.1-.661L19.24 5.338a2.25 2.25 0 0 0-2.15-1.588H6.911a2.25 2.25 0 0 0-2.15 1.588L2.35 13.177a2.25 2.25 0 0 0-.1.661Z" />
                </svg>
                <svg v-else-if="c.key === 'community'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 0 1-.825-.242m9.345-8.334a2.126 2.126 0 0 0-.476-.095 48.64 48.64 0 0 0-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0 0 11.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155" />
                </svg>
                <svg v-else-if="c.key === 'task'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9 12h3.75M9 15h3.75M9 18h3.75m3-6v7.5M7.5 3h9a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-9a2.25 2.25 0 0 1-2.25-2.25V5.25A2.25 2.25 0 0 1 7.5 3Z" />
                </svg>
                <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                </svg>
              </span>
              <span class="flex min-w-0 flex-1 flex-col">
                <span
                  class="whitespace-nowrap text-[13px] font-semibold leading-[18px]"
                  :class="activeCategory === c.key ? 'text-primary' : 'text-text-title'"
                >
                  {{ c.name }}
                </span>
                <span
                  class="mt-px whitespace-nowrap text-[11px] leading-[15px]"
                  :class="activeCategory === c.key ? 'text-[#5B82D8]' : 'text-text-placeholder'"
                >
                  {{ c.sub }}
                </span>
              </span>
              <span
                class="inline-flex h-[18px] min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold leading-none tabular-nums"
                :class="activeCategory === c.key ? 'bg-[#DBEAFE] text-primary' : 'bg-[#EEF1F6] text-text-body'"
                :data-testid="`messages-category-count-${c.key}`"
              >
                {{ c.count }}
              </span>
            </button>
          </div>
        </section>
      </aside>

      <!-- Inbox list -->
      <section
        class="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-soft"
        aria-label="消息列表"
        data-testid="messages-list-card"
      >
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF1F6] px-4 py-3.5 sm:px-5">
          <div class="flex min-w-0 items-center gap-2.5">
            <h2 class="m-0 text-[14.5px] font-semibold leading-5 text-text-title">
              {{ categoryTitle }}
            </h2>
            <span class="text-xs text-text-placeholder tabular-nums" data-testid="messages-list-count">
              共 {{ totalCount }} 条 · {{ unreadCount }} 条未读
            </span>
          </div>
        </div>

        <div
          v-if="loading"
          class="px-5 py-10 text-center text-sm text-text-placeholder"
          data-testid="messages-loading"
        >
          加载中...
        </div>

        <div
          v-else-if="error"
          class="flex flex-col items-center gap-3 px-5 py-10 text-center text-sm text-destructive"
          data-testid="messages-error"
        >
          <span>{{ error }}</span>
          <button
            type="button"
            class="inline-flex h-[30px] items-center rounded-lg border border-border bg-card px-3 text-xs font-medium text-text-body transition-colors hover:bg-muted"
            data-testid="messages-retry"
            @click="reload"
          >
            重试
          </button>
        </div>

        <div v-else-if="allDisabled" class="p-4 sm:p-5">
          <div
            class="flex flex-col items-center rounded-xl border border-[#EEF1F6] bg-gradient-to-b from-[#FBFCFF] to-white px-5 pb-7 pt-[30px] text-center"
            data-testid="messages-all-disabled"
          >
            <span class="mb-3.5 flex h-14 w-14 items-center justify-center rounded-full bg-[#F1F4F9] text-text-placeholder ring-1 ring-inset ring-border">
              <svg class="h-[26px] w-[26px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9a6 6 0 0 0-8.9-5.3M6.26 6.26A5.98 5.98 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0" />
                <path d="m3 3 18 18" />
              </svg>
            </span>
            <h3 class="m-0 text-[15px] font-semibold text-text-title">所有消息分类已关闭</h3>
            <p class="mb-0 mt-1.5 max-w-[340px] text-[12.5px] leading-[19px] text-text-placeholder">
              可在消息设置中开启任意消息类别，开启后将恢复接收对应通知。
            </p>
            <div class="mt-4 flex items-center gap-2">
              <button
                type="button"
                class="inline-flex h-[34px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-[13px] text-[13px] font-semibold text-white transition-colors hover:bg-primary-hover"
                aria-haspopup="dialog"
                data-testid="messages-all-disabled-settings-button"
                @click="openSettingsModal"
              >
                <svg class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 0 1 0 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355.133-.75-.072-1.076.124a6.57 6.57 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 0 1 0-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281Z" />
                  <path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                </svg>
                打开消息设置
              </button>
            </div>
          </div>
        </div>

        <template v-else-if="items.length === 0">
          <div class="p-4 sm:p-5" data-testid="messages-empty">
            <div class="flex flex-col items-center rounded-xl border border-[#EEF1F6] bg-gradient-to-b from-[#FBFCFF] to-white px-5 pb-7 pt-[30px] text-center">
              <span class="mb-3.5 flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary ring-1 ring-inset ring-primary/10">
                <svg class="h-[26px] w-[26px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M2.25 13.5h3.86a2.25 2.25 0 0 1 2.012 1.244l.256.512a2.25 2.25 0 0 0 2.013 1.244h3.218a2.25 2.25 0 0 0 2.013-1.244l.256-.512a2.25 2.25 0 0 1 2.013-1.244h3.859m-19.5.338V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18v-4.162c0-.224-.034-.447-.1-.661L19.24 5.338a2.25 2.25 0 0 0-2.15-1.588H6.911a2.25 2.25 0 0 0-2.15 1.588L2.35 13.177a2.25 2.25 0 0 0-.1.661Z" />
                </svg>
              </span>
              <h3 class="m-0 text-[15px] font-semibold text-text-title">暂无消息</h3>
              <p class="mb-0 mt-1.5 max-w-[340px] text-[12.5px] leading-[19px] text-text-placeholder">
                新的社区互动、任务进度与到期提醒会显示在这里。
              </p>
            </div>
          </div>
        </template>

        <template v-else>
          <template v-for="group in groupedItems" :key="group.key">
            <div
              class="flex items-center gap-2 border-y border-[#EEF1F6] bg-[#FBFCFE] px-4 pb-2 pt-2.5 text-[11.5px] font-semibold tracking-[0.02em] text-text-placeholder sm:px-5"
              :data-testid="`messages-group-${group.key}`"
            >
              <span>{{ group.label }}</span>
              <span class="h-px flex-1 bg-[#EEF1F6]" />
              <span class="font-medium tabular-nums">{{ group.items.length }} 条</span>
            </div>

            <article
              v-for="n in group.items"
              :key="n.id"
              class="relative grid grid-cols-[38px_minmax(0,1fr)_auto] gap-[13px] border-b border-[#EEF1F6] px-4 py-3.5 transition-colors last:border-b-0 sm:px-5"
              :class="!n.read_at ? 'bg-[#F8FAFF] hover:bg-[#F3F7FF]' : 'hover:bg-[#FBFCFE]'"
              data-testid="message-row"
              :data-message-id="n.id"
              :data-category="n.category"
              :data-unread="!n.read_at ? 'true' : 'false'"
            >
              <span
                v-if="!n.read_at"
                class="absolute bottom-4 left-0 top-4 w-[3px] rounded-r-[3px] bg-primary"
                aria-hidden="true"
              />

              <span
                class="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full"
                :class="iconMeta(n).bg"
              >
                <!-- approved -->
                <svg v-if="iconMeta(n).icon === 'check-circle'" class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                </svg>
                <!-- rejected -->
                <svg v-else-if="iconMeta(n).icon === 'warning'" class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
                </svg>
                <!-- clock (task due) -->
                <svg v-else-if="iconMeta(n).icon === 'clock'" class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                </svg>
                <!-- calendar (event due) -->
                <svg v-else-if="iconMeta(n).icon === 'calendar'" class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
                </svg>
                <!-- heart (post like) -->
                <svg v-else-if="iconMeta(n).icon === 'heart'" class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z" />
                </svg>
                <!-- chat (post comment / community) -->
                <svg v-else-if="iconMeta(n).icon === 'chat'" class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z" />
                </svg>
                <!-- user-plus (task claim) -->
                <svg v-else-if="iconMeta(n).icon === 'user-plus'" class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M18 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0ZM3 19.235v-.11a6.375 6.375 0 0 1 12.75 0v.109A12.318 12.318 0 0 1 9.374 21c-2.331 0-4.512-.645-6.374-1.766Z" />
                </svg>
                <!-- banknote (billing) -->
                <svg v-else-if="iconMeta(n).icon === 'banknote'" class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M2.25 18.75a60.07 60.07 0 0 1 15.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 0 1 3 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 0 0-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 0 1-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 0 0 3 15h-.75M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm3 0h.008v.008H18V10.5Zm-12 0h.008v.008H6V10.5Z" />
                </svg>
                <!-- document (task submit / default task) -->
                <svg v-else class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9 12h3.75M9 15h3.75M9 18h3.75m3-6v7.5M7.5 3h9a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-9a2.25 2.25 0 0 1-2.25-2.25V5.25A2.25 2.25 0 0 1 7.5 3Z" />
                </svg>
              </span>

              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-[7px]">
                  <h3
                    class="m-0 text-sm leading-5"
                    :class="!n.read_at ? 'font-semibold text-text-title' : 'font-medium text-[#3A4258]'"
                  >
                    {{ n.title }}
                  </h3>
                  <span
                    class="inline-flex h-[22px] items-center whitespace-nowrap rounded-full px-2 text-[11.5px] font-semibold leading-none"
                    :class="categoryBadgeClass(n.category)"
                    data-testid="message-category-badge"
                  >
                    {{ categoryLabel(n.category) }}
                  </span>
                  <span
                    v-if="!n.read_at"
                    class="inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-full bg-primary px-[7px] text-[10.5px] font-semibold leading-none text-white"
                    data-testid="message-unread-pill"
                  >
                    <i class="block h-1 w-1 rounded-full bg-white" />未读
                  </span>
                </div>

                <p
                  v-if="n.body"
                  class="mb-0 mt-1 text-[13px] leading-5 [overflow-wrap:anywhere]"
                  :class="!n.read_at ? 'text-text-body' : 'text-[#6B7388]'"
                >
                  {{ n.body }}
                </p>

                <div
                  v-if="n.data?.taskId || n.data?.eventId"
                  class="mt-[7px] flex flex-wrap items-center gap-2"
                >
                  <NuxtLink
                    v-if="n.data?.taskId"
                    :to="`/tasks/${n.data.taskId}`"
                    class="inline-flex h-[26px] items-center gap-1 whitespace-nowrap rounded-md px-2 text-[12.5px] font-semibold text-primary no-underline transition-colors hover:bg-primary-soft"
                    data-testid="message-link-task"
                    @click="markAllReadSilently()"
                  >
                    查看任务
                    <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                    </svg>
                  </NuxtLink>
                  <NuxtLink
                    v-if="n.data?.eventId"
                    :to="eventLink(n)"
                    class="inline-flex h-[26px] items-center gap-1 whitespace-nowrap rounded-md px-2 text-[12.5px] font-semibold text-primary no-underline transition-colors hover:bg-primary-soft"
                    data-testid="message-link-event"
                    @click="markAllReadSilently()"
                  >
                    查看活动
                    <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                    </svg>
                  </NuxtLink>
                </div>
              </div>

              <div class="flex shrink-0 flex-col items-end gap-2 pt-px">
                <span class="whitespace-nowrap text-[11.5px] leading-[18px] text-text-placeholder tabular-nums">
                  {{ formatRelativeTime(n.created_at) }}
                </span>
                <span
                  v-if="n.read_at"
                  class="inline-flex items-center gap-[3px] whitespace-nowrap text-[11.5px] text-text-placeholder"
                  data-testid="message-read-flag"
                >
                  <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="m4.5 12.75 6 6 9-13.5" />
                  </svg>
                  已读
                </span>
              </div>
            </article>
          </template>

          <div
            class="flex flex-col gap-1 border-t border-[#EEF1F6] bg-[#FBFCFE] px-4 py-3 text-xs text-text-placeholder sm:flex-row sm:items-center sm:justify-between sm:px-5"
            data-testid="messages-list-footer"
          >
            <span>
              已显示全部
              <b class="font-semibold text-text-body">{{ items.length }}</b>
              条消息<template v-if="communityName"> · 当前社区：<b class="font-semibold text-text-body">{{ communityName }}</b></template>
            </span>
            <span>仅展示当前社区的通知，切换社区后自动刷新</span>
          </div>
        </template>
      </section>
    </div>

    <Teleport to="body">
      <div
        v-if="settingsOpen"
        class="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4"
        data-testid="messages-settings-overlay"
        @click.self="closeSettingsModal"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="messages-settings-modal-title"
          tabindex="-1"
          class="relative w-full max-w-[440px] overflow-hidden rounded-2xl border border-border bg-card shadow-soft-lg outline-none"
          data-testid="messages-settings-modal"
        >
          <div class="flex items-start justify-between gap-3 px-5 pb-4 pt-5">
            <div class="min-w-0">
              <h2 id="messages-settings-modal-title" class="m-0 text-[16px] font-semibold leading-6 text-text-title">
                消息设置
              </h2>
              <p class="mb-0 mt-1 text-[12.5px] leading-[19px] text-text-placeholder">
                选择要接收的消息类别，关闭后将不再收到对应类别的新消息。
              </p>
            </div>
            <button
              ref="settingsCloseBtn"
              type="button"
              class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-body transition-colors hover:bg-muted hover:text-text-title"
              aria-label="关闭消息设置"
              data-testid="messages-settings-modal-close"
              @click="closeSettingsModal"
            >
              <svg class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div class="border-t border-[#EEF1F6] px-5 py-4">
            <div class="mb-1 flex items-center justify-between gap-2">
              <span class="text-[12.5px] font-semibold text-text-title">接收类别</span>
              <span class="flex items-center gap-2 text-[11.5px] text-text-placeholder">
                <span v-if="savingKey" class="font-medium text-primary" data-testid="messages-settings-saving">保存中...</span>
                <span data-testid="messages-settings-enabled-count">已开启 {{ enabledCount }} / 3 类</span>
              </span>
            </div>

            <div
              v-for="(s, idx) in settingRows"
              :key="s.key"
              class="flex items-center justify-between gap-3 py-[11px]"
              :class="idx > 0 ? 'border-t border-[#EEF1F6]' : ''"
            >
              <div class="flex min-w-0 flex-col">
                <span class="text-[13px] font-medium leading-[18px] text-text-title">{{ s.name }}</span>
                <span class="mt-px text-[11.5px] leading-4 text-text-placeholder">{{ s.desc }}</span>
              </div>
              <button
                type="button"
                role="switch"
                :aria-checked="isEnabled(s.key)"
                :aria-label="s.name"
                :disabled="!settingsLoaded || !!savingKey"
                class="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-60"
                :class="isEnabled(s.key) ? 'bg-primary' : 'bg-[#D5DAE8]'"
                :data-testid="`messages-settings-switch-${s.key}`"
                @click="toggleSetting(s.key)"
              >
                <span
                  class="inline-block h-4 w-4 rounded-full bg-white transition-transform"
                  :class="isEnabled(s.key) ? 'translate-x-[18px]' : 'translate-x-[2px]'"
                />
              </button>
            </div>

            <p
              v-if="settingsError"
              class="mb-0 mt-2 rounded-lg bg-destructive-soft px-3 py-2 text-xs leading-5 text-destructive"
              role="alert"
              data-testid="messages-settings-error"
            >
              {{ settingsError }}
            </p>
          </div>

          <div class="flex justify-end border-t border-[#EEF1F6] bg-[#FBFCFE] px-5 py-3.5">
            <button
              type="button"
              class="inline-flex h-[34px] items-center justify-center rounded-lg bg-primary px-[15px] text-[13px] font-semibold text-white transition-colors hover:bg-primary-hover"
              data-testid="messages-settings-done"
              @click="closeSettingsModal"
            >
              完成
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { onBeforeRouteLeave } from 'vue-router'
import type {
  NotificationCategory,
  NotificationItem,
  NotificationSettings,
  NotificationSummary
} from '~/utils/api'
import { useCommunityStore } from '~/stores/community'

type InboxCategory = NotificationCategory | 'all'
type ToggleKey = 'community_enabled' | 'task_enabled' | 'due_enabled'

const props = withDefaults(defineProps<{
  category?: InboxCategory
}>(), {
  category: 'all'
})

const emit = defineEmits<{
  (e: 'update:category', value: InboxCategory): void
}>()

const api = useApi()
const communityStore = useCommunityStore()
const route = useRoute()
const router = useRouter()

const items = ref<NotificationItem[]>([])
const summary = ref<NotificationSummary | null>(null)
const settings = ref<NotificationSettings | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const actionError = ref<string | null>(null)
const settingsError = ref<string | null>(null)
const settingsOpen = ref(false)
const savingKey = ref('')
const now = ref(Date.now())
const settingsCloseBtn = ref<HTMLButtonElement | null>(null)
let clockTimer: ReturnType<typeof setInterval> | null = null
let markAllPromise: Promise<void> | null = null
let allReadMarked = false
let scrollListenerAttached = false

const validCategories: InboxCategory[] = ['all', 'community', 'task', 'due']
const activeCategory = computed<InboxCategory>(() =>
  validCategories.includes(props.category) ? props.category : 'all'
)

const unreadTotal = computed(() => summary.value?.unreadTotal ?? 0)
const totalCount = computed(() => items.value.length)
const unreadCount = computed(() => items.value.filter(n => !n.read_at).length)
const settingsLoaded = computed(() => settings.value !== null)
const communityName = computed(() => communityStore.currentCommunity?.name || '')

function isEnabled(key: ToggleKey): boolean {
  if (!settings.value) return true
  return (settings.value as any)[key] !== false
}

const enabledCount = computed(() => {
  return settingRows.reduce((sum, row) => sum + (isEnabled(row.key) ? 1 : 0), 0)
})

const allDisabled = computed(() => {
  if (!settings.value) return false
  return !isEnabled('community_enabled') && !isEnabled('task_enabled') && !isEnabled('due_enabled')
})

const settingRows: Array<{ key: ToggleKey; name: string; desc: string }> = [
  { key: 'community_enabled', name: '社区圈消息', desc: '点赞 / 评论' },
  { key: 'task_enabled', name: '任务交互', desc: '领取 / 提交 / 审核' },
  { key: 'due_enabled', name: '任务时效提醒', desc: '到期前 1 小时' }
]

const categoryCards = computed<Array<{ key: InboxCategory; name: string; sub: string; count: number }>>(() => [
  { key: 'all', name: '全部消息', sub: '所有来源', count: unreadTotal.value },
  { key: 'community', name: '社区圈消息', sub: '谁点赞了、谁评论了', count: summary.value?.unreadByCategory?.community ?? 0 },
  { key: 'task', name: '任务交互', sub: '领取、提交凭证、审核结果', count: summary.value?.unreadByCategory?.task ?? 0 },
  { key: 'due', name: '到期提醒', sub: '任务与活动到期前 1 小时', count: summary.value?.unreadByCategory?.due ?? 0 }
])

const categoryTitle = computed(() => {
  if (activeCategory.value === 'community') return '社区圈消息'
  if (activeCategory.value === 'task') return '任务交互'
  if (activeCategory.value === 'due') return '到期提醒'
  return '全部消息'
})

function categoryLabel(category: NotificationCategory): string {
  if (category === 'community') return '社区圈消息'
  if (category === 'task') return '任务交互'
  if (category === 'due') return '到期提醒'
  return '消息'
}

function categoryBadgeClass(category: NotificationCategory): string {
  if (category === 'task') return 'bg-primary-soft text-primary'
  if (category === 'due') return 'bg-warning-soft text-warning'
  return 'bg-[#EEF1F6] text-text-body'
}

function iconMeta(n: NotificationItem): { icon: string; bg: string } {
  const type = n.type || ''
  if (n.category === 'community') {
    if (type === 'post_like') return { icon: 'heart', bg: 'bg-primary-soft text-primary' }
    if (type === 'post_comment') return { icon: 'chat', bg: 'bg-primary-soft text-primary' }
    if (type.includes('payment') || type.includes('billing')) return { icon: 'banknote', bg: 'bg-success-soft text-success' }
    return { icon: 'chat', bg: 'bg-primary-soft text-primary' }
  }
  if (n.category === 'task') {
    if (type === 'task_approved') return { icon: 'check-circle', bg: 'bg-success-soft text-success' }
    if (type === 'task_rejected') return { icon: 'warning', bg: 'bg-destructive-soft text-destructive' }
    if (type === 'task_submit' || type === 'task_withdraw_submission') return { icon: 'document', bg: 'bg-[#F1EEFF] text-[#5B3FC4]' }
    if (type === 'task_claim') return { icon: 'user-plus', bg: 'bg-primary-soft text-primary' }
    return { icon: 'document', bg: 'bg-primary-soft text-primary' }
  }
  if (type === 'event_due_1h') return { icon: 'calendar', bg: 'bg-warning-soft text-warning' }
  return { icon: 'clock', bg: 'bg-warning-soft text-warning' }
}

function eventLink(n: NotificationItem): string {
  const cid = communityStore.currentCommunityId || n.community_id || ''
  return `/community/${cid}/events/${n.data?.eventId}`
}

function startOfDay(ts: number): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function dayDiff(ts: number): number {
  return Math.round((startOfDay(now.value) - startOfDay(ts)) / 86400000)
}

function formatRelativeTime(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  const ts = d.getTime()
  if (!Number.isFinite(ts)) return iso
  const diff = now.value - ts
  if (diff >= 0 && diff < 60000) return '刚刚'
  if (diff >= 0 && diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const dd = dayDiff(ts)
  if (dd <= 0) {
    if (diff >= 0 && diff < 86400000) return `${Math.max(1, Math.floor(diff / 3600000))} 小时前`
    return `${hh}:${mm}`
  }
  if (dd === 1) return `昨天 ${hh}:${mm}`
  if (dd > 1 && dd < 7) return `${dd} 天前`
  const currentYear = new Date(now.value).getFullYear()
  if (d.getFullYear() === currentYear) return `${d.getMonth() + 1}月${d.getDate()}日`
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
}

const groupedItems = computed(() => {
  const buckets: Record<'today' | 'yesterday' | 'earlier', NotificationItem[]> = {
    today: [],
    yesterday: [],
    earlier: []
  }
  for (const n of items.value) {
    const ts = new Date(n.created_at).getTime()
    if (!Number.isFinite(ts)) {
      buckets.earlier.push(n)
      continue
    }
    const dd = dayDiff(ts)
    if (dd <= 0) buckets.today.push(n)
    else if (dd === 1) buckets.yesterday.push(n)
    else buckets.earlier.push(n)
  }
  const defs: Array<{ key: 'today' | 'yesterday' | 'earlier'; label: string }> = [
    { key: 'today', label: '今天' },
    { key: 'yesterday', label: '昨天' },
    { key: 'earlier', label: '更早' }
  ]
  return defs
    .filter(def => buckets[def.key].length > 0)
    .map(def => ({ ...def, items: buckets[def.key] }))
})

async function loadSettings() {
  try {
    const res = await api.getNotificationSettings()
    if (res?.settings) settings.value = res.settings
    settingsError.value = null
  } catch (e: any) {
    settingsError.value = e?.message || '加载通知设置失败'
  }
}

async function loadSummary() {
  try {
    summary.value = await api.getNotificationSummary({
      communityId: communityStore.currentCommunityId
    })
  } catch {
    // 保留已有摘要，避免列表可用时整页报错
  }
}

async function loadList() {
  loading.value = true
  error.value = null
  try {
    const params: { communityId?: string | null; category?: NotificationCategory; limit?: number } = {
      communityId: communityStore.currentCommunityId,
      limit: 100
    }
    if (activeCategory.value !== 'all') params.category = activeCategory.value
    const res = await api.listNotifications(params)
    items.value = res.notifications || []
  } catch (e: any) {
    error.value = e?.message || '加载失败'
    items.value = []
  } finally {
    loading.value = false
  }
}

async function reload() {
  actionError.value = null
  await Promise.all([loadSettings(), loadSummary(), loadList()])
}

function markAllReadSilently(): Promise<void> {
  if (markAllPromise) return markAllPromise
  const hasLocalUnread = unreadTotal.value > 0 || items.value.some(n => !n.read_at)
  if (allReadMarked && !hasLocalUnread) return Promise.resolve()

  const nowIso = new Date().toISOString()
  allReadMarked = true
  actionError.value = null
  items.value = items.value.map(x => (x.read_at ? x : { ...x, read_at: nowIso }))
  summary.value = {
    hasUnread: false,
    unreadTotal: 0,
    unreadByCategory: { community: 0, task: 0, due: 0 }
  }

  const task = (async () => {
    try {
      await api.markNotificationsRead({})
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('notifications:refresh'))
      }
    } catch (e: any) {
      allReadMarked = false
      actionError.value = e?.message || '标记已读失败'
      await Promise.all([loadSummary(), loadList()])
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('notifications:refresh'))
      }
    }
  })()
  markAllPromise = task
  task.finally(() => {
    if (markAllPromise === task) markAllPromise = null
  })
  return task
}

async function selectCategory(key: InboxCategory) {
  await markAllReadSilently()
  if (key === activeCategory.value) return
  emit('update:category', key)
}

function openSettingsModal() {
  settingsError.value = null
  settingsOpen.value = true
  void markAllReadSilently()
  nextTick(() => {
    settingsCloseBtn.value?.focus()
  })
}

function closeSettingsModal() {
  settingsOpen.value = false
  if (route.query.settings !== undefined) {
    const query = { ...route.query }
    delete query.settings
    router.replace({ path: route.path, query })
  }
}

function onWindowKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && settingsOpen.value) {
    e.preventDefault()
    closeSettingsModal()
  }
}

function onWindowScroll() {
  if (scrollListenerAttached) {
    window.removeEventListener('scroll', onWindowScroll)
    scrollListenerAttached = false
  }
  void markAllReadSilently()
}

function attachScrollListener() {
  if (scrollListenerAttached || typeof window === 'undefined') return
  window.addEventListener('scroll', onWindowScroll, { passive: true })
  scrollListenerAttached = true
}

async function toggleSetting(key: ToggleKey) {
  if (!settings.value || savingKey.value) return
  const previous = isEnabled(key)
  const next = !previous
  const wasAllDisabled = allDisabled.value
  settings.value = { ...settings.value, [key]: next }
  savingKey.value = key
  settingsError.value = null
  try {
    const res = await api.updateNotificationSettings({ [key]: next } as any)
    if (res?.settings) settings.value = res.settings
    if (wasAllDisabled && !allDisabled.value) {
      await Promise.all([loadSummary(), loadList()])
    }
  } catch (e: any) {
    settings.value = { ...settings.value, [key]: previous }
    settingsError.value = e?.message || '更新设置失败'
  } finally {
    savingKey.value = ''
  }
}

onBeforeRouteLeave(async () => {
  await markAllReadSilently()
})

watch(activeCategory, () => {
  loadList()
})

watch(() => communityStore.currentCommunityId, () => {
  loadSummary()
  loadList()
})

watch(() => route.query.settings, (value) => {
  if (value === '1' && !settingsOpen.value) {
    openSettingsModal()
  }
})

onMounted(async () => {
  if (typeof window !== 'undefined') {
    if (!communityStore.currentCommunityId) communityStore.loadFromStorage()
    now.value = Date.now()
    clockTimer = setInterval(() => { now.value = Date.now() }, 60000)
    document.addEventListener('keydown', onWindowKeydown)
  }
  await Promise.all([loadSettings(), loadSummary(), loadList()])
  attachScrollListener()
  if (route.query.settings === '1') {
    openSettingsModal()
  }
})

onBeforeUnmount(() => {
  if (clockTimer) {
    clearInterval(clockTimer)
    clockTimer = null
  }
  if (typeof window !== 'undefined') {
    document.removeEventListener('keydown', onWindowKeydown)
    window.removeEventListener('scroll', onWindowScroll)
    scrollListenerAttached = false
  }
  // 路由离开未触发时的兜底
  void markAllReadSilently()
})
</script>
