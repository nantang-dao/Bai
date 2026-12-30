<template>
  <div class="mx-auto w-full max-w-[1120px] pb-8" data-testid="task-detail-page">
    <!-- Loading State -->
    <div v-if="loading" class="flex flex-col items-center justify-center py-20 text-sm text-text-body">
      <svg class="h-6 w-6 animate-spin text-primary" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.5" opacity="0.2" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
      </svg>
      <span class="mt-3 animate-pulse">加载中...</span>
    </div>

    <!-- 任务详情 -->
    <template v-else>
      <!-- 页面头部 -->
      <div class="mb-5 flex flex-wrap items-start justify-between gap-4" data-testid="task-detail-hero">
        <div class="min-w-0">
          <button
            type="button"
            data-testid="task-detail-back"
            class="-ml-1.5 mb-2 inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2 text-[12.5px] font-medium text-text-body transition-colors hover:bg-primary-soft hover:text-primary"
            @click="navigateTo('/tasks')"
          >
            <svg class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
            </svg>
            返回任务广场
          </button>

          <div class="flex flex-wrap items-center gap-2.5">
            <h1 class="text-[23px] font-semibold leading-8 tracking-[0.005em] text-text-title">
              {{ task.title || '加载中...' }}
            </h1>
            <span
              class="inline-flex h-[26px] items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold"
              :class="getStatusPillClass(task.status)"
              data-testid="task-status-badge"
            >
              <span class="h-[5px] w-[5px] rounded-full bg-current"></span>
              {{ getStatusText(task.status) }}
            </span>
            <span
              v-if="task.participantLimit && task.participantLimit > 1"
              class="inline-flex h-[26px] items-center whitespace-nowrap rounded-full bg-input-bg px-2.5 text-xs font-semibold text-text-body ring-1 ring-inset ring-border"
            >
              多人任务
            </span>
          </div>

          <p class="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] leading-5 text-text-body">
            <span>由 <b class="font-semibold text-text-title">{{ task.creator || '发布者' }}</b> 发布</span>
            <template v-if="task.communityName">
              <span class="text-[#C1C8D6]">·</span>
              <b class="font-semibold text-text-title">{{ task.communityName }}</b>
            </template>
            <template v-if="task.createdAt">
              <span class="text-[#C1C8D6]">·</span>
              <span>发布于 {{ formatDate(task.createdAt) }}</span>
            </template>
          </p>
        </div>

        <div
          v-if="canCreatorWithdraw || canCreatorDelete"
          class="flex shrink-0 items-center gap-2 pt-0 sm:pt-8"
        >
          <button
            v-if="canCreatorWithdraw"
            type="button"
            data-testid="withdraw-task-button"
            class="inline-flex h-[34px] items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-3 text-[12.5px] font-semibold text-text-title transition-colors hover:border-border-strong hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
            :disabled="loading"
            @click="handleWithdrawTask"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M9 15 3 9m0 0 6-6M3 9h12a6 6 0 0 1 0 12h-3" />
            </svg>
            撤回
          </button>
          <button
            v-if="canCreatorDelete"
            type="button"
            data-testid="delete-task-button"
            class="inline-flex h-[34px] items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-3 text-[12.5px] font-semibold text-destructive transition-colors hover:border-destructive/30 hover:bg-destructive-soft disabled:cursor-not-allowed disabled:opacity-60"
            :disabled="loading"
            @click="handleDeleteTask"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
            </svg>
            删除
          </button>
        </div>
      </div>

      <!-- 双栏布局 -->
      <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <!-- ============ 左列：主内容 ============ -->
        <div class="flex min-w-0 flex-col gap-4">
          <!-- 任务描述 -->
          <section class="overflow-hidden rounded-xl border border-border bg-card shadow-soft" data-testid="task-detail-description">
            <div class="flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-[22px]">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                </svg>
              </span>
              <div class="min-w-0">
                <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">任务描述</h2>
                <p class="mt-px text-xs leading-[17px] text-text-placeholder">任务目标与完成内容说明</p>
              </div>
            </div>
            <div class="p-4 sm:px-[22px] sm:py-5">
              <p class="m-0 whitespace-pre-wrap text-sm leading-6 text-text-title">{{ task.description }}</p>
              <div v-if="task.tags && task.tags.length > 0" class="mt-4 flex flex-wrap gap-[7px]">
                <span
                  v-for="tag in task.tags"
                  :key="tag.id"
                  class="inline-flex h-6 items-center gap-1.5 rounded-[7px] px-2.5 text-[11.5px] font-semibold text-white"
                  :style="{ backgroundColor: tag.colorHex || '#2563EB' }"
                >
                  <span class="h-[5px] w-[5px] rounded-full bg-white/85"></span>
                  {{ tag.name }}
                </span>
              </div>
            </div>
          </section>

          <!-- 提交要求 -->
          <section class="overflow-hidden rounded-xl border border-border bg-card shadow-soft" data-testid="task-detail-requirements">
            <div class="flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-[22px]">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9 12.75 11.25 15 15 9.75M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 0 1-1.043 3.296 3.745 3.745 0 0 1-3.296 1.043A3.745 3.745 0 0 1 12 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 0 1-3.296-1.043 3.745 3.745 0 0 1-1.043-3.296A3.745 3.745 0 0 1 3 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 0 1 1.043-3.296 3.746 3.746 0 0 1 3.296-1.043A3.746 3.746 0 0 1 12 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 0 1 3.296 1.043 3.746 3.746 0 0 1 1.043 3.296A3.745 3.745 0 0 1 21 12Z" />
                </svg>
              </span>
              <div class="min-w-0">
                <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">提交要求</h2>
                <p class="mt-px text-xs leading-[17px] text-text-placeholder">
                  <template v-if="proofRequirementCount > 0">完成任务后需要提交以下凭证，共 {{ proofRequirementCount }} 项</template>
                  <template v-else>发布者暂未设置提交凭证要求</template>
                </p>
              </div>
              <span v-if="proofRequirementCount > 0" class="ml-auto inline-flex h-6 shrink-0 items-center rounded-full bg-primary-soft px-2.5 text-[11.5px] font-semibold text-primary">
                {{ proofRequirementCount }} 项凭证
              </span>
            </div>
            <div class="p-4 sm:px-[22px] sm:py-5">
              <div v-if="task.proofConfig && hasAnyProofConfig(task.proofConfig)" class="flex flex-col gap-2.5">
                <!-- 照片证据 -->
                <div v-if="task.proofConfig.photo?.enabled" class="flex items-start gap-3 rounded-[10px] border border-border bg-input-bg px-4 py-3.5" data-testid="proof-req-photo">
                  <span class="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] border border-[#BFDBFE] bg-white text-primary">
                    <svg class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z" />
                      <path d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z" />
                    </svg>
                  </span>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center justify-between gap-2.5">
                      <div class="text-[13.5px] font-semibold leading-5 text-text-title">照片证据</div>
                      <span class="inline-flex h-[22px] shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-[#BFDBFE] bg-white px-2 text-[11.5px] font-semibold text-primary">
                        需要 {{ task.proofConfig.photo.count }} 张
                      </span>
                    </div>
                    <p class="m-0 mt-1 text-[12.5px] leading-[19px] text-text-body">
                      <span class="text-text-placeholder">要求说明：</span>{{ task.proofConfig.photo.requirements || '请上传清晰的任务照片，确保内容可辨认。' }}
                    </p>
                  </div>
                </div>

                <!-- 位置定位 -->
                <div v-if="task.proofConfig.gps?.enabled" class="flex items-start gap-3 rounded-[10px] border border-border bg-input-bg px-4 py-3.5" data-testid="proof-req-gps">
                  <span class="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] border border-[#BFDBFE] bg-white text-primary">
                    <svg class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                      <path d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
                    </svg>
                  </span>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center justify-between gap-2.5">
                      <div class="text-[13.5px] font-semibold leading-5 text-text-title">位置定位</div>
                      <span class="inline-flex h-[22px] shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-[#BFDBFE] bg-white px-2 text-[11.5px] font-semibold text-primary">
                        需提供位置信息
                      </span>
                    </div>
                    <p class="m-0 mt-1 text-[12.5px] leading-[19px] text-text-body">
                      <span class="text-text-placeholder">要求说明：</span>提交时需要提供位置信息<template v-if="task.proofConfig.gps.accuracy">（定位精度：{{ formatGpsAccuracy(task.proofConfig.gps.accuracy) }}）</template>。
                    </p>
                  </div>
                </div>

                <!-- 文字描述 -->
                <div v-if="task.proofConfig.description?.enabled" class="flex items-start gap-3 rounded-[10px] border border-border bg-input-bg px-4 py-3.5" data-testid="proof-req-description">
                  <span class="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] border border-[#BFDBFE] bg-white text-primary">
                    <svg class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                    </svg>
                  </span>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center justify-between gap-2.5">
                      <div class="text-[13.5px] font-semibold leading-5 text-text-title">文字描述</div>
                      <span class="inline-flex h-[22px] shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-[#BFDBFE] bg-white px-2 text-[11.5px] font-semibold text-primary">
                        最少字数：{{ task.proofConfig.description.minWords || 10 }} 字
                      </span>
                    </div>
                    <p class="m-0 mt-1 text-[12.5px] leading-[19px] text-text-body">
                      <span class="text-text-placeholder">提示语：</span>{{ task.proofConfig.description.prompt || '请填写完成说明' }}
                    </p>
                  </div>
                </div>
              </div>
              <div v-else class="rounded-[10px] border border-border bg-input-bg px-4 py-3.5 text-sm text-text-placeholder">
                未设置提交要求
              </div>
            </div>
          </section>

          <!-- 时间安排 -->
          <section class="overflow-hidden rounded-xl border border-border bg-card shadow-soft" data-testid="task-detail-schedule">
            <div class="flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-[22px]">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
                </svg>
              </span>
              <div class="min-w-0">
                <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">时间安排</h2>
                <p class="mt-px text-xs leading-[17px] text-text-placeholder">任务开始、领取截止与提交截止时间（北京时间）</p>
              </div>
            </div>
            <div class="p-4 sm:px-[22px] sm:py-5">
              <div class="grid grid-cols-1 overflow-hidden rounded-[10px] border border-border bg-input-bg sm:grid-cols-3">
                <div class="border-b border-border px-4 py-[13px] sm:border-b-0 sm:border-r">
                  <div class="flex items-center gap-1.5 text-[11.5px] font-medium text-text-placeholder">
                    <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" />
                    </svg>
                    任务开始时间
                  </div>
                  <div class="mt-1.5 text-[13.5px] font-semibold tabular-nums text-text-title">
                    {{ task.startDate ? formatDate(task.startDate) : '未设置' }}
                  </div>
                  <div class="mt-0.5 text-[11.5px] text-text-placeholder">{{ startDateHint }}</div>
                </div>
                <div class="border-b border-border px-4 py-[13px] sm:border-b-0 sm:border-r">
                  <div class="flex items-center gap-1.5 text-[11.5px] font-medium text-primary">
                    <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                    </svg>
                    领取截止时间
                  </div>
                  <div class="mt-1.5 text-[13.5px] font-semibold tabular-nums text-text-title">
                    {{ task.deadline ? formatDate(task.deadline) : '未设置' }}
                  </div>
                  <div class="mt-0.5 text-[11.5px] text-text-placeholder">{{ formatDeadlineHint(task.deadline, 'claim') }}</div>
                </div>
                <div class="px-4 py-[13px]">
                  <div class="flex items-center gap-1.5 text-[11.5px] font-medium text-text-placeholder">
                    <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                    </svg>
                    提交截止时间
                  </div>
                  <div class="mt-1.5 text-[13.5px] font-semibold tabular-nums text-text-title">
                    {{ task.submitDeadline ? formatDate(task.submitDeadline) : (task.deadline ? formatDate(task.deadline) : '未设置') }}
                  </div>
                  <div class="mt-0.5 text-[11.5px] text-text-placeholder">{{ formatDeadlineHint(task.submitDeadline || task.deadline, 'submit') }}</div>
                </div>
              </div>
            </div>
          </section>

          <!-- 提交说明 -->
          <section v-if="task.submissionInstructions && task.submissionInstructions.trim()" class="overflow-hidden rounded-xl border border-border bg-card shadow-soft" data-testid="task-detail-instructions">
            <div class="flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-[22px]">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.076-4.076a1.526 1.526 0 0 1 1.037-.443 48.282 48.282 0 0 0 5.68-.494c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018Z" />
                </svg>
              </span>
              <div class="min-w-0">
                <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">提交说明</h2>
                <p class="mt-px text-xs leading-[17px] text-text-placeholder">发布者对提交凭证的补充说明</p>
              </div>
            </div>
            <div class="p-4 sm:px-[22px] sm:py-5">
              <div class="flex gap-3 rounded-[10px] border border-[#DBEAFE] bg-primary-soft px-4 py-3.5 text-[13px] leading-[21px] text-[#1D4ED8]">
                <svg class="mt-0.5 h-4 w-4 shrink-0 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
                </svg>
                <span class="whitespace-pre-wrap">{{ task.submissionInstructions }}</span>
              </div>
            </div>
          </section>

          <!-- 参与者列表 -->
          <section
            v-if="task.participantLimit && task.participantLimit > 1 && task.participantsList && task.participantsList.length > 0"
            class="overflow-hidden rounded-xl border border-border bg-card shadow-soft"
            data-testid="task-detail-participants"
          >
            <div class="flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-[22px]">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z" />
                </svg>
              </span>
              <div class="min-w-0">
                <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">参与者列表</h2>
                <p class="mt-px text-xs leading-[17px] text-text-placeholder">
                  切换查看每位参与者的提交凭证，共 {{ claimedParticipantsCount }} / {{ task.participantLimit }} 人已领取
                </p>
              </div>
              <span class="ml-auto inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full bg-input-bg px-2.5 text-[11.5px] font-semibold text-text-body ring-1 ring-inset ring-border">
                {{ claimedParticipantsCount }} / {{ task.participantLimit }} 已领取
              </span>
            </div>
            <div class="p-4 sm:px-[22px] sm:py-5">
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="(participant, index) in task.participantsList"
                  :key="participant.id || index"
                  type="button"
                  class="inline-flex h-[38px] items-center gap-[7px] rounded-[9px] border pl-[7px] pr-[11px] text-[12.5px] font-semibold transition-colors"
                  :class="currentParticipantId === (participant.id || task.id)
                    ? 'border-[#BFDBFE] bg-primary-soft text-primary ring-[3px] ring-primary/[0.07]'
                    : (!participant.claimerId
                      ? 'border-border bg-input-bg font-medium text-text-placeholder hover:border-border-strong'
                      : 'border-border bg-white text-text-title hover:border-border-strong hover:bg-muted')"
                  @click="switchParticipant(participant.id || task.id)"
                >
                  <span
                    class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10.5px] font-semibold leading-none"
                    :class="participantAvatarClass(participant, index)"
                  >
                    {{ participant.claimerId ? getParticipantDisplayName(participant, index).slice(0, 1) : '＋' }}
                  </span>
                  <span class="inline-flex items-center gap-1">
                    {{ getParticipantDisplayName(participant, index) }}
                    <svg
                      v-if="participant.claimerId === task.creatorId"
                      class="h-3 w-3 shrink-0 text-warning"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.8"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <title>发布者本人领取</title>
                      <path d="M3.75 18.75h16.5M4.5 5.25l4.5 4.5 3-6 3 6 4.5-4.5-1.5 10.5h-12L4.5 5.25Z" />
                    </svg>
                    <span
                      v-if="participant.claimerId || isAssignedUserUnclaimed(participant.claimerId, index)"
                      class="inline-flex items-center gap-0.5 text-[11px] font-semibold"
                      :class="getParticipantStatusInfo(participant).tone"
                    >
                      <template v-if="getParticipantStatusInfo(participant).icon === 'clock'">
                        <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                        </svg>
                      </template>
                      <template v-else-if="getParticipantStatusInfo(participant).icon === 'upload'">
                        <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                        </svg>
                      </template>
                      <template v-else-if="getParticipantStatusInfo(participant).icon === 'check'">
                        <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="m4.5 12.75 6 6 9-13.5" />
                        </svg>
                      </template>
                      <template v-else-if="getParticipantStatusInfo(participant).icon === 'x'">
                        <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M6 18 18 6M6 6l12 12" />
                        </svg>
                      </template>
                      {{ getParticipantStatusInfo(participant).text }}
                    </span>
                  </span>
                </button>
              </div>

              <div v-if="assignedUsers.length > 0" class="mt-3.5 flex flex-wrap items-center gap-[7px] border-t border-border pt-3.5">
                <span class="mr-0.5 inline-flex items-center gap-1.5 text-xs text-text-placeholder">
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
                  </svg>
                  指定参与人员：
                </span>
                <span
                  v-for="user in assignedUsers"
                  :key="user.id"
                  class="inline-flex h-[27px] items-center gap-1.5 rounded-full border pl-1 pr-2.5 text-xs font-semibold"
                  :class="user.claimed
                    ? 'border-[#BFDBFE] bg-primary-soft text-primary'
                    : 'border-border bg-input-bg text-text-body'"
                >
                  <span class="flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full bg-white text-[9.5px] font-semibold">
                    {{ user.name.slice(0, 1) }}
                  </span>
                  {{ user.name }}
                  <span class="text-[11px] font-medium" :class="user.claimed ? 'text-[#5B7BC4]' : 'text-text-placeholder'">
                    {{ user.claimed ? '已领取' : '未领取' }}
                  </span>
                </span>
              </div>
            </div>
          </section>

          <!-- 提交凭证 -->
          <section
            v-if="task.claimerId && (task.status === 'claimed' || task.status === 'unsubmit' || task.status === 'submitted' || task.status === 'under_review' || task.status === 'completed' || task.status === 'rejected')"
            class="overflow-hidden rounded-xl border border-border bg-card shadow-soft"
            data-testid="task-detail-proof"
          >
            <div class="flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-[22px]">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9 12h3.75M9 15h3.75M9 18h3.75m3-6v7.5M7.5 3h9a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-9a2.25 2.25 0 0 1-2.25-2.25V5.25A2.25 2.25 0 0 1 7.5 3Z" />
                </svg>
              </span>
              <div class="min-w-0">
                <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">提交凭证</h2>
                <p class="mt-px text-xs leading-[17px] text-text-placeholder">
                  当前查看：{{ task.claimerName || '参与者' }}<template v-if="task.submittedAt"> · 提交于 {{ formatDate(task.submittedAt) }}</template>
                </p>
              </div>
              <span
                class="ml-auto inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-semibold"
                :class="getStatusPillClass(task.status)"
              >
                <span class="h-[5px] w-[5px] rounded-full bg-current"></span>
                {{ getStatusText(task.status) }}
              </span>
            </div>
            <div class="p-4 sm:px-[22px] sm:py-5">
              <div v-if="task.proof" class="flex flex-col gap-2.5">
                <template v-if="typeof task.proof === 'string' && task.proof.trim().startsWith('{')">
                  <template v-if="proofContent.hasRealContent">
                    <!-- 文字描述 -->
                    <div v-if="proofContent.description" class="rounded-[10px] border border-border bg-input-bg px-4 py-3.5">
                      <div class="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-semibold tracking-[0.03em] text-text-placeholder">
                        <svg class="h-3.5 w-3.5 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                        </svg>
                        文字描述
                      </div>
                      <p class="m-0 whitespace-pre-wrap text-[13.5px] leading-[22px] text-text-title">{{ proofContent.description }}</p>
                    </div>

                    <!-- 提交文件 -->
                    <div v-if="proofContent.files && proofContent.files.length > 0" class="rounded-[10px] border border-border bg-input-bg px-4 py-3.5">
                      <div class="mb-2 flex items-center gap-1.5 text-[11.5px] font-semibold tracking-[0.03em] text-text-placeholder">
                        <svg class="h-3.5 w-3.5 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z" />
                          <path d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Z" />
                        </svg>
                        提交文件
                      </div>
                      <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        <template v-for="(file, index) in proofContent.files" :key="index">
                          <div v-if="isImageFile(file)" class="overflow-hidden rounded-[9px] border border-border bg-white">
                            <button type="button" class="block aspect-[4/3] w-full overflow-hidden bg-input-bg" @click="openProofPreview(file)">
                              <img :src="file.url" :alt="file.name || '凭证图片'" class="h-full w-full object-cover" />
                            </button>
                            <div class="truncate border-t border-border px-2 py-1.5 text-[11.5px] text-text-body">{{ file.name || '图片' }}</div>
                          </div>
                          <a
                            v-else
                            :href="file.url"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="flex items-center gap-2.5 rounded-[9px] border border-border bg-white px-3 py-2.5 text-[12.5px] font-medium text-text-title transition-colors hover:border-[#BFDBFE] hover:bg-primary-soft/40"
                          >
                            <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] bg-primary-soft text-primary">
                              <svg class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="m18.375 12.739-7.693 7.693a4.5 4.5 0 0 1-6.364-6.364l10.94-10.94A3 3 0 1 1 19.5 7.372L8.552 18.32m.009-.01-.01.01m5.699-9.941-7.81 7.81a1.5 1.5 0 0 0 2.112 2.13" />
                              </svg>
                            </span>
                            <span class="min-w-0 flex-1 truncate">{{ file.name || '未命名文件' }}</span>
                            <svg class="h-3.5 w-3.5 shrink-0 text-text-placeholder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                              <path d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                            </svg>
                          </a>
                        </template>
                      </div>
                    </div>

                    <!-- 位置信息 -->
                    <div v-if="proofContent.gps" class="rounded-[10px] border border-border bg-input-bg px-4 py-3.5">
                      <div class="mb-2 flex items-center gap-1.5 text-[11.5px] font-semibold tracking-[0.03em] text-text-placeholder">
                        <svg class="h-3.5 w-3.5 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                          <path d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
                        </svg>
                        位置信息
                      </div>
                      <div class="flex flex-wrap items-center gap-x-[18px] gap-y-2">
                        <span class="inline-flex items-baseline gap-1.5 text-[13px]">
                          <span class="text-[11.5px] text-text-placeholder">纬度</span>
                          <span class="font-semibold tabular-nums text-text-title">{{ proofContent.gps.latitude || proofContent.gps.lat }}</span>
                        </span>
                        <span class="inline-flex items-baseline gap-1.5 text-[13px]">
                          <span class="text-[11.5px] text-text-placeholder">经度</span>
                          <span class="font-semibold tabular-nums text-text-title">{{ proofContent.gps.longitude || proofContent.gps.lng }}</span>
                        </span>
                        <a
                          :href="buildGpsMapUrl(proofContent.gps)"
                          target="_blank"
                          rel="noopener"
                          class="ml-auto inline-flex items-center gap-1 text-[12.5px] font-semibold text-primary hover:text-primary-hover"
                        >
                          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M9 6.75V15m6-6v8.25m.503 3.498 4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 0 0-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0Z" />
                          </svg>
                          在地图中查看
                        </a>
                      </div>
                    </div>
                  </template>
                  <div v-else class="rounded-[10px] border border-border bg-input-bg px-4 py-3.5 text-sm text-text-placeholder">
                    暂无详细描述或附件
                  </div>
                </template>
                <div v-else class="rounded-[10px] border border-border bg-input-bg px-4 py-3.5">
                  <div class="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-semibold tracking-[0.03em] text-text-placeholder">
                    <svg class="h-3.5 w-3.5 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                    </svg>
                    文字描述
                  </div>
                  <p class="m-0 whitespace-pre-wrap text-[13.5px] leading-[22px] text-text-title">{{ task.proof }}</p>
                </div>
              </div>
              <div v-else class="rounded-[10px] border border-border bg-input-bg px-4 py-4 text-center text-sm text-text-placeholder">
                暂无提交内容，等待提交
              </div>
            </div>
          </section>

          <!-- 任务进度 -->
          <section v-if="task.updates && task.updates.length > 0" class="overflow-hidden rounded-xl border border-border bg-card shadow-soft" data-testid="task-detail-timeline">
            <div class="flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-[22px]">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                </svg>
              </span>
              <div class="min-w-0">
                <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">任务进度</h2>
                <p class="mt-px text-xs leading-[17px] text-text-placeholder">任务状态变化与凭证提交、审核时间线</p>
              </div>
            </div>
            <div class="p-4 sm:px-[22px] sm:py-5">
              <div class="flex flex-col">
                <div
                  v-for="(update, index) in task.updates"
                  :key="update.id || index"
                  class="relative flex gap-3 pb-[18px] last:pb-0"
                >
                  <span
                    v-if="index < task.updates.length - 1 || showPendingReviewStep"
                    class="absolute bottom-0 left-[11px] top-6 w-[1.5px] bg-border"
                  ></span>
                  <span
                    class="relative z-10 mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                    :class="getTimelineNodeClass(update)"
                  >
                    <template v-if="getTimelineIcon(update) === 'x'">
                      <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M6 18 18 6M6 6l12 12" />
                      </svg>
                    </template>
                    <template v-else-if="getTimelineIcon(update) === 'upload'">
                      <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                      </svg>
                    </template>
                    <template v-else>                      <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="m4.5 12.75 6 6 9-13.5" />
                      </svg>
                    </template>
                  </span>
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="text-[13px] font-semibold leading-5 text-text-title">{{ update.title }}</span>
                      <span v-if="update.status" class="inline-flex h-5 items-center rounded-full px-2 text-[10.5px] font-semibold" :class="getTimelineBadgeClass(update)">
                        {{ getTimelineBadgeText(update) }}
                      </span>
                      <span class="text-xs tabular-nums text-text-placeholder">{{ formatDate(update.timestamp) }}</span>
                    </div>
                    <p class="mb-0 mt-0.5 text-[12.5px] leading-[19px] text-text-body">{{ update.description }}</p>
                    <div v-if="update.isRealTime" class="mt-1.5 flex items-center gap-1.5">
                      <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-primary"></span>
                      <span class="text-xs text-primary">实时更新中...</span>
                    </div>
                  </div>
                </div>

                <!-- 待审核提示节点 -->
                <div v-if="showPendingReviewStep" class="relative flex gap-3">
                  <span class="relative z-10 mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-input-bg text-text-placeholder">
                    <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                    </svg>
                  </span>
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="text-[13px] font-semibold leading-5 text-text-title">等待审核</span>
                      <span class="inline-flex h-5 items-center rounded-full bg-input-bg px-2 text-[10.5px] font-semibold text-text-body ring-1 ring-inset ring-border">待处理</span>
                    </div>
                    <p class="mb-0 mt-0.5 text-[12.5px] leading-[19px] text-text-body">发布者审核通过后，奖励将按结算类型发放</p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        <!-- ============ 右列：粘性侧栏 ============ -->
        <aside class="flex min-w-0 flex-col gap-4 lg:sticky lg:top-[80px]" data-testid="task-detail-sidebar">
          <!-- 奖励 + 操作卡片 -->
          <section class="overflow-hidden rounded-xl border border-border bg-card shadow-soft" data-testid="task-detail-reward">
            <div class="px-[18px] pb-4 pt-[18px]">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-medium text-text-body">任务奖励</span>
                <span class="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary-soft px-2.5 text-[11.5px] font-semibold text-primary">
                  <span class="h-[5px] w-[5px] rounded-full bg-current"></span>
                  {{ rewardCapLabel }}
                </span>
              </div>

              <div class="mt-3 flex items-end justify-between gap-2.5 rounded-[11px] border border-[#DBEAFE] bg-gradient-to-b from-[#F5F9FF] to-primary-soft px-4 pb-3.5 pt-4">
                <div class="min-w-0">
                  <div class="flex items-baseline gap-1.5 text-primary">
                    <span class="text-[30px] font-bold leading-none tracking-[-0.015em] tabular-nums" data-testid="task-reward-value">{{ taskRewardDisplay }}</span>
                    <span class="text-[13.5px] font-semibold">{{ taskRewardSymbol }}</span>
                  </div>
                  <div class="mt-1.5 text-[11.5px] text-[#4B6FB5]">{{ rewardNote }}</div>
                </div>
                <span class="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] border border-[#BFDBFE] bg-white text-primary">
                  <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456Z" />
                  </svg>
                </span>
              </div>

              <div class="mt-3.5 border-t border-border pt-1">
                <div class="flex items-center justify-between gap-3 border-b border-border py-2 text-[12.5px]">
                  <span class="inline-flex shrink-0 items-center gap-1.5 text-text-placeholder">
                    <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z" />
                    </svg>
                    参与人数
                  </span>
                  <span class="inline-flex flex-wrap items-center justify-end gap-1 text-right font-semibold text-text-title">
                    {{ participantCountLabel }}
                  </span>
                </div>
                <div class="flex items-center justify-between gap-3 border-b border-border py-2 text-[12.5px]" data-testid="settlement-type">
                  <span class="inline-flex shrink-0 items-center gap-1.5 text-text-placeholder">
                    <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.36 48.36 0 0 0 12 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75Z" />
                    </svg>
                    结算类型
                  </span>
                  <span class="text-right font-semibold text-text-title">{{ settlementTypeLabel }}</span>
                </div>
                <div class="flex items-center justify-between gap-3 border-b border-border py-2 text-[12.5px]">
                  <span class="inline-flex shrink-0 items-center gap-1.5 text-text-placeholder">
                    <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                    </svg>
                    领取截止
                  </span>
                  <span class="text-right font-semibold tabular-nums text-text-title">{{ task.deadline ? formatShortDate(task.deadline) : '未设置' }}</span>
                </div>
                <div class="flex items-center justify-between gap-3 border-b border-border py-2 text-[12.5px]">
                  <span class="inline-flex shrink-0 items-center gap-1.5 text-text-placeholder">
                    <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                    </svg>
                    提交截止
                  </span>
                  <span class="text-right font-semibold tabular-nums text-text-title">{{ task.submitDeadline ? formatShortDate(task.submitDeadline) : (task.deadline ? formatShortDate(task.deadline) : '未设置') }}</span>
                </div>
                <div class="flex items-center justify-between gap-3 py-2 text-[12.5px]">
                  <span class="inline-flex shrink-0 items-center gap-1.5 text-text-placeholder">
                    <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
                    </svg>
                    发布者
                  </span>
                  <span class="truncate text-right font-semibold text-text-title">{{ task.creator || '发布者' }}</span>
                </div>
              </div>
            </div>

            <!-- 操作区 -->
            <div class="border-t border-border px-[18px] pb-[18px] pt-4" data-testid="task-detail-actions">
              <!-- 未领取状态 - 领取按钮或满员提示 -->
              <button
                v-if="canClaim"
                type="button"
                data-testid="claim-task-button"
                class="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-[13.5px] font-semibold tracking-[0.01em] text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                :disabled="loading || !canClaim"
                @click="handleClaimTask"
              >
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
                {{ loading ? '领取中...' : '领取任务' }}
              </button>
              <p v-if="canClaim" class="mt-2.5 text-center text-[11.5px] leading-[17px] text-text-placeholder">
                领取后请在提交截止前完成并提交凭证
              </p>

              <!-- 领取错误提示 -->
              <div
                v-if="claimError"
                class="mb-3 rounded-[10px] border border-destructive/20 bg-destructive-soft px-3.5 py-3 text-center text-[12.5px] leading-5 text-destructive"
                data-testid="claim-error"
              >
                {{ claimError }}
              </div>

              <!-- 状态提示 -->
              <div v-if="!isTaskStarted && !canClaim" class="rounded-[10px] border border-border bg-input-bg px-3.5 py-3 text-center text-[12.5px] leading-5 text-text-body">
                任务未开始
              </div>
              <div v-else-if="isTaskExpired && !canClaim" class="rounded-[10px] border border-border bg-input-bg px-3.5 py-3 text-center text-[12.5px] leading-5 text-text-body">
                领取已截止
              </div>
              <div v-else-if="isTaskOverdue && !canClaim" class="rounded-[10px] border border-border bg-input-bg px-3.5 py-3 text-center text-[12.5px] leading-5 text-text-body">
                任务已截止
              </div>
              <div v-else-if="shouldShowAssignedToOthersMessage && !claimError" class="rounded-[10px] border border-border bg-input-bg px-3.5 py-3 text-center text-[12.5px] leading-5 text-text-body">
                此任务已指定给其他用户，您无法领取
              </div>
              <div v-else-if="!canClaim && task.participantLimit && task.participantLimit > 1" class="rounded-[10px] border border-border bg-input-bg px-3.5 py-3 text-center text-[12.5px] leading-5 text-text-body">
                {{ task.participantsList && task.participantsList.filter((p: any) => p.claimerId && p.claimedAt).length >= task.participantLimit
                  ? '任务参与人数已满'
                  : '您已经领取过这个任务' }}
              </div>
              <div v-else-if="!canClaim && (!task.participantLimit || task.participantLimit === 1)" class="rounded-[10px] border border-border bg-input-bg px-3.5 py-3 text-center text-[12.5px] leading-5 text-text-body">
                该任务已被{{ task.claimerName || '其他用户' }}领取
              </div>

              <!-- 已领取状态 - 只有领取者可以提交 -->
              <button
                v-if="task.status === 'claimed' && isClaimer"
                type="button"
                data-testid="submit-task-button"
                class="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-[13.5px] font-semibold tracking-[0.01em] text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                @click="submitTask"
              >
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                </svg>
                提交任务
              </button>

              <!-- 已领取但未提交状态 - 只有领取者可以提交 -->
              <button
                v-if="task.status === 'unsubmit' && isClaimer"
                type="button"
                data-testid="submit-task-button"
                class="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-[13.5px] font-semibold tracking-[0.01em] text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:border disabled:border-border disabled:bg-input-bg disabled:text-text-placeholder disabled:opacity-100"
                :disabled="isTaskSubmissionOverdue"
                @click="submitTask"
              >
                {{ isTaskSubmissionOverdue ? '已截止' : '提交任务' }}
              </button>

              <!-- 已领取但非领取者查看 - 显示提示 -->
              <div
                v-if="(task.status === 'claimed' || task.status === 'unsubmit') && !isClaimer && task.claimerId"
                class="rounded-[10px] border border-border bg-input-bg px-3.5 py-3 text-center text-[12.5px] leading-5 text-text-body"
              >
                此任务已被{{ task.claimerName || '其他用户' }}领取
              </div>

              <!-- 已提交状态 -->
              <div v-if="task.status === 'submitted'" class="flex flex-col gap-2.5">
                <button
                  v-if="canReview"
                  type="button"
                  data-testid="review-task-button"
                  class="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-warning px-4 text-[13.5px] font-semibold tracking-[0.01em] text-white transition-colors hover:bg-[#92400E]"
                  @click="reviewTask"
                >
                  <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                  </svg>
                  审核任务
                </button>
                <button
                  v-if="canWithdrawSubmission"
                  type="button"
                  data-testid="withdraw-submission-button"
                  class="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-4 text-[13.5px] font-semibold tracking-[0.01em] text-text-title transition-colors hover:border-border-strong hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                  :disabled="loading"
                  @click="handleWithdrawSubmission"
                >
                  <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M9 15 3 9m0 0 6-6M3 9h12a6 6 0 0 1 0 12h-3" />
                  </svg>
                  撤回提交
                </button>
                <button
                  v-if="!canReview && !canWithdrawSubmission"
                  type="button"
                  class="inline-flex h-10 w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-lg border border-border bg-input-bg px-4 text-[13.5px] font-semibold text-text-placeholder"
                  disabled
                >
                  等待审核
                </button>
              </div>

              <!-- 待审核状态 -->
              <div v-if="task.status === 'under_review'" class="flex flex-col gap-2.5">
                <button
                  v-if="canReview"
                  type="button"
                  data-testid="review-task-button"
                  class="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-warning px-4 text-[13.5px] font-semibold tracking-[0.01em] text-white transition-colors hover:bg-[#92400E]"
                  @click="reviewTask"
                >
                  <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                  </svg>
                  审核任务
                </button>
                <button
                  v-if="!canReview"
                  type="button"
                  class="inline-flex h-10 w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-lg border border-border bg-input-bg px-4 text-[13.5px] font-semibold text-text-placeholder"
                  disabled
                >
                  审核中
                </button>
              </div>

              <!-- 已完成 - 链下：发布者确认发放 -->
              <div
                v-if="task.status === 'completed' && canReview && isDbPointsMode && !task.transferredAt"
                class="flex flex-col gap-3"
                data-testid="db-settle-panel-detail"
              >
                <div class="rounded-[10px] border border-warning/25 bg-warning-soft px-3.5 py-3">
                  <p class="flex items-center gap-1.5 text-[13px] font-semibold text-warning">
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                    </svg>
                    待发放
                  </p>
                  <p class="mt-1 text-xs leading-[17px] text-text-body">奖励：{{ taskRewardDisplay }} {{ taskRewardSymbol }}</p>
                </div>
                <div v-if="isRangeReward">
                  <label class="mb-1.5 block text-[11.5px] font-semibold tracking-[0.03em] text-text-body">最终积分（{{ taskRewardMin }}~{{ taskRewardMax }}）*</label>
                  <input
                    v-model="settleAmountInput"
                    type="number"
                    step="1"
                    data-testid="settle-amount-input-detail"
                    class="h-10 w-full rounded-lg border border-border bg-input-bg px-3 text-sm text-text-title transition-colors focus:border-primary focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-primary/10"
                  />
                </div>
                <button
                  type="button"
                  data-testid="confirm-db-payout-detail"
                  class="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                  :disabled="isMarkingTransfer || (isRangeReward && !settleAmountValid)"
                  @click="handleConfirmDbPayout"
                >
                  {{ isMarkingTransfer ? '发放中...' : '确认发放' }}
                </button>
              </div>

              <!-- 已完成状态 - 发包方：chain 走 Semi -->
              <div v-if="task.status === 'completed' && canReview && !isDbPointsMode" class="flex flex-col gap-2.5">
                <div v-if="isRangeReward && !task.transferredAt">
                  <label class="mb-1.5 block text-[11.5px] font-semibold tracking-[0.03em] text-text-body">转账积分（{{ taskRewardMin }}~{{ taskRewardMax }}）*</label>
                  <input
                    v-model="settleAmountInput"
                    type="number"
                    step="1"
                    class="h-10 w-full rounded-lg border border-border bg-input-bg px-3 text-sm text-text-title transition-colors focus:border-primary focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-primary/10"
                  />
                </div>
                <button
                  type="button"
                  class="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                  :disabled="isTransferring || (isRangeReward && !task.transferredAt && !settleAmountValid)"
                  @click="handleTransferToSemi"
                >
                  {{ isTransferring ? '处理中...' : '跳转到Semi转账' }}
                </button>
                <button
                  v-if="!task.transferredAt && chainTransactions.length === 0"
                  type="button"
                  class="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-4 text-[13.5px] font-semibold text-text-title transition-colors hover:border-border-strong hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                  :disabled="isMarkingTransfer || (isRangeReward && !settleAmountValid)"
                  @click="handleMarkTransferCompleted"
                >
                  {{ isMarkingTransfer ? '标记中...' : '标记为已转账' }}
                </button>
                <button
                  v-if="task.transferredAt && chainTransactions.length === 0"
                  type="button"
                  class="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-4 text-[13.5px] font-semibold text-text-title transition-colors hover:border-border-strong hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                  :disabled="isMarkingTransfer"
                  @click="handleUnmarkTransfer"
                >
                  {{ isMarkingTransfer ? '处理中...' : '取消转账标记' }}
                </button>
              </div>

              <!-- 链下已发放 -->
              <div
                v-if="task.status === 'completed' && isDbPointsMode && task.transferredAt"
                class="rounded-[10px] border border-success/20 bg-success-soft px-3.5 py-3"
                data-testid="db-points-settled"
              >
                <p class="flex items-center gap-1.5 text-[13px] font-semibold text-success">
                  <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="m4.5 12.75 6 6 9-13.5" />
                  </svg>
                  已到账
                </p>
                <p class="mt-1 text-xs leading-[17px] text-text-body">链下积分已入账，无需 Semi 转账</p>
              </div>

              <!-- 已完成状态 - 转账/发放信息（发包方和接包方都能看到） -->
              <div v-if="task.status === 'completed'" class="mt-3">
                <!-- 链上记录 -->
                <div v-if="!isDbPointsMode && chainTransactions.length > 0" class="rounded-[10px] border border-success/20 bg-success-soft px-3.5 py-3">
                  <p class="flex items-center gap-1.5 text-[13px] font-semibold text-success">
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="m4.5 12.75 6 6 9-13.5" />
                    </svg>
                    已转账
                  </p>
                  <p class="mt-1 text-xs leading-[17px] text-text-body">
                    金额：{{ weiToToken(chainTransactions[0]?.actual_amount || chainTransactions[0]?.amount) || task.reward }} {{ taskRewardSymbol }}
                  </p>
                  <p class="mt-0.5 text-xs leading-[17px] text-text-body">
                    转账时间：{{ formatDate(chainTransactions[0].created_at) }}
                  </p>
                  <a
                    :href="`https://optimistic.etherscan.io/tx/${chainTransactions[0].tx_hash}`"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover"
                  >
                    查看交易详情
                    <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                    </svg>
                  </a>
                </div>
                <!-- 链上人工标记 -->
                <div v-else-if="!isDbPointsMode && task.transferredAt" class="rounded-[10px] border border-success/20 bg-success-soft px-3.5 py-3">
                  <p class="flex items-center gap-1.5 text-[13px] font-semibold text-success">
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="m4.5 12.75 6 6 9-13.5" />
                    </svg>
                    已标记转账
                  </p>
                  <p class="mt-1 text-xs leading-[17px] text-text-body">
                    标记时间：{{ formatDate(task.transferredAt) }}
                  </p>
                </div>
                <!-- 链下待发放（接包人只读） -->
                <div
                  v-else-if="isDbPointsMode && !task.transferredAt"
                  class="rounded-[10px] border border-warning/25 bg-warning-soft px-3.5 py-3"
                  data-testid="db-points-pending-detail"
                >
                  <p class="flex items-center gap-1.5 text-[13px] font-semibold text-warning">
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                    </svg>
                    待发放
                  </p>
                  <p class="mt-1 text-xs leading-[17px] text-text-body">
                    预期：{{ taskRewardDisplay }} {{ taskRewardSymbol }}
                  </p>
                </div>
                <!-- 链上待转账 -->
                <div v-else-if="!isDbPointsMode" class="rounded-[10px] border border-warning/25 bg-warning-soft px-3.5 py-3">
                  <p class="flex items-center gap-1.5 text-[13px] font-semibold text-warning">
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                    </svg>
                    待转账
                  </p>
                  <p class="mt-1 text-xs leading-[17px] text-text-body">
                    预期金额：{{ taskRewardDisplay }} {{ taskRewardSymbol }}
                  </p>
                </div>
              </div>

              <!-- 已驳回状态 -->
              <button
                v-if="task.status === 'rejected'"
                type="button"
                class="mt-0 inline-flex h-10 w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-lg border border-border bg-input-bg px-4 text-[13.5px] font-semibold text-text-placeholder"
                disabled
              >
                已驳回
              </button>
            </div>
          </section>

          <!-- 发布者卡片 -->
          <section class="overflow-hidden rounded-xl border border-border bg-card shadow-soft" data-testid="task-detail-creator">
            <div class="flex items-center gap-2.5 border-b border-border px-4 py-3">
              <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
                </svg>
              </span>
              <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">发布者</h2>
            </div>
            <div class="px-[18px] pb-[18px] pt-4">
              <div class="flex items-center gap-2.5">
                <span class="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-success-soft text-sm font-semibold leading-none text-success">
                  {{ (task.creator || '发').slice(0, 1) }}
                </span>
                <div class="min-w-0">
                  <div class="truncate text-[13.5px] font-semibold leading-[19px] text-text-title">{{ task.creator || '发布者' }}</div>
                  <div class="mt-px text-xs leading-[17px] text-text-placeholder">发布于 {{ formatDate(task.createdAt) }}</div>
                </div>
              </div>
              <div class="mt-3.5 flex flex-col gap-2 border-t border-border pt-3">
                <div class="flex items-center gap-1.5 text-[12.5px] text-text-body">
                  <svg class="h-3.5 w-3.5 shrink-0 text-text-placeholder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008Zm0 3h.008v.008h-.008v-.008Zm0 3h.008v.008h-.008v-.008Z" />
                  </svg>
                  <span>发布社区：<b class="font-semibold text-text-title">{{ task.communityName || '未知社区' }}</b></span>
                </div>
                <div v-if="assignedUsers.length > 0" class="flex items-start gap-1.5 text-[12.5px] text-text-body">
                  <svg class="mt-0.5 h-3.5 w-3.5 shrink-0 text-text-placeholder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
                  </svg>
                  <span>指定参与人员：<b class="font-semibold text-text-title">{{ assignedNames }}</b></span>
                </div>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </template>

    <!-- 凭证图片/文件预览弹层 -->
    <Teleport to="body">
      <div
        v-if="proofPreviewUrl"
        class="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
        @click.self="proofPreviewUrl = null"
      >
        <div class="relative max-h-[90vh] max-w-[90vw] overflow-hidden rounded-2xl bg-card shadow-soft">
          <img
            v-if="proofPreviewUrl"
            :src="proofPreviewUrl"
            alt="预览"
            class="h-auto max-h-[85vh] w-auto max-w-full object-contain"
            @click.stop
          />
          <button
            type="button"
            class="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70"
            aria-label="关闭"
            @click="proofPreviewUrl = null"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { getTaskById, claimTask, getApiBaseUrl, markTransferCompleted, unmarkTransferCompleted, buildSemiTransferUrl, getWalletAddressByUserId, getFinalReward, getTaskTransactions, getCommunityById } from '~/utils/api'
import { useUserStore } from '~/stores/user'
import { getTaskRewardSymbol, weiToToken, formatTaskRewardDisplay } from '~/utils/display'
import { parseBeijingTime, getCurrentBeijingDate, formatBeijingTime } from '~/utils/time'
import { withdrawTask, deleteTask, withdrawSubmission } from '~/utils/api'

// 获取路由参数
const route = useRoute()
const router = useRouter()
const taskId = route.params.id as string  // UUID是字符串，不需要parseInt
const toast = useToast()
const loading = ref(false)
const claimError = ref<string | null>(null)
const userStore = useUserStore()
const taskRewardSymbol = ref('积分') // 任务奖励的积分符号
const isTransferring = ref(false)
const isMarkingTransfer = ref(false)
const proofPreviewUrl = ref<string | null>(null)
const chainTransactions = ref<any[]>([])
const loadingTransactions = ref(false)

// 当前查看的参与者ID（用于多人任务导航）

// 任务数据
const task = ref<any>({
  id: taskId,
  title: '',
  description: '',
  reward: 0,
  status: 'unclaimed',
  deadline: '',
  submitDeadline: '',
  startDate: '',
  creator: '',
  creatorId: '',  // 改为空字符串，因为creatorId是UUID (string)
  submissionInstructions: '',
  proofConfig: null,
  proof: null as string | null, // 当前查看的参与者的凭证
  updates: [],
  participantLimit: null as number | null,
  participantsList: [] as any[]
})

// 当前查看的参与者任务ID（用于多人任务切换）
const currentParticipantId = ref<string>(taskId)

// 权限检查：判断当前用户是否是任务创建者
const canReview = computed(() => {
  return userStore.user?.id === task.value.creatorId
})

const isDbPointsMode = computed(() => {
  const t: any = task.value
  const mode = t?.pointsMode || t?.taskInfo?.pointsMode
  if (mode === 'db') return true
  if (mode === 'chain') return false
  return String(t?.currency || '').toUpperCase() === 'PTS'
})

const isRangeReward = computed(() => {
  const t: any = task.value
  return (t?.rewardMode || t?.taskInfo?.rewardMode) === 'range'
})
const taskRewardMin = computed(() => {
  const t: any = task.value
  const v = t?.rewardMin ?? t?.taskInfo?.rewardMin
  return v != null ? Number(v) : null
})
const taskRewardMax = computed(() => {
  const t: any = task.value
  const v = t?.rewardMax ?? t?.taskInfo?.rewardMax
  return v != null ? Number(v) : null
})
const taskRewardDisplay = computed(() => formatTaskRewardDisplay(task.value))

const rewardCapLabel = computed(() => (isRangeReward.value && !task.value.transferredAt ? '积分区间' : '固定奖励'))
const rewardNote = computed(() => (isRangeReward.value && !task.value.transferredAt
  ? '审核发放时在区间内确定最终积分'
  : '任务审核通过后按结算类型发放'))

const proofRequirementCount = computed(() => {
  const c: any = task.value.proofConfig
  if (!c) return 0
  return (c.photo?.enabled ? 1 : 0) + (c.gps?.enabled ? 1 : 0) + (c.description?.enabled ? 1 : 0)
})

const claimedCount = computed(() => {
  if (task.value.participantLimit && task.value.participantLimit > 1) {
    return claimedParticipantsCount.value
  }
  return task.value.claimerId ? 1 : 0
})

const participantCountLabel = computed(() => {
  const limit = task.value.participantLimit
  const claimed = claimedCount.value
  if (limit && limit > 1) return `最多 ${limit} 人（已领取 ${claimed} 人）`
  if (limit === 1) return `1 人（已领取 ${claimed} 人）`
  return `不限人数（已领取 ${claimed} 人）`
})

const formatGpsAccuracy = (accuracy: string) => {
  const map: Record<string, string> = { high: '高精度', medium: '中等精度', low: '低精度' }
  return map[accuracy] || accuracy
}

const daysUntil = (dateString: string | undefined | null): number | null => {
  if (!dateString) return null
  const target = parseBeijingTime(dateString)
  if (!target) return null
  return Math.ceil((target.getTime() - getCurrentBeijingDate().getTime()) / 86400000)
}

const formatDeadlineHint = (dateString: string | undefined | null, kind: 'claim' | 'submit'): string => {
  if (!dateString) return '未设置'
  const target = parseBeijingTime(dateString)
  if (!target) return '未设置'
  const diff = target.getTime() - getCurrentBeijingDate().getTime()
  const label = kind === 'claim' ? '截止领取' : '截止提交'
  if (diff <= 0) return kind === 'claim' ? '已截止领取' : '已截止提交'
  const days = Math.ceil(diff / 86400000)
  if (days <= 1) return `今天${label}`
  return `${days} 天后${label}`
}

const startDateHint = computed(() => {
  if (!task.value.startDate) return '已开始'
  const start = parseBeijingTime(task.value.startDate)
  if (!start) return '已开始'
  const diff = start.getTime() - getCurrentBeijingDate().getTime()
  if (diff <= 0) return '已开始，可正常领取'
  const days = Math.ceil(diff / 86400000)
  return days <= 1 ? '即将开始' : `${days} 天后开始`
})

const formatShortDate = (dateString: string | undefined | null) => {
  if (!dateString) return '未设置'
  return formatDate(dateString).replace(/^\d{4}年/, '')
}

const getParticipantStatusInfo = (participant: any): { text: string; tone: string; icon: string } => {
  if (!participant?.claimerId) {
    return { text: '未领取', tone: 'text-text-placeholder', icon: 'plus' }
  }
  const st = participant.status || ''
  if (st === 'completed') return { text: '已完成', tone: 'text-success', icon: 'check' }
  if (st === 'rejected') return { text: '已终止', tone: 'text-destructive', icon: 'x' }
  if (st === 'under_review') return { text: '审核中', tone: 'text-warning', icon: 'clock' }
  if (st === 'submitted' || participant.submittedAt) return { text: '已提交', tone: 'text-warning', icon: 'clock' }
  return { text: '待提交', tone: 'text-primary', icon: 'upload' }
}

const participantAvatarClass = (participant: any, index: number) => {
  if (!participant?.claimerId) return 'bg-input-bg text-text-placeholder ring-1 ring-inset ring-border'
  if (participant.status === 'completed') return 'bg-success-soft text-success'
  const palette = ['bg-success-soft text-success', 'bg-[#F1EEFF] text-[#5B3FC4]', 'bg-primary-soft text-primary']
  return palette[index % palette.length]
}

const assignedUsers = computed(() => {
  const ids: string[] = Array.isArray(task.value.assignedUserIds) ? task.value.assignedUserIds : []
  return ids.map((id) => {
    const name = getUserName(id) || '未知用户'
    const claimed = (task.value.participantsList || []).some((p: any) => p.claimerId === id && p.claimedAt)
      || task.value.claimerId === id
    return { id, name, claimed }
  })
})

const assignedNames = computed(() => assignedUsers.value.map((u) => u.name).join('、'))

const proofContent = computed(() => {
  const proof = task.value.proof
  if (!proof || typeof proof !== 'string') {
    return { description: '', files: [] as any[], gps: null as any, hasRealContent: false }
  }
  if (proof.trim().startsWith('{')) {
    return parsedProofContent(proof)
  }
  return { description: proof, files: [] as any[], gps: null as any, hasRealContent: true }
})

const buildGpsMapUrl = (gps: any) => {
  const lat = gps?.latitude || gps?.lat
  const lng = gps?.longitude || gps?.lng
  return `https://uri.amap.com/marker?position=${lng},${lat}&name=任务位置`
}

const showPendingReviewStep = computed(() => task.value.status === 'submitted' || task.value.status === 'under_review')

const getTimelineBadgeText = (update: any): string => {
  if (update?.action === '创建任务' || update?.title === '任务创建') return '已完成'
  if (update?.action === '领取任务' || update?.title === '任务领取') return getStatusText(update?.status || 'claimed', task.value)
  return getStatusText(update?.status || 'completed', task.value)
}

const getTimelineBadgeClass = (update: any): string => {
  if (update?.action === '创建任务' || update?.title === '任务创建') return 'bg-success-soft text-success'
  if (update?.action === '领取任务' || update?.title === '任务领取') return 'bg-primary-soft text-primary'
  return getStatusPillClass(update?.status || 'completed')
}

const getTimelineNodeClass = (update: any): string => {
  const st = update?.status
  if (st === 'rejected') return 'bg-destructive-soft text-destructive'
  if (st === 'submitted' || st === 'under_review' || update?.isRealTime) return 'bg-warning-soft text-warning'
  if (st === 'claimed') return 'bg-primary-soft text-primary ring-[3px] ring-primary/10'
  return 'bg-success-soft text-success'
}

const getTimelineIcon = (update: any): string => {
  const st = update?.status
  if (st === 'rejected') return 'x'
  if (st === 'submitted' || st === 'under_review' || update?.isRealTime) return 'upload'
  return 'check'
}
const settleAmountInput = ref('')
const settleAmountValid = computed(() => {
  if (!isRangeReward.value) return true
  const n = parseInt(String(settleAmountInput.value), 10)
  const min = taskRewardMin.value
  const max = taskRewardMax.value
  return Number.isInteger(n) && min != null && max != null && n >= min && n <= max
})

const isChainPointsMode = computed(() => {
  const t: any = task.value
  const mode = t?.pointsMode || t?.taskInfo?.pointsMode
  if (mode === 'chain') return true
  if (mode === 'db') return false
  // 无显式模式时：PTS 视为链下，其余视为链上
  return String(t?.currency || '').toUpperCase() !== 'PTS'
})

const settlementTypeLabel = computed(() => {
  if (isDbPointsMode.value) return `社区积分（${taskRewardSymbol.value}）`
  if (isChainPointsMode.value) return '链上积分（NT · Semi）'
  return '—'
})

const hasSemiBound = computed(
  () => !!(userStore.user as any)?.semi_id || !!(userStore.user as any)?.hasSemi
)

const promptSemiRequired = (message: string) => {
  const go = window.confirm(`${message}\n\n前往设置绑定 Semi？`)
  if (go) router.push('/settings')
}

const isCreator = computed(() => {
  return userStore.user?.id === task.value.creatorId
})

const noOneClaimed = computed(() => {
  // 多人任务：一个人都没领取过
  if (task.value.participantLimit && task.value.participantLimit > 1) {
    return claimedParticipantsCount.value === 0
  }
  // 单人任务：未领取
  return !task.value.claimerId
})

const canCreatorWithdraw = computed(() => isCreator.value && noOneClaimed.value)
const canCreatorDelete = computed(() => isCreator.value && noOneClaimed.value)

// 权限检查：判断当前用户是否是任务领取者
const isClaimer = computed(() => {
  return userStore.user?.id === task.value.claimerId
})

// 提交截止是否已过（与撤回/再提交校验一致，不受 submitted 状态豁免影响）
const isSubmitDeadlinePassed = computed(() => {
  if (!task.value.submitDeadline) return false
  const submitDeadline = parseBeijingTime(task.value.submitDeadline)
  if (!submitDeadline) return false
  const now = getCurrentBeijingDate()
  return now.getTime() > submitDeadline.getTime()
})

const canWithdrawSubmission = computed(() => {
  return isClaimer.value && task.value.status === 'submitted' && !isSubmitDeadlinePassed.value
})

// 获取用户名（用于显示预留用户）
const getUserName = (userId: string) => {
  // 从assignedUserNames中获取
  if (task.value.assignedUserNames && task.value.assignedUserNames[userId]) {
    return task.value.assignedUserNames[userId]
  }
  return null
}

// 计算已领取的参与者数量
const claimedParticipantsCount = computed(() => {
  if (!task.value.participantsList || task.value.participantsList.length === 0) {
    return 0
  }
  return task.value.participantsList.filter((p: any) => p.claimerId && p.claimedAt).length
})

// 检查创建者是否已领取
const isCreatorClaimed = computed(() => {
  if (!task.value.participantsList || task.value.participantsList.length === 0) {
    return false
  }
  return task.value.participantsList.some(
    (p: any) => p.claimerId === task.value.creatorId && p.claimedAt
  )
})

// 获取创建者自己的任务行ID
const creatorTaskId = computed(() => {
  if (!task.value.participantsList || task.value.participantsList.length === 0) {
    return null
  }
  const creatorTask = task.value.participantsList.find(
    (p: any) => p.claimerId === task.value.creatorId
  )
  return creatorTask?.id || null
})

// 获取参与者显示名称（支持指定用户未领取时显示用户名）
const getParticipantDisplayName = (participant: any, index: number) => {
  // 如果已领取，显示领取者名称
  if (participant.claimerId && participant.name && participant.name !== '未领取') {
    return participant.name
  }
  
  // 如果未领取，检查是否是指定用户
  if (task.value.assignedUserIds && task.value.assignedUserIds.length > 0) {
    // 尝试从 assignedUserIds 中找到对应的用户
    // 注意：这里需要根据 participantIndex 或 index 来匹配
    // 由于后端返回的 participantsList 是按 participant_index 排序的
    // 我们可以通过索引来匹配 assignedUserIds
    if (task.value.assignedUserIds[index]) {
      const assignedUserId = task.value.assignedUserIds[index]
      const userName = getUserName(assignedUserId)
      if (userName) {
        return userName // 显示指定用户的名称（灰色）
      }
    }
  }
  
  // 默认显示"未领取"
  return '未领取'
}

// 检查是否是指定用户但未领取（用于灰色标记）
const isAssignedUserUnclaimed = (claimerId: string | null, index: number) => {
  // 如果已领取，不是灰色
  if (claimerId) {
    return false
  }
  
  // 如果未领取，检查是否是指定用户
  if (task.value.assignedUserIds && task.value.assignedUserIds.length > 0) {
    if (task.value.assignedUserIds[index]) {
      return true // 是指定用户但未领取，显示灰色
    }
  }
  
  return false
}

// 检查任务是否可以领取（多人任务：检查是否还有未领取的位置）
// 判断逻辑顺序（按优先级）：
// 1. 任务是否已开始
// 2. 任务是否已过期（领取截止日期）
// 3. 任务是否已截止（提交截止日期）
// 4. 是否指定了参与人员（如果指定了，只有指定用户才能领取）
// 5. 用户是否已经领取过（多人任务）
// 6. 是否还有未领取的位置（多人任务）或是否已被领取（单人任务）
const canClaim = computed(() => {
  // 1. 检查任务是否已开始
  if (!isTaskStarted.value) {
    return false
  }
  
  // 2. 检查任务是否已过期（领取截止日期）
  if (isTaskExpired.value) {
    return false
  }
  
  // 3. 检查任务是否已截止（提交截止日期）- 如果过了提交截止日期，不能再领取
  if (isTaskOverdue.value) {
    return false
  }
  
  // 4. 检查是否指定了参与人员（支持多个用户）
  // 对于多人任务：如果指定的人数少于总人数，未指定的席位任何人都可以领取
  if (task.value.assignedUserIds && task.value.assignedUserIds.length > 0) {
    // 如果是多人任务，检查是否所有席位都被指定
    if (task.value.participantLimit && task.value.participantLimit > 1) {
      // 如果所有席位都被指定，只有指定的用户才能领取
      if (task.value.assignedUserIds.length >= task.value.participantLimit) {
        if (!userStore.user?.id || !task.value.assignedUserIds.includes(userStore.user.id)) {
          return false
        }
      }
      // 如果还有未指定的席位，任何人都可以领取（包括指定的用户）
    } else {
      // 单人任务：如果指定了用户，只有该用户才能领取
      if (!userStore.user?.id || !task.value.assignedUserIds.includes(userStore.user.id)) {
        return false
      }
    }
  } else if (task.value.assignedUserId) {
    // 向后兼容：单个assignedUserId
    // 对于多人任务，如果只有一个用户被指定，其他席位仍然可以领取
    if (task.value.participantLimit && task.value.participantLimit > 1) {
      // 多人任务：如果指定了用户，该用户可以领取，其他人也可以领取未指定的席位
      // 这里不阻止，让后续逻辑判断
    } else {
      // 单人任务：如果指定了用户，只有该用户才能领取
      if (task.value.assignedUserId !== userStore.user?.id) {
        return false
      }
    }
  }
  
  // 5. 如果是多人任务
  if (task.value.participantLimit && task.value.participantLimit > 1) {
    // 5.1 检查当前用户是否已经领取过（允许创建者领取自己的任务）
    if (task.value.participantsList && task.value.participantsList.length > 0) {
      const userClaimed = task.value.participantsList.some(
        (p: any) => p.claimerId === userStore.user?.id && p.claimedAt
      )
      if (userClaimed) {
        return false // 用户已经领取过
      }
    }
    
    // 5.2 检查是否还有未领取的位置
    const claimedCount = task.value.participantsList?.filter(
      (p: any) => p.claimerId && p.claimedAt
    ).length || 0
    
    return claimedCount < task.value.participantLimit
  } else {
    // 6. 单人任务：检查是否已被领取
    return !task.value.claimerId
  }
})

// 检查是否应该显示"已指定给其他用户"的提示
const shouldShowAssignedToOthersMessage = computed(() => {
  // 如果用户可以领取，不显示这个提示
  if (canClaim.value) {
    return false
  }
  
  // 如果用户已经领取了，不显示这个提示（因为已经有其他状态显示）
  if (task.value.claimerId === userStore.user?.id) {
    return false
  }
  
  // 检查是否所有席位都被指定
  if (task.value.assignedUserIds && task.value.assignedUserIds.length > 0) {
    // 如果是多人任务
    if (task.value.participantLimit && task.value.participantLimit > 1) {
      // 如果所有席位都被指定，且用户不在指定列表中，显示提示
      if (task.value.assignedUserIds.length >= task.value.participantLimit) {
        if (!userStore.user?.id || !task.value.assignedUserIds.includes(userStore.user.id)) {
          return true
        }
      }
      // 如果还有未指定的席位，不显示这个提示
    } else {
      // 单人任务：如果指定了用户，且用户不在指定列表中，显示提示
      if (!userStore.user?.id || !task.value.assignedUserIds.includes(userStore.user.id)) {
        return true
      }
    }
  } else if (task.value.assignedUserId) {
    // 向后兼容：单个assignedUserId
    // 如果是多人任务，且只有一个用户被指定，不显示这个提示（因为还有未指定的席位）
    if (task.value.participantLimit && task.value.participantLimit > 1) {
      return false
    } else {
      // 单人任务：如果指定了其他用户，显示提示
      if (task.value.assignedUserId !== userStore.user?.id) {
        return true
      }
    }
  }
  
  return false
})

// 检查任务是否已开始
// 统一使用 UTC+8 北京时间进行比较，不受机器时区影响
const isTaskStarted = computed(() => {
  if (!task.value.startDate) return true // 如果没有开始时间，默认认为已开始（向后兼容）
  
  // 使用统一的时间解析函数，将 YYYY-MM-DDTHH:mm 当作北京时间（UTC+8）处理
  const startDate = parseBeijingTime(task.value.startDate)
  if (!startDate) return true // 如果无法解析，默认认为已开始
  
  // 获取当前北京时间（UTC+8）
  const now = getCurrentBeijingDate()
  return now.getTime() >= startDate.getTime()
})

// 检查任务是否已过期（过了领取截止日期）
// 对于多人任务：过了领取截止日期就不能再领取
// 对于单人任务：过了领取截止日期且未领取才算过期
// 统一使用 UTC+8 北京时间进行比较，不受机器时区影响
const isTaskExpired = computed(() => {
  if (!task.value.deadline) return false // 如果没有领取截止时间，认为未过期
  
  // 使用统一的时间解析函数，将 YYYY-MM-DDTHH:mm 当作北京时间（UTC+8）处理
  const deadline = parseBeijingTime(task.value.deadline)
  if (!deadline) return false // 无效时间，认为未过期
  
  // 获取当前北京时间（UTC+8）
  const now = getCurrentBeijingDate()
  
  // 如果过了领取截止日期
  if (now.getTime() > deadline.getTime()) {
    // 多人任务：过了领取截止日期就不能再领取
    if (task.value.participantLimit && task.value.participantLimit > 1) {
      return true
    }
    // 单人任务：过了领取截止日期且未领取才算过期
    return !task.value.claimerId
  }
  
  return false
})

// 检查任务是否已截止（过了提交截止日期）
// 如果过了提交截止日期，不能再领取新任务
// 统一使用 UTC+8 北京时间进行比较，不受机器时区影响
const isTaskOverdue = computed(() => {
  // 优先使用提交截止日期
  const submitDeadline = task.value.submitDeadline || task.value.deadline
  if (!submitDeadline) return false // 如果没有提交截止时间，认为未截止
  
  // 使用统一的时间解析函数，将 YYYY-MM-DDTHH:mm 当作北京时间（UTC+8）处理
  const deadline = parseBeijingTime(submitDeadline)
  if (!deadline) return false // 无效时间，认为未截止
  
  // 获取当前北京时间（UTC+8）
  const now = getCurrentBeijingDate()
  
  // 如果过了提交截止日期，不能再领取
  return now.getTime() > deadline.getTime()
})

// 检查任务是否已截止（用于已领取任务的提交按钮）
// 过了提交截止日期且已领取但未提交的任务才算已截止
// 统一使用 UTC+8 北京时间进行比较，不受机器时区影响
const isTaskSubmissionOverdue = computed(() => {
  if (!task.value.submitDeadline) return false // 如果没有提交截止时间，认为未截止
  
  // 使用统一的时间解析函数，将 YYYY-MM-DDTHH:mm 当作北京时间（UTC+8）处理
  const submitDeadline = parseBeijingTime(task.value.submitDeadline)
  if (!submitDeadline) return false // 无效时间，认为未截止
  
  // 获取当前北京时间（UTC+8）
  const now = getCurrentBeijingDate()
  
  // 过了提交截止日期且已领取但未提交的任务才算已截止
  return now.getTime() > submitDeadline.getTime() && !!task.value.claimerId && task.value.status !== 'completed' && task.value.status !== 'submitted' && task.value.status !== 'under_review'
})

// 状态类型
type TaskStatus = 'unclaimed' | 'claimed' | 'unsubmit' | 'submitted' | 'under_review' | 'completed' | 'rejected'

// 状态文本（统一的状态文本映射）
const getStatusText = (status: string, task?: any): string => {
  const statusMap: Record<string, string> = {
    'unclaimed': '未领取',
    'claimed': '已领取',
    'unsubmit': '待提交',
    'submitted': '已提交',
    'completed': '已完成',
    'under_review': '审核中',
    'rejected': '已终止'
  }
  return statusMap[status] || '未知'
}

// 状态样式类（用于时间线）
const getStatusClass = (status: string): string => {
  const statusClassMap: Record<string, string> = {
    'completed': 'bg-success/10 text-success',
    'unsubmit': 'bg-primary/10 text-primary',
    'claimed': 'bg-primary/10 text-primary',
    'under_review': 'bg-warning/10 text-warning',
    'rejected': 'bg-destructive/10 text-destructive'
  }
  return statusClassMap[status] || 'bg-muted/10 text-muted-foreground'
}

// 状态徽章样式类（浅色底 + 深色文字胶囊）
const getStatusPillClass = (status: string): string => {
  const statusClassMap: Record<string, string> = {
    'unclaimed': 'bg-success-soft text-success',
    'unsubmit': 'bg-primary-soft text-primary',
    'claimed': 'bg-primary-soft text-primary',
    'submitted': 'bg-warning-soft text-warning',
    'completed': 'bg-success-soft text-success',
    'under_review': 'bg-warning-soft text-warning',
    'rejected': 'bg-destructive-soft text-destructive'
  }
  return statusClassMap[status] || 'bg-input-bg text-text-body ring-1 ring-inset ring-border'
}

// 格式化日期
// 统一使用 UTC+8 北京时间显示，不受机器时区影响
const formatDate = (dateString: string | undefined) => {
  if (!dateString) return '未设置'
  
  // 使用统一的时间格式化函数
  const beijingTimeStr = formatBeijingTime(dateString)
  if (!beijingTimeStr) return '未设置'
  
  // 解析为 Date 对象用于格式化显示
  const date = parseBeijingTime(beijingTimeStr)
  if (!date || isNaN(date.getTime())) {
    return '未设置'
  }
  
  // 加上 8 小时得到北京时间用于显示
  const beijingDate = new Date(date.getTime() + 8 * 60 * 60 * 1000)
  
  // 使用 UTC 方法读取（因为已经手动偏移了 8 小时）
  const year = beijingDate.getUTCFullYear()
  const month = beijingDate.getUTCMonth()
  const day = beijingDate.getUTCDate()
  const hour = beijingDate.getUTCHours()
  const minute = beijingDate.getUTCMinutes()
  
  // 格式化显示
  const monthNames = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
  return `${year}年${monthNames[month]}${day}日 ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

// 检查是否有任何证明配置
const hasAnyProofConfig = (proofConfig: any) => {
  if (!proofConfig) return false
  return (
    (proofConfig.photo?.enabled) ||
    (proofConfig.gps?.enabled) ||
    (proofConfig.description?.enabled)
  )
}

// 解析凭证内容（支持 JSON 和纯文本格式）
const parseProof = (proof: string) => {
  if (!proof) return { description: '', files: [], gps: null }
  
  try {
    if (proof.trim().startsWith('{')) {
      const parsed = JSON.parse(proof)
      return {
        description: parsed.description || '',
        files: parsed.files || [],
        gps: parsed.gps || (parsed.latitude && parsed.longitude ? { latitude: parsed.latitude, longitude: parsed.longitude } : null)
      }
    }
  } catch (e) {
    // 如果不是 JSON，返回纯文本
  }
  
  return {
    description: proof,
    files: [],
    gps: null
  }
}

// 判断是否为图片文件（按 URL 或 name 后缀）
const isImageFile = (file: { name?: string; url?: string }) => {
  const ext = (file.name || file.url || '').split('.').pop()?.toLowerCase() || ''
  return ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'].includes(ext)
}
const openProofPreview = (file: { url?: string }) => {
  if (file?.url) proofPreviewUrl.value = file.url
}

// 解析并判断是否为「真实提交内容」（过滤掉仅默认「任务完成」、无文件无位置的情况）
const parsedProofContent = (proof: string) => {
  const base = parseProof(proof)
  const hasFiles = !!(base.files && base.files.length > 0)
  const hasGps = !!base.gps
  const desc = (base.description || '').trim()
  const isDefaultOnly = desc === '任务完成' && !hasFiles && !hasGps
  return {
    ...base,
    hasRealContent: !isDefaultOnly && (!!desc || hasFiles || hasGps),
    description: isDefaultOnly ? '' : desc
  }
}

// 生成进度时间线
// 优先使用任务的时间线字段（timeline），如果不存在则根据任务状态生成
const updateTimeline = () => {
  // 如果任务有 timeline 字段，直接使用（这是后端维护的仅追加写入的时间线）
  if (task.value.timeline && Array.isArray(task.value.timeline) && task.value.timeline.length > 0) {
    console.log('[UPDATE TIMELINE] 使用数据库时间线:', {
      taskId: task.value.id,
      claimerId: task.value.claimerId,
      timelineLength: task.value.timeline.length,
      timeline: task.value.timeline
    })
    
    // 按时间戳排序，确保时间线按时间顺序显示
    const sortedTimeline = [...task.value.timeline].sort((a: any, b: any) => {
      const timeA = new Date(a.timestamp || a.created_at || 0).getTime()
      const timeB = new Date(b.timestamp || b.created_at || 0).getTime()
      return timeA - timeB
    })
    // 合并连续重复项（同一 status + 同一 action），避免多次点击审核导致多条「审核通过」重复显示
    const dedupedTimeline = sortedTimeline.filter((item: any, i: number) => {
      const prev = sortedTimeline[i - 1]
      if (!prev) return true
      const same = (prev.status === item.status) && (String(prev.action || '').trim() === String(item.action || '').trim())
      return !same
    })

    task.value.updates = dedupedTimeline.map((statusItem: any, index: number) => {
      // 处理字段名称兼容性
      const actorName = statusItem.actorName || statusItem.actor_name || ''
      const action = statusItem.action || ''
      const reason = statusItem.reason || statusItem.reject_reason || ''
      const timestamp = statusItem.timestamp || statusItem.created_at || new Date().toISOString()
      
      // 根据状态值生成显示文本
      let title = ''
      let description = ''
      let status = statusItem.status || 'completed'
      
      // 根据状态和操作生成显示文本
      switch (statusItem.status) {
        case 'unclaimed':
          title = action || (index === 0 ? '任务创建' : '任务状态')
          description = action === '创建任务' 
            ? `任务已创建，等待领取${actorName ? `（创建者：${actorName}）` : ''}`
            : action === '重新发布'
            ? `任务已重新发布，等待领取${actorName ? `（操作者：${actorName}）` : ''}${reason ? `，原因：${reason}` : ''}`
            : '任务未领取'
          break
        case 'claimed':
          title = action || '任务领取'
          description = action === '领取任务'
            ? `任务已被${actorName || '参与者'}领取`
            : `任务状态：已领取${actorName ? `（操作者：${actorName}）` : ''}`
          break
        case 'unsubmit':
          title = action || '任务状态'
          description = action === '领取任务'
            ? `任务已被${actorName || '参与者'}领取，等待提交`
            : action === '重新提交'
            ? `任务已重新提交，等待提交凭证${actorName ? `（操作者：${actorName}）` : ''}${reason ? `，原因：${reason}` : ''}`
            : action === '撤回提交'
            ? `${actorName || '参与者'}撤回了提交，可继续编辑后重新提交`
            : action === '审核驳回'
            ? `审核未通过，需要重新提交任务${actorName ? `（审核者：${actorName}）` : ''}${reason ? `，驳回原因：${reason}` : ''}`
            : '任务待提交'
          if (action === '审核驳回') title = '审核驳回'
          if (action === '撤回提交') title = '撤回提交'
          break
        case 'submitted':
          title = action || '凭证提交'
          description = `任务完成凭证已提交，等待审核${actorName ? `（提交者：${actorName}）` : ''}`
          break
        case 'under_review':
          title = action || '凭证提交'
          description = `任务完成凭证已提交，等待审核${actorName ? `（提交者：${actorName}）` : ''}`
          break
        case 'completed':
          title = action || '审核通过'
          description = `任务审核通过，奖励已发放${actorName ? `（审核者：${actorName}）` : ''}${reason ? `，审核意见：${reason}` : ''}`
          break
        case 'resubmit':
          title = action || '审核驳回'
          description = `审核未通过，需要重新提交${actorName ? `（审核者：${actorName}）` : ''}${reason ? `，驳回原因：${reason}` : ''}`
          status = 'unsubmit' // 显示为待提交状态
          break
        case 'reclaim':
          title = action || '审核驳回'
          description = `审核未通过，需要重新领取任务${actorName ? `（审核者：${actorName}）` : ''}${reason ? `，驳回原因：${reason}` : ''}`
          status = 'unclaimed' // 显示为未领取状态
          break
        case 'rejected':
          title = action || '审核驳回'
          description = `任务审核未通过，已驳回${actorName ? `（审核者：${actorName}）` : ''}${reason ? `，驳回原因：${reason}` : ''}`
          // 确保驳回状态在时间线中正确显示
          status = 'rejected'
          break
        default:
          title = action || '状态更新'
          description = reason || '状态已更新'
      }
      
      return {
        id: `${index}-${statusItem.status}-${timestamp}`,
        title,
        description,
        timestamp,
        status,
        actorName,
        action,
        reason
      }
    })
    console.log('Generated updates from timeline:', task.value.updates)
    return
  }
  
  console.log('No timeline found, generating from task status')
  
  // 如果没有 timeline 字段，根据任务状态生成（向后兼容）
  const updates: any[] = []
  
  // 任务创建
  updates.push({
    id: '1',
    title: '任务创建',
    description: '任务已创建，等待领取',
    timestamp: task.value.createdAt || new Date().toISOString(),
    status: 'completed'
  })
  
  // 任务领取（只显示当前任务行的领取信息，不使用 participantsList 避免混合多个参与者的时间线）
  if (['claimed', 'unsubmit', 'submitted', 'under_review', 'completed'].includes(task.value.status) && task.value.claimerId) {
    updates.push({
      id: '2',
      title: '任务领取',
      description: `任务已被${task.value.claimerName || '参与者'}领取`,
      timestamp: task.value.claimedAt || new Date().toISOString(),
      status: 'completed'
    })
  }
  
  // 凭证提交（只显示当前任务行的提交信息，不使用 participantsList 避免混合多个参与者的时间线）
  if (['submitted', 'under_review', 'completed'].includes(task.value.status) && task.value.submittedAt) {
    updates.push({
      id: '3',
      title: '凭证提交',
      description: '任务完成凭证已提交，等待审核',
      timestamp: task.value.submittedAt || new Date().toISOString(),
      status: 'completed'
    })
  }
  
  // 审核结果
  if (task.value.status === 'completed') {
    updates.push({
      id: '4',
      title: '审核通过',
      description: '任务审核通过，奖励已发放',
      timestamp: task.value.completedAt || new Date().toISOString(),
      status: 'completed'
    })
  } else if (task.value.status === 'rejected') {
    // 根据 rejectOption 显示不同的文本
    const rejectOption = (task.value as any).rejectOption
    if (rejectOption === 'rejected') {
    updates.push({
        id: '4',
        title: '审核驳回',
        description: '任务审核未通过，已驳回',
        timestamp: task.value.updatedAt || new Date().toISOString(),
        status: 'rejected'
      })
    } else if (rejectOption === 'resubmit') {
      const rejectReason = (task.value as any).rejectReason || ''
      updates.push({
        id: '4',
        title: '审核驳回',
        description: `审核未通过，需要重新提交任务${rejectReason ? `，驳回原因：${rejectReason}` : ''}`,
        timestamp: task.value.updatedAt || new Date().toISOString(),
        status: 'unsubmit'
      })
    } else if (rejectOption === 'reclaim') {
      const rejectReason = (task.value as any).rejectReason || ''
      updates.push({
        id: '4',
        title: '审核驳回',
        description: `审核未通过，需要重新领取任务${rejectReason ? `，驳回原因：${rejectReason}` : ''}`,
        timestamp: task.value.updatedAt || new Date().toISOString(),
        status: 'unclaimed'
      })
    } else {
      // 默认情况
      const rejectReason = (task.value as any).rejectReason || ''
      updates.push({
        id: '4',
        title: '审核驳回',
        description: `任务审核未通过，已驳回${rejectReason ? `，驳回原因：${rejectReason}` : ''}`,
        timestamp: task.value.updatedAt || new Date().toISOString(),
        status: 'rejected'
      })
    }
  }
  
  // 如果任务正在进行中，添加实时更新标记
  if (task.value.status === 'claimed' || task.value.status === 'unsubmit') {
    updates.push({
      id: Date.now().toString(),
      title: '任务进行中',
      description: '任务正在进行中，等待提交...',
      timestamp: new Date().toISOString(),
      status: 'unsubmit',
      isRealTime: true
    })
  }
  
  task.value.updates = updates
}

// 加载任务详情
const loadTask = async () => {
  loading.value = true
  claimError.value = null // 清除之前的错误消息
  try {
    const baseUrl = getApiBaseUrl()
    // 第一次加载使用缓存，后续加载不使用缓存以确保数据最新
    const taskData = await getTaskById(taskId, baseUrl, true, 5000)
    if (!taskData) {
      toast.add({
        title: '任务不存在',
        description: '无法找到该任务',
        color: 'red'
      })
      router.push('/tasks')
      return
    }
    
    // 处理多人任务：确定要显示的任务行
    let currentTaskData = taskData
    let targetTaskId = taskId
    
    // 如果是多人任务（participantLimit > 1）
    if (taskData.participantLimit && taskData.participantLimit > 1 && taskData.participantsList && taskData.participantsList.length > 0) {
      // 判断用户角色
      if (userStore.user?.id === taskData.creatorId) {
        // 创建者：如果已领取，默认显示自己的任务行；否则显示第一个已领取的任务行
        if (creatorTaskId.value) {
          // 创建者已领取，显示自己的任务行
          targetTaskId = creatorTaskId.value
          const creatorTask = taskData.participantsList.find((p: any) => p.id === creatorTaskId.value)
          if (creatorTask) {
            // 需要重新获取创建者任务行的完整数据（包括时间线）
            currentTaskData = await getTaskById(creatorTaskId.value, baseUrl, true, 5000) || taskData
          }
        } else {
          // 创建者未领取，显示第一个已领取的任务行，或第一个任务行
          const firstClaimed = taskData.participantsList.find((p: any) => p.claimerId && p.claimedAt) || taskData.participantsList[0]
          if (firstClaimed && firstClaimed.id) {
            targetTaskId = firstClaimed.id
            currentTaskData = await getTaskById(firstClaimed.id, baseUrl, true, 5000) || taskData
          }
        }
        currentParticipantId.value = targetTaskId
      } else {
        // 非创建者：显示自己领取的任务行
        const myTask = taskData.participantsList.find((p: any) => p.claimerId === userStore.user?.id)
        if (myTask && myTask.id) {
          targetTaskId = myTask.id
          currentTaskData = await getTaskById(myTask.id, baseUrl, true, 5000) || taskData
          currentParticipantId.value = myTask.id
        } else {
          // 未领取，显示第一个未领取的任务行
          const firstUnclaimed = taskData.participantsList.find((p: any) => !p.claimerId) || taskData.participantsList[0]
          if (firstUnclaimed && firstUnclaimed.id) {
            targetTaskId = firstUnclaimed.id
            currentTaskData = await getTaskById(firstUnclaimed.id, baseUrl, true, 5000) || taskData
          }
          currentParticipantId.value = targetTaskId
        }
      }
    } else {
      // 单人任务
      currentParticipantId.value = taskId
    }
    
    // 构建 assignedUserNames 映射（从 participantsList 中获取，或从 assignedUserIds 中获取）
    let assignedUserNames: Record<string, string> = {}
    if (taskData.assignedUserIds && taskData.assignedUserIds.length > 0) {
      // 如果后端返回了 assignedUserNames，直接使用
      if (taskData.assignedUserNames && typeof taskData.assignedUserNames === 'object') {
        assignedUserNames = taskData.assignedUserNames
      } else {
        // 否则从 participantsList 中构建
        taskData.assignedUserIds.forEach((userId: string, index: number) => {
          // 先从 participantsList 中查找（如果已领取）
          if (taskData.participantsList && taskData.participantsList.length > index) {
            const participant = taskData.participantsList[index]
            if (participant && participant.claimerId === userId && participant.name && participant.name !== '未领取') {
              assignedUserNames[userId] = participant.name
              return
            }
          }
          // 如果 participantsList 中没有，标记为未知用户
          assignedUserNames[userId] = '未知用户'
        })
      }
    }
    
    // 转换API数据为页面需要的格式
    task.value = {
      id: currentTaskData.id,
      title: currentTaskData.title || taskData.title,
      description: currentTaskData.description || taskData.description,
      reward: currentTaskData.reward || taskData.reward,
      status: currentTaskData.status || taskData.status,
      deadline: currentTaskData.deadline || taskData.deadline || currentTaskData.createdAt, // 领取截止日期
      submitDeadline: currentTaskData.submitDeadline || taskData.submitDeadline || currentTaskData.deadline || currentTaskData.createdAt, // 提交截止日期
      startDate: currentTaskData.startDate || taskData.startDate, // 任务领取时间
      isClaimed: !!currentTaskData.claimerId, // 是否已领取（通过 claimerId 判断）
      creator: currentTaskData.creatorName || taskData.creatorName || '发布者',
      creatorId: currentTaskData.creatorId || taskData.creatorId,
      claimerId: currentTaskData.claimerId || null, // 保存当前查看的领取者ID，用于权限检查
      claimerName: currentTaskData.claimerName || null, // 保存当前查看的领取者名称，用于显示
      assignedUserId: currentTaskData.assignedUserId || taskData.assignedUserId || null, // 指定参与人员ID（向后兼容）
      assignedUserIds: currentTaskData.assignedUserIds || taskData.assignedUserIds || (currentTaskData.assignedUserId ? [currentTaskData.assignedUserId] : []) || (taskData.assignedUserId ? [taskData.assignedUserId] : []), // 指定参与人员ID列表
      assignedUserNames: assignedUserNames || currentTaskData.assignedUserNames || taskData.assignedUserNames || {} as Record<string, string>,
      participantLimit: taskData.participantLimit || null, // 多人任务限制
      participantsList: taskData.participantsList || [], // 参与者列表
      submissionInstructions: currentTaskData.submissionInstructions || taskData.submissionInstructions || '',
      proofConfig: currentTaskData.proofConfig || taskData.proofConfig || null, // 获取证明配置
      proof: currentTaskData.proof || null, // 保存当前任务行的凭证（用于创建者查看）
      tags: Array.isArray(currentTaskData.tags) && currentTaskData.tags.length > 0
        ? currentTaskData.tags
        : (Array.isArray(taskData.tags) ? taskData.tags : []),
      communityName: '',
      timeline: currentTaskData.timeline || [], // 保存当前任务行的时间线数据
      updates: [],
      // 保存原始API数据字段用于时间线
      createdAt: currentTaskData.createdAt || taskData.createdAt,
      updatedAt: currentTaskData.updatedAt || taskData.updatedAt,
      claimedAt: currentTaskData.claimedAt,
      submittedAt: currentTaskData.submittedAt,
      completedAt: currentTaskData.completedAt,
      transferredAt: currentTaskData.transferredAt || undefined, // 新增：从后端数据中读取转账状态
      communityId: (currentTaskData as any).communityId || (taskData as any).communityId || (currentTaskData as any).taskInfo?.communityId || null,
      pointsMode: (currentTaskData as any).pointsMode || (taskData as any).pointsMode || (currentTaskData as any).taskInfo?.pointsMode || undefined,
      rewardMode:
        (currentTaskData as any).rewardMode ||
        (taskData as any).rewardMode ||
        (currentTaskData as any).taskInfo?.rewardMode ||
        (taskData as any).taskInfo?.rewardMode ||
        'fixed',
      rewardMin:
        (currentTaskData as any).rewardMin ??
        (taskData as any).rewardMin ??
        (currentTaskData as any).taskInfo?.rewardMin ??
        (taskData as any).taskInfo?.rewardMin ??
        null,
      rewardMax:
        (currentTaskData as any).rewardMax ??
        (taskData as any).rewardMax ??
        (currentTaskData as any).taskInfo?.rewardMax ??
        (taskData as any).taskInfo?.rewardMax ??
        null,
      taskInfo: (currentTaskData as any).taskInfo || (taskData as any).taskInfo || undefined,
      currency: (currentTaskData as any).currency || (taskData as any).currency,
    } as any
    
    // 调试：打印 assignedUserId
    console.log('[LOAD TASK] assignedUserId:', {
      currentTaskData: currentTaskData.assignedUserId,
      taskData: taskData.assignedUserId,
      final: task.value.assignedUserId,
      assignedUserIds: task.value.assignedUserIds,
      assignedUserNames: task.value.assignedUserNames,
      currentUserId: userStore.user?.id
    })
    
    // 调试：打印时间线数据
    console.log('[LOAD TASK] 时间线数据加载:', {
      taskId: task.value.id,
      currentParticipantId: currentParticipantId.value,
      timelineLength: task.value.timeline?.length || 0,
      timeline: task.value.timeline,
      claimerId: task.value.claimerId,
      claimerName: task.value.claimerName
    })
    
    // 获取任务奖励的积分符号
    taskRewardSymbol.value = await getTaskRewardSymbol(taskData)

    // 解析任务所属社区名称（页头 / 发布者卡片展示）
    const taskCommunityId = task.value.communityId
    if (taskCommunityId) {
      try {
        const community = await getCommunityById(String(taskCommunityId), baseUrl)
        task.value.communityName = community?.name || ''
      } catch (_) {
        task.value.communityName = ''
      }
    }
    
    // 生成进度时间线
    updateTimeline()

    // 如果任务已完成，加载链上转账记录
    if (task.value.status === 'completed') {
      loadChainTransactions()
    }
  } catch (error) {
    console.error('加载任务失败:', error)
    toast.add({
      title: '加载失败',
      description: '无法加载任务详情，请稍后重试',
      color: 'red'
    })
  } finally {
    loading.value = false
  }
}

// 加载链上转账记录
async function loadChainTransactions() {
  if (!task.value?.id) return
  loadingTransactions.value = true
  try {
    const baseUrl = getApiBaseUrl()
    chainTransactions.value = await getTaskTransactions(task.value.id, baseUrl)
  } catch (e) {
    console.error('加载转账记录失败:', e)
    chainTransactions.value = []
  } finally {
    loadingTransactions.value = false
  }
}

const TASK_DRAFT_KEY = 'mycoseed_task_withdraw_draft'

async function handleWithdrawTask() {
  if (!canCreatorWithdraw.value) return
  const ok = window.confirm('确认撤回？撤回后会回到编辑页，任务将从列表中移除。')
  if (!ok) return
  loading.value = true
  try {
    const baseUrl = getApiBaseUrl()
    const res = await withdrawTask(taskId, baseUrl)
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(TASK_DRAFT_KEY, JSON.stringify(res.draft || {}))
    }
    toast.add({ title: '已撤回', description: '已为你保留草稿，可继续修改后重新发布', color: 'green' })
    router.push('/tasks/create?from=withdraw')
  } catch (e: any) {
    toast.add({ title: '撤回失败', description: e?.message || '请稍后重试', color: 'red' })
  } finally {
    loading.value = false
  }
}

async function handleWithdrawSubmission() {
  if (!canWithdrawSubmission.value) return
  const ok = window.confirm('确认撤回提交？撤回后可继续编辑凭证并重新提交，审核者将暂时看不到待审记录。')
  if (!ok) return
  loading.value = true
  try {
    const baseUrl = getApiBaseUrl()
    const targetId = task.value.id || taskId
    const res = await withdrawSubmission(targetId, baseUrl)
    const { responseCache } = await import('~/utils/cache')
    responseCache.delete(`task:${targetId}`)
    toast.add({ title: '已撤回', description: res.message || '可继续编辑后重新提交', color: 'green' })
    await loadTask()
  } catch (e: any) {
    toast.add({ title: '撤回失败', description: e?.message || '请稍后重试', color: 'red' })
  } finally {
    loading.value = false
  }
}

async function handleDeleteTask() {
  if (!canCreatorDelete.value) return
  const ok = window.confirm('确认删除？删除后将无法恢复。')
  if (!ok) return
  loading.value = true
  try {
    const baseUrl = getApiBaseUrl()
    await deleteTask(taskId, baseUrl)
    toast.add({ title: '已删除', description: '任务已彻底删除', color: 'green' })
    router.push('/tasks')
  } catch (e: any) {
    toast.add({ title: '删除失败', description: e?.message || '请稍后重试', color: 'red' })
  } finally {
    loading.value = false
  }
}


// 领取任务
const handleClaimTask = async () => {
  claimError.value = null // 清除之前的错误

  if (isChainPointsMode.value && !hasSemiBound.value) {
    promptSemiRequired('领取链上积分任务前请先绑定 Semi 账号')
    return
  }

  loading.value = true
  
  try {
    const baseUrl = getApiBaseUrl()
    const result = await claimTask(taskId, baseUrl) as any
    if (result.success) {
      toast.add({
        title: '领取成功',
        description: result.message,
        color: 'green'
      })
      // 重新加载任务数据
      await loadTask()
    } else {
      if (result.code === 'SEMI_REQUIRED' || /绑定 Semi/i.test(String(result.message || ''))) {
        promptSemiRequired(result.message || '领取链上积分任务前请先绑定 Semi 账号')
        return
      }
      // 显示错误消息在页面上
      claimError.value = result.message || '领取失败'
      toast.add({
        title: '领取失败',
        description: result.message,
        color: 'red'
      })
    }
  } catch (error: any) {
    console.error('领取任务失败:', error)
    if (error?.code === 'SEMI_REQUIRED' || /绑定 Semi/i.test(String(error?.message || ''))) {
      promptSemiRequired(error?.message || '领取链上积分任务前请先绑定 Semi 账号')
      return
    }
    const errorMessage = error?.message || '网络错误，请稍后重试'
    claimError.value = errorMessage
    toast.add({
      title: '领取失败',
      description: errorMessage,
      color: 'red'
    })
  } finally {
    loading.value = false
  }
}

// 提交任务
const submitTask = () => {
      // 使用当前查看的任务行ID（对于多人任务，这应该是用户实际领取的任务行ID）
      router.push(`/tasks/submit?id=${task.value.id}`)
}

// 切换参与者（多人任务）
const switchParticipant = async (participantTaskId: string) => {
  if (currentParticipantId.value === participantTaskId) return
  
  currentParticipantId.value = participantTaskId
  loading.value = true
  
  try {
    const baseUrl = getApiBaseUrl()
    
    // 清除缓存，确保获取最新的时间线数据
    const { responseCache } = await import('~/utils/cache')
    responseCache.delete(`task:${participantTaskId}`)
    
    // 从 API 获取最新的任务数据
    const participantTaskData = await getTaskById(participantTaskId, baseUrl, false, 0)
    
    if (participantTaskData) {
      // 更新当前显示的任务数据（确保只使用当前任务行的时间线）
      task.value.id = participantTaskData.id
      task.value.status = participantTaskData.status
      task.value.claimerId = participantTaskData.claimerId
      task.value.claimerName = participantTaskData.claimerName
      task.value.reward = participantTaskData.reward
      task.value.proof = participantTaskData.proof || null // 更新当前查看的参与者的凭证
      task.value.timeline = Array.isArray(participantTaskData.timeline) ? participantTaskData.timeline : []
      task.value.claimedAt = participantTaskData.claimedAt
      task.value.submittedAt = participantTaskData.submittedAt
      task.value.completedAt = participantTaskData.completedAt
      task.value.transferredAt = participantTaskData.transferredAt
      if (Array.isArray(participantTaskData.tags)) {
        task.value.tags = participantTaskData.tags
      }
      
      // 更新任务奖励的积分符号
      taskRewardSymbol.value = await getTaskRewardSymbol(participantTaskData)
      
      // 重新生成时间线（只使用当前任务行的时间线）
      updateTimeline()
    }
  } catch (error) {
    console.error('切换参与者失败:', error)
    toast.add({
      title: '切换失败',
      description: '无法加载参与者信息',
      color: 'red'
    })
  } finally {
    loading.value = false
  }
}

// 跳转到Semi转账页面
const handleTransferToSemi = async () => {
  if (!task.value.claimerId) {
    toast.add({
      title: '无法转账',
      description: '参与者信息不存在',
      color: 'red'
    })
    return
  }

  isTransferring.value = true
  
  // 先同步打开空白页，避免异步后 window.open 被拦截
  const newWindow = window.open('about:blank', '_blank')
  if (!newWindow) {
    console.error('浏览器阻止了弹窗')
    toast.add({
      title: '无法打开转账页面',
      description: '浏览器阻止了弹窗，请允许弹窗后重试',
      color: 'orange'
    })
    isTransferring.value = false
    return
  }
  
  try {
    // 给空白页一个轻提示，减少“白屏感”
    newWindow.document.title = '正在跳转…'
    newWindow.document.body.innerHTML = `
      <div style="font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial; padding: 24px; color: #111;">
        <div style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">正在跳转到 Semi…</div>
        <div style="font-size: 13px; color: #555;">请稍候，如果没有自动跳转请返回重试。</div>
      </div>
    `
  } catch (e) {
    // 某些浏览器策略下可能不允许操作新窗口 document，忽略即可
  }
  
  try {
    const config = useRuntimeConfig()
    const semiAppUrl = config.public.semiAppUrl as string
    const baseUrl = getApiBaseUrl()
    const creatorId = task.value.creatorId
    const claimerId = task.value.claimerId
    if (isRangeReward.value && !task.value.transferredAt && !settleAmountValid.value) {
      try { newWindow.close() } catch (_) {}
      toast.add({
        title: '请填写转账积分',
        description: `须在 ${taskRewardMin.value}~${taskRewardMax.value} 之间的整数`,
        color: 'orange'
      })
      return
    }
    const reward = isRangeReward.value && settleAmountValid.value
      ? parseInt(String(settleAmountInput.value), 10)
      : getFinalReward(task.value)
    
    // 并行获取创建者/参与者钱包地址（更快，也更不容易被弹窗策略影响）
    const [creatorAddress, claimerAddress] = await Promise.all([
      getWalletAddressByUserId(creatorId, baseUrl),
      getWalletAddressByUserId(claimerId, baseUrl),
    ])
    
    // 检查钱包地址
    if (!creatorAddress) {
      toast.add({
        title: '无法转账',
        description: '创建者未绑定钱包，无法转账',
        color: 'orange'
      })
      try { newWindow.close() } catch (e) {}
      return
    }
    
    if (!claimerAddress) {
      toast.add({
        title: '无法转账',
        description: '参与者未绑定钱包，无法转账',
        color: 'orange'
      })
      try { newWindow.close() } catch (e) {}
      return
    }

    // 生成默认 memo（公开上链，最多 32 字，可修改）
    const now = new Date()
    const mm = String(now.getMonth() + 1).padStart(2, '0')
    const dd = String(now.getDate()).padStart(2, '0')
    const hh = String(now.getHours()).padStart(2, '0')
    const mi = String(now.getMinutes()).padStart(2, '0')
    const shortTime = `${mm}${dd}-${hh}:${mi}`
    const defaultMemo = `任务：《${task.value.title || ''}》${shortTime}`.slice(0, 32)
    // 不再弹窗；直接带默认 memo 到 semi，再由用户在 semi 页面修改
    const memo = defaultMemo.trim().slice(0, 32)

    const targetTaskId = task.value.id
    const receiverRemark = ((task.value as any)?.receiverRemark ?? '').trim().slice(0, 32)
    const poolUuid = ((task.value as any)?.taskInfoId || (task.value as any)?.taskInfo?.id || '').toString()

    // 构造并跳转到semi转账页面
    const transferUrl = buildSemiTransferUrl(
      claimerAddress,
      reward.toString(),
      {
        semiAppUrl,
        // scheme A: semi 用 pool_uuid/task_uuid 来派生 uint256 poolId/taskId
        pool_uuid: poolUuid || undefined,
        task_uuid: targetTaskId,
        // backward compat
        task_id: targetTaskId,
        memo,
        receiver_remark: receiverRemark,
      }
    )
    
    // 使用已打开的窗口跳转到 semi
    try {
      newWindow.location.href = transferUrl
    } catch (e) {
      // 兜底：如果被浏览器限制，尝试直接打开
      window.open(transferUrl, '_blank')
    }
    
    toast.add({
      title: '已打开转账页面',
      description: '请在 Semi 页面完成转账后，点击"标记为已转账"',
      color: 'green'
    })
  } catch (error) {
    console.error('获取钱包地址失败：', error)
    toast.add({
      title: '无法转账',
      description: '获取钱包地址失败，请稍后重试',
      color: 'orange'
    })
    try { newWindow.close() } catch (e) {}
  } finally {
    isTransferring.value = false
  }
}

const resolveSettleAmountOption = (): { amount?: number } | undefined => {
  if (!isRangeReward.value) return undefined
  const n = parseInt(String(settleAmountInput.value), 10)
  if (!Number.isInteger(n)) return undefined
  return { amount: n }
}

const handleConfirmDbPayout = async () => {
  if (isRangeReward.value && !settleAmountValid.value) {
    toast.add({
      title: '请填写最终积分',
      description: `须在 ${taskRewardMin.value}~${taskRewardMax.value} 之间的整数`,
      color: 'orange'
    })
    return
  }
  isMarkingTransfer.value = true
  try {
    const baseUrl = getApiBaseUrl()
    const result = await markTransferCompleted(task.value.id, baseUrl, resolveSettleAmountOption())
    if (result.success) {
      toast.add({ title: '已发放', description: result.message, color: 'green' })
      if (result.data?.transferredAt) task.value.transferredAt = result.data.transferredAt
      if (result.data?.reward != null) task.value.reward = result.data.reward
    } else {
      toast.add({ title: '发放失败', description: result.message, color: 'red' })
    }
  } catch (e) {
    toast.add({ title: '发放失败', description: '网络错误，请稍后重试', color: 'red' })
  } finally {
    isMarkingTransfer.value = false
  }
}

// 标记转账完成
const handleMarkTransferCompleted = async () => {
  if (isRangeReward.value && !settleAmountValid.value) {
    toast.add({
      title: '请填写转账积分',
      description: `须在 ${taskRewardMin.value}~${taskRewardMax.value} 之间的整数`,
      color: 'orange'
    })
    return
  }
  isMarkingTransfer.value = true
  
  try {
    const baseUrl = getApiBaseUrl()
    const result = await markTransferCompleted(task.value.id, baseUrl, resolveSettleAmountOption())
    
    if (result.success) {
      toast.add({
        title: '标记成功',
        description: result.message,
        color: 'green'
      })
      
      // 更新当前任务行的转账状态
      const transferredAtValue = result.data?.transferredAt
      task.value.transferredAt = transferredAtValue
      
      // 如果是多人任务，同时更新 participantsList 中对应参与者的 transferredAt
      if (task.value.participantsList && Array.isArray(task.value.participantsList)) {
        const currentParticipant = task.value.participantsList.find(
          (p: any) => p.id === task.value.id
        )
        if (currentParticipant) {
          currentParticipant.transferredAt = transferredAtValue
        }
      }
      
    } else {
      toast.add({
        title: '标记失败',
        description: result.message,
        color: 'red'
      })
    }
  } catch (error) {
    console.error('标记转账完成失败：', error)
    toast.add({
      title: '标记失败',
      description: '网络错误，请稍后重试',
      color: 'red'
    })
  } finally {
    isMarkingTransfer.value = false
  }
}

// 取消转账标记（清除 transferredAt）
const handleUnmarkTransfer = async () => {
  isMarkingTransfer.value = true
  
  try {
    const baseUrl = getApiBaseUrl()
    const result = await unmarkTransferCompleted(task.value.id, baseUrl)
    
    if (result.success) {
      toast.add({
        title: '取消标记成功',
        description: result.message,
        color: 'green'
      })
      
      // 清除当前任务行的转账状态
      task.value.transferredAt = null
      
      // 如果是多人任务，同时清除 participantsList 中对应参与者的 transferredAt
      if (task.value.participantsList && Array.isArray(task.value.participantsList)) {
        const currentParticipant = task.value.participantsList.find(
          (p: any) => p.id === task.value.id
        )
        if (currentParticipant) {
          currentParticipant.transferredAt = undefined
        }
      }
    } else {
      toast.add({
        title: '取消标记失败',
        description: result.message,
        color: 'red'
      })
    }
  } catch (error) {
    console.error('取消转账标记失败：', error)
    toast.add({
      title: '取消标记失败',
      description: '网络错误，请稍后重试',
      color: 'red'
    })
  } finally {
    isMarkingTransfer.value = false
  }
}

// 审核任务
const reviewTask = () => {
      // 使用当前查看的参与者任务ID
      router.push(`/tasks/review?id=${task.value.id}`)
}

// 导航到成员页面
const navigateToMember = (memberId: string | number) => {
  router.push(`/member/${memberId}`)
}

// 导航函数
const navigateTo = (path: string) => {
  router.push(path)
}

// 进度更新轮询
let pollingInterval: ReturnType<typeof setInterval> | null = null

const startProgressPolling = () => {
  // 清除已有轮询
  if (pollingInterval) {
    clearInterval(pollingInterval)
  }
  
  // 每10秒轮询一次任务状态（减少频率，避免过度刷新）
  // 注意：对于多人任务，非创建者不应该轮询，因为他们只能看到自己的任务
  pollingInterval = setInterval(async () => {
    try {
      // 只在任务未完成时轮询
      if (task.value.status === 'completed' || task.value.status === 'rejected') {
        return // 任务已完成，停止轮询
      }
      
      const baseUrl = getApiBaseUrl()
      // 轮询时使用当前任务行ID（对于多人任务，这应该是当前查看的任务行ID）
      const taskIdToPoll = currentParticipantId.value || taskId
      
      // 轮询时使用缓存，但设置较短的缓存时间（2秒），只检查状态变化
      const updatedTask = await getTaskById(taskIdToPoll, baseUrl, true, 2000)
      if (updatedTask && updatedTask.status !== task.value.status) {
        // 状态发生变化，只更新状态相关字段，不重新加载整个任务
        task.value.status = updatedTask.status
        task.value.claimerId = updatedTask.claimerId
        task.value.claimerName = updatedTask.claimerName
        task.value.timeline = Array.isArray(updatedTask.timeline) ? updatedTask.timeline : [] // 确保只使用当前任务行的时间线
        task.value.claimedAt = updatedTask.claimedAt
        task.value.submittedAt = updatedTask.submittedAt
        task.value.completedAt = updatedTask.completedAt
        
        // 重新生成时间线（只使用当前任务行的时间线）
        updateTimeline()
        
        // 清除相关缓存，确保下次获取最新数据
        const { responseCache } = await import('~/utils/cache')
        responseCache.delete(`task:${taskIdToPoll}`)
      }
    } catch (error) {
      console.error('轮询任务状态失败:', error)
    }
  }, 10000) // 改为10秒，减少刷新频率
}

const stopProgressPolling = () => {
  if (pollingInterval) {
    clearInterval(pollingInterval)
    pollingInterval = null
  }
}

// 组件挂载时加载任务并开始轮询
onMounted(async () => {
  // 确保用户信息已加载
  await userStore.getUser()
  
  await loadTask()
  
  // 检查是否从提交页面返回
  if (route.query.submitted === 'true') {
    // 清除缓存，确保获取最新数据
    const { responseCache } = await import('~/utils/cache')
    responseCache.delete(`task:${taskId}`)
    
    // 重新加载任务以获取最新状态
    await loadTask()
    // 清理URL参数
    router.replace({ query: {} })
  }
  
  // 检查是否从审核页面返回
  if (route.query.reviewed === 'true') {
    // 重新加载任务以获取最新状态
    await loadTask()
    // 清理URL参数
    router.replace({ query: {} })
  }
  
  // 开始进度轮询
  startProgressPolling()
})

// 组件卸载时清理轮询
onUnmounted(() => {
  stopProgressPolling()
})
</script>

<style scoped>
</style>
