<template>
  <div class="mx-auto w-full max-w-[1120px] min-w-0" data-testid="help-page">
    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div class="flex min-w-0 items-center gap-3">
        <NuxtLink
          to="/settings#help"
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-text-body transition-colors hover:border-border-strong hover:bg-muted hover:text-text-title"
          aria-label="返回设置"
          data-testid="help-back-link"
        >
          <svg class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M15.75 19.5 8.25 12l7.5-7.5" />
          </svg>
        </NuxtLink>
        <div class="min-w-0">
          <h1 class="text-2xl font-semibold leading-8 tracking-[0.005em] text-text-title">帮助与反馈</h1>
          <p class="mt-0.5 text-[13px] leading-5 text-text-body">常见问题与使用说明</p>
        </div>
      </div>
    </div>

    <section class="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-soft" aria-label="帮助与反馈">
      <NuxtLink
        to="/settings/help/faq"
        class="flex min-w-0 items-center gap-3 border-b border-[#EEF1F6] px-4 py-3.5 transition-colors hover:bg-[#FBFCFF]"
        data-testid="help-faq-link"
      >
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#F1F4F9] text-text-body">
          <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" />
          </svg>
        </span>
        <div class="min-w-0 flex-1">
          <div class="text-[13.5px] font-semibold leading-[19px] text-text-title">常见问题</div>
          <div class="mt-0.5 truncate text-[12.5px] leading-[18px] text-text-placeholder">常见问题、流程说明、功能介绍</div>
        </div>
        <svg class="h-4 w-4 shrink-0 text-[#B6BDCD]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m8.25 4.5 7.5 7.5-7.5 7.5" />
        </svg>
      </NuxtLink>
    </section>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'default',
  middleware: 'auth'
})
</script>
