<template>
  <div class="min-h-screen bg-background">
    <div class="mx-auto w-full max-w-[1120px]">
      <!-- 页面标题 -->
      <div class="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div class="min-w-0">
          <h1 class="text-2xl font-semibold leading-8 text-text-title">创建任务</h1>
          <p class="mt-0.5 text-[13px] leading-5 text-text-body">填写任务信息、积分奖励与提交要求，发布后社区居民即可在任务广场领取</p>
        </div>
        <span class="inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium text-text-body">
          <span class="h-[7px] w-[7px] rounded-full bg-success"></span>
          发布到 <b class="font-semibold text-text-title">{{ communityName }}</b>
        </span>
      </div>

      <!-- 未选择社区时提示 -->
      <div
        v-if="!communityStore.currentCommunityId"
        class="mb-4 rounded-xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-warning"
      >
        请先通过社区广场或左上角选择社区，再发布任务。
      </div>

      <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <!-- ============ 左列：表单 ============ -->
        <div class="flex min-w-0 flex-col gap-4">
          <!-- 卡片 1：基本信息 -->
          <section class="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
            <div class="flex items-center gap-2.5 border-b border-border px-4 py-3.5 sm:px-5">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9 12h3.75M9 15h3.75M9 18h3.75m3-6v7.5M7.5 3h9a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-9a2.25 2.25 0 0 1-2.25-2.25V5.25A2.25 2.25 0 0 1 7.5 3Z" />
                </svg>
              </span>
              <div class="min-w-0">
                <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">基本信息</h2>
                <p class="mt-px text-xs leading-[17px] text-text-placeholder">任务标题、内容说明与参与范围</p>
              </div>
            </div>
            <div class="space-y-4 p-4 sm:p-5">
              <div>
                <label class="mb-1.5 block text-[13px] font-semibold leading-[18px] text-text-title">任务名称 <span class="text-destructive">*</span></label>
                <input
                  v-model="taskForm.title"
                  type="text"
                  placeholder="输入任务名称"
                  class="h-10 w-full rounded-lg border border-border bg-input-bg px-3 text-[13.5px] text-text-title placeholder:text-text-placeholder transition-colors focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/10"
                />
              </div>

              <div>
                <label class="mb-1.5 block text-[13px] font-semibold leading-[18px] text-text-title">任务内容 <span class="text-destructive">*</span></label>
                <textarea
                  v-model="taskForm.objective"
                  rows="4"
                  placeholder="描述任务的具体目标、地点等信息..."
                  class="block w-full resize-y rounded-lg border border-border bg-input-bg px-3 py-2.5 text-[13.5px] leading-5 text-text-title placeholder:text-text-placeholder transition-colors focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/10"
                ></textarea>
              </div>

              <!-- 参与人数 + 指定参与人员 -->
              <div class="rounded-[10px] border border-border bg-muted p-3.5 sm:p-4">
                <div class="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
                  <!-- 参与人数 -->
                  <div>
                    <label class="mb-1.5 block text-[13px] font-semibold leading-[18px] text-text-title">参与人数</label>
                    <input
                      v-model.number="taskForm.participantLimit"
                      type="number"
                      min="1"
                      placeholder="1"
                      class="h-10 w-full rounded-lg border border-border bg-input-bg px-3 text-[13.5px] text-text-title placeholder:text-text-placeholder transition-colors focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/10 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <p v-if="participantError" class="mt-1.5 text-xs leading-[17px] text-destructive">
                      {{ participantError }}
                    </p>
                    <p v-else-if="taskForm.participantLimit" class="mt-1.5 text-xs leading-[17px] text-text-placeholder">
                      最多 {{ taskForm.participantLimit }} 人可以参与此任务
                    </p>
                  </div>

                  <!-- 指定参与人员 -->
                  <div>
                    <div class="mb-2 flex items-center justify-between gap-3">
                      <label class="block text-[13px] font-semibold leading-[18px] text-text-title">指定参与人员</label>
                      <label class="relative inline-flex shrink-0 cursor-pointer items-center">
                        <input
                          type="checkbox"
                          v-model="assignUser"
                          class="peer sr-only"
                        />
                        <div class="h-[22px] w-10 rounded-full border border-border bg-border transition-colors after:absolute after:left-[2px] after:top-[2px] after:h-[18px] after:w-[18px] after:rounded-full after:border after:border-border after:bg-white after:transition-all after:content-[''] peer-checked:bg-primary peer-checked:after:translate-x-[18px] peer-checked:after:border-white peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/30"></div>
                      </label>
                    </div>

                    <div v-if="assignUser" class="space-y-2.5">
                      <div class="user-selector-container relative">
                        <svg class="pointer-events-none absolute left-3 top-1/2 h-[15px] w-[15px] -translate-y-1/2 text-text-placeholder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
                        </svg>
                        <input
                          v-model="userSearchQuery"
                          @input="filterUsers"
                          @focus="showUserDropdown = true"
                          type="text"
                          placeholder="搜索用户..."
                          class="h-10 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-[13.5px] text-text-title placeholder:text-text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/10"
                        />
                        <!-- 下拉列表 -->
                        <div
                          v-if="showUserDropdown && filteredUsers.length > 0"
                          class="absolute z-50 mt-1.5 max-h-60 w-full overflow-y-auto rounded-[10px] border border-border bg-card shadow-soft-lg"
                        >
                          <button
                            v-for="user in filteredUsers"
                            :key="user.id"
                            type="button"
                            @click="selectUser(user)"
                            :disabled="isUserSelected(user.id)"
                            class="flex w-full items-center gap-2 border-b border-border/70 px-3 py-2 text-left text-[13px] text-text-title transition-colors last:border-b-0 hover:bg-primary-soft disabled:cursor-not-allowed disabled:text-text-placeholder disabled:hover:bg-transparent"
                          >
                            <span class="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-primary-soft text-[10.5px] font-semibold text-primary">{{ user.name.slice(0, 1) }}</span>
                            <span class="truncate">{{ user.name }}</span>
                            <svg v-if="isUserSelected(user.id)" class="ml-auto h-3.5 w-3.5 shrink-0 text-primary/60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                              <path d="m4.5 12.75 6 6 9-13.5" />
                            </svg>
                          </button>
                        </div>
                      </div>

                      <!-- 已选择的用户列表（多人任务） -->
                      <div v-if="selectedUsers.length > 0" class="space-y-1.5">
                        <div class="text-[11px] font-semibold tracking-[0.03em] text-text-placeholder">已选择用户 ({{ selectedUsers.length }}/{{ taskForm.participantLimit }})</div>
                        <div class="flex flex-wrap gap-1.5">
                          <div
                            v-for="(user, index) in selectedUsers"
                            :key="user.id"
                            class="inline-flex h-[27px] items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-primary-soft pl-2.5 pr-2 text-xs font-semibold text-primary"
                          >
                            <span>{{ user.name }}</span>
                            <button
                              type="button"
                              @click="removeUser(index)"
                              class="leading-none text-text-placeholder transition-colors hover:text-destructive"
                              aria-label="移除用户"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      </div>

                      <p v-if="assignUser && selectedUsers.length === 0" class="text-xs leading-[17px] text-text-placeholder">
                        请选择用户（最多 {{ taskForm.participantLimit }} 人）
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- 卡片 2：任务奖励与结算 -->
          <section class="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
            <div class="flex items-center gap-2.5 border-b border-border px-4 py-3.5 sm:px-5">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456Z" />
                </svg>
              </span>
              <div class="min-w-0">
                <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">任务奖励与结算</h2>
                <p class="mt-px text-xs leading-[17px] text-text-placeholder">设置积分发放方式与结算类型</p>
              </div>
            </div>
            <div class="space-y-4 p-4 sm:p-5">
              <div class="space-y-2" data-testid="reward-mode-picker">
                <label class="block text-[13px] font-semibold leading-[18px] text-text-title">积分设置 <span class="text-destructive">*</span></label>
                <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <!-- 固定积分 -->
                  <div
                    class="flex cursor-pointer flex-col gap-2.5 rounded-[10px] border p-3 transition-all"
                    :class="rewardMode === 'fixed' ? 'border-primary bg-card ring-[3px] ring-primary/10' : 'border-border bg-muted'"
                    @click="rewardMode = 'fixed'"
                  >
                    <label class="flex cursor-pointer items-center gap-2">
                      <input
                        v-model="rewardMode"
                        type="radio"
                        value="fixed"
                        class="h-4 w-4 accent-primary"
                        data-testid="reward-mode-fixed"
                      />
                      <span class="text-[13px] leading-[18px]" :class="rewardMode === 'fixed' ? 'font-semibold text-text-title' : 'font-medium text-text-body'">固定积分</span>
                    </label>
                    <div>
                      <label class="mb-1.5 block text-xs font-semibold text-text-body" :class="rewardMode === 'fixed' ? '' : 'text-text-placeholder'">每人积分 <span :class="rewardMode === 'fixed' ? 'text-destructive' : 'text-text-placeholder'">*</span></label>
                      <input
                        v-model="taskForm.reward"
                        type="number"
                        step="1"
                        min="1"
                        placeholder="100"
                        :disabled="rewardMode !== 'fixed'"
                        data-testid="reward-fixed-input"
                        class="h-10 w-full rounded-lg border border-border bg-input-bg px-3 text-[13.5px] text-text-title placeholder:text-text-placeholder transition-colors focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/10 disabled:cursor-not-allowed disabled:bg-[#F1F3F9] disabled:text-text-placeholder"
                      />
                    </div>
                  </div>

                  <!-- 积分区间 -->
                  <div
                    class="flex cursor-pointer flex-col gap-2.5 rounded-[10px] border p-3 transition-all"
                    :class="rewardMode === 'range' ? 'border-primary bg-card ring-[3px] ring-primary/10' : 'border-border bg-muted'"
                    @click="rewardMode = 'range'"
                  >
                    <label class="flex cursor-pointer items-center gap-2">
                      <input
                        v-model="rewardMode"
                        type="radio"
                        value="range"
                        class="h-4 w-4 accent-primary"
                        data-testid="reward-mode-range"
                      />
                      <span class="text-[13px] leading-[18px]" :class="rewardMode === 'range' ? 'font-semibold text-text-title' : 'font-medium text-text-body'">积分区间（审核发放时再定）</span>
                    </label>
                    <div>
                      <label class="mb-1.5 block text-xs font-semibold text-text-body" :class="rewardMode === 'range' ? '' : 'text-text-placeholder'">积分区间 <span :class="rewardMode === 'range' ? 'text-destructive' : 'text-text-placeholder'">*</span></label>
                      <div class="flex items-center gap-2">
                        <input
                          v-model="taskForm.rewardMin"
                          type="number"
                          step="1"
                          min="1"
                          placeholder="下限"
                          :disabled="rewardMode !== 'range'"
                          data-testid="reward-min-input"
                          class="h-10 w-full min-w-0 rounded-lg border border-border bg-input-bg px-3 text-[13.5px] text-text-title placeholder:text-text-placeholder transition-colors focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/10 disabled:cursor-not-allowed disabled:bg-[#F1F3F9] disabled:text-text-placeholder"
                        />
                        <span class="shrink-0 text-[13px] text-text-placeholder">~</span>
                        <input
                          v-model="taskForm.rewardMax"
                          type="number"
                          step="1"
                          min="2"
                          placeholder="上限"
                          :disabled="rewardMode !== 'range'"
                          data-testid="reward-max-input"
                          class="h-10 w-full min-w-0 rounded-lg border border-border bg-input-bg px-3 text-[13.5px] text-text-title placeholder:text-text-placeholder transition-colors focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/10 disabled:cursor-not-allowed disabled:bg-[#F1F3F9] disabled:text-text-placeholder"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div
                v-if="rewardExplanation"
                class="flex items-center gap-1.5 rounded-lg border border-[#DBEAFE] bg-primary-soft px-3 py-2 text-[12.5px] font-medium leading-[18px] text-[#1D4ED8]"
              >
                <svg class="h-[15px] w-[15px] shrink-0 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
                </svg>
                <span>{{ rewardExplanation }}</span>
              </div>

              <div class="space-y-2" data-testid="points-mode-picker">
                <label class="block text-[13px] font-semibold leading-[18px] text-text-title">积分结算类型</label>
                <div
                  v-if="communityRequiresChain"
                  class="flex h-[42px] items-center gap-2.5 rounded-lg border border-[#BFDBFE] bg-primary-soft px-3 text-[13px] font-semibold text-primary"
                  data-testid="points-mode-locked"
                >
                  <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                  </svg>
                  <span>链上积分（NT · Semi）</span>
                </div>
                <div v-else class="flex flex-col gap-2">
                  <label
                    class="flex h-[42px] cursor-pointer items-center gap-2.5 rounded-lg border px-3 text-[13px] transition-all"
                    :class="pointsMode === 'db' ? 'border-[#BFDBFE] bg-primary-soft font-semibold text-primary' : 'border-border bg-muted font-medium text-text-title'"
                  >
                    <input
                      v-model="pointsMode"
                      type="radio"
                      value="db"
                      class="h-4 w-4 accent-primary"
                      data-testid="points-mode-db"
                    />
                    <span>社区积分（{{ communityPointName }}）</span>
                  </label>
                  <label
                    class="flex h-[42px] cursor-pointer items-center gap-2.5 rounded-lg border px-3 text-[13px] transition-all"
                    :class="pointsMode === 'chain' ? 'border-[#BFDBFE] bg-primary-soft font-semibold text-primary' : 'border-border bg-muted font-medium text-text-title'"
                  >
                    <input
                      v-model="pointsMode"
                      type="radio"
                      value="chain"
                      class="h-4 w-4 accent-primary"
                      data-testid="points-mode-chain"
                    />
                    <span>链上积分（NT · Semi）</span>
                  </label>
                </div>
                <p v-if="pointsMode === 'chain'" class="pl-3.5 text-xs leading-[17px] text-text-placeholder">
                  {{ communityRequiresChain ? '本社区仅支持链上积分（NT），接包方也需绑定 Semi 才能领取本任务' : '接包方也需绑定 Semi 才能领取本任务' }}
                </p>
              </div>
            </div>
          </section>

          <!-- 卡片 3：时间安排 -->
          <section class="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
            <div class="flex items-center gap-2.5 border-b border-border px-4 py-3.5 sm:px-5">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
                </svg>
              </span>
              <div class="min-w-0">
                <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">时间安排</h2>
                <p class="mt-px text-xs leading-[17px] text-text-placeholder">任务领取与提交的起止时间</p>
              </div>
            </div>
            <div class="space-y-4 p-4 sm:p-5">
              <div>
                <label class="mb-1.5 block text-[13px] font-semibold leading-[18px] text-text-title">任务领取时间（可选）</label>
                <div class="relative">
                  <input
                    v-model="taskForm.startDate"
                    type="datetime-local"
                    :min="minStart"
                    ref="startDateInput"
                    class="h-10 w-full rounded-lg border border-border bg-input-bg px-3 pr-10 text-[13.5px] text-text-title transition-colors focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/10"
                  />
                  <button
                    type="button"
                    class="absolute right-2.5 top-1/2 z-10 -translate-y-1/2 text-text-placeholder transition-colors hover:text-text-title"
                    aria-label="选择任务领取时间"
                    @click.stop="openStartDatePicker"
                  >
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
                    </svg>
                  </button>
                </div>
                <p class="mt-1.5 text-xs leading-[17px] text-text-placeholder">如果不填写，将使用发布任务时的当前时间</p>
              </div>

              <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label class="mb-1.5 block text-[13px] font-semibold leading-[18px] text-text-title">领取截止时间 <span class="text-destructive">*</span></label>
                  <div class="relative">
                    <input
                      v-model="taskForm.deadline"
                      type="datetime-local"
                      :min="taskForm.startDate || minStart"
                      ref="deadlineInput"
                      class="h-10 w-full rounded-lg border border-border bg-input-bg px-3 pr-10 text-[13.5px] text-text-title transition-colors focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/10"
                    />
                    <button
                      type="button"
                      class="absolute right-2.5 top-1/2 z-10 -translate-y-1/2 text-text-placeholder transition-colors hover:text-text-title"
                      aria-label="选择领取截止时间"
                      @click.stop="openDeadlinePicker"
                    >
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
                      </svg>
                    </button>
                  </div>
                  <p class="mt-1.5 text-xs leading-[17px] text-text-placeholder">过了此时间后，任务将无法再领取</p>
                </div>
                <div>
                  <label class="mb-1.5 block text-[13px] font-semibold leading-[18px] text-text-title">提交截止时间 <span class="text-destructive">*</span></label>
                  <div class="relative">
                    <input
                      v-model="taskForm.submitDeadline"
                      type="datetime-local"
                      :min="taskForm.deadline || taskForm.startDate || minStart"
                      ref="submitDeadlineInput"
                      class="h-10 w-full rounded-lg border border-border bg-input-bg px-3 pr-10 text-[13.5px] text-text-title transition-colors focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/10"
                    />
                    <button
                      type="button"
                      class="absolute right-2.5 top-1/2 z-10 -translate-y-1/2 text-text-placeholder transition-colors hover:text-text-title"
                      aria-label="选择提交截止时间"
                      @click.stop="openSubmitDeadlinePicker"
                    >
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
                      </svg>
                    </button>
                  </div>
                  <p class="mt-1.5 text-xs leading-[17px] text-text-placeholder">已领取任务必须在此时间前提交，否则将标记为已截止</p>
                  <p v-if="dateError" class="mt-1.5 text-xs leading-[17px] text-destructive">
                    {{ dateError }}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <!-- 卡片 4：提交要求与证明材料 -->
          <section class="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
            <div class="flex items-center gap-2.5 border-b border-border px-4 py-3.5 sm:px-5">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                </svg>
              </span>
              <div class="min-w-0">
                <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">提交要求与证明材料</h2>
                <p class="mt-px text-xs leading-[17px] text-text-placeholder">补充提交说明、任务标签，并配置需要提交的凭证类型</p>
              </div>
            </div>
            <div class="space-y-4 p-4 sm:p-5">
              <!-- 提交说明 -->
              <div>
                <label class="mb-1.5 block text-[13px] font-semibold leading-[18px] text-text-title">提交说明（可选）</label>
                <textarea
                  v-model="taskForm.submissionInstructions"
                  rows="3"
                  placeholder="补充任务完成后的提交说明，如需要强调的注意事项等..."
                  class="block w-full resize-y rounded-lg border border-border bg-input-bg px-3 py-2.5 text-[13.5px] leading-5 text-text-title placeholder:text-text-placeholder transition-colors focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/10"
                ></textarea>
              </div>

              <!-- 任务标签 -->
              <div v-if="taskTags.length > 0">
                <label class="mb-2 block text-[13px] font-semibold leading-[18px] text-text-title">任务标签（可选）</label>
                <div class="flex flex-wrap gap-2">
                  <button
                    v-for="tag in taskTags"
                    :key="tag.id"
                    type="button"
                    @click="toggleTag(tag.id)"
                    :class="[
                      'inline-flex h-[30px] items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-medium transition-all',
                      selectedTagIds.includes(tag.id)
                        ? 'font-semibold text-white border-transparent'
                        : 'border-border bg-card text-text-body hover:border-border-strong hover:bg-input-bg hover:text-text-title'
                    ]"
                    :style="selectedTagIds.includes(tag.id) ? { backgroundColor: tag.colorHex, borderColor: tag.colorHex } : {}"
                  >
                    <span
                      class="h-1.5 w-1.5 rounded-full"
                      :class="selectedTagIds.includes(tag.id) ? 'bg-white/85' : ''"
                      :style="selectedTagIds.includes(tag.id) ? {} : { backgroundColor: tag.colorHex }"
                    ></span>
                    {{ tag.name }}
                  </button>
                </div>
              </div>

              <div class="h-px bg-border/70"></div>

              <!-- 提交格式 -->
              <div>
                <div class="mb-2.5 flex items-center gap-1.5 text-[13px] font-semibold leading-[18px] text-text-title">
                  <span class="h-[13px] w-[3px] rounded-sm bg-primary"></span>
                  <span>提交格式</span>
                </div>
                <div class="flex flex-col gap-3">
                  <!-- 照片证据 -->
                  <div
                    class="rounded-[10px] border p-3.5 transition-all"
                    :class="proofConfig.photo.enabled ? 'border-[#BFDBFE] bg-card ring-[3px] ring-primary/[0.07]' : 'border-border bg-muted'"
                  >
                    <div class="flex items-center justify-between gap-3">
                      <div class="flex min-w-0 items-center gap-2.5">
                        <span
                          class="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg border transition-colors"
                          :class="proofConfig.photo.enabled ? 'border-[#BFDBFE] bg-primary-soft text-primary' : 'border-border bg-card text-text-placeholder'"
                        >
                          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z" />
                            <path d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z" />
                          </svg>
                        </span>
                        <h4 class="text-[13px] font-semibold leading-[18px]" :class="proofConfig.photo.enabled ? 'text-primary' : 'text-text-title'">照片证据</h4>
                      </div>
                      <label class="relative inline-flex shrink-0 cursor-pointer items-center">
                        <input
                          type="checkbox"
                          v-model="proofConfig.photo.enabled"
                          class="peer sr-only"
                        />
                        <div class="h-[22px] w-10 rounded-full border border-border bg-border transition-colors after:absolute after:left-[2px] after:top-[2px] after:h-[18px] after:w-[18px] after:rounded-full after:border after:border-border after:bg-white after:transition-all after:content-[''] peer-checked:bg-primary peer-checked:after:translate-x-[18px] peer-checked:after:border-white peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/30"></div>
                      </label>
                    </div>

                    <div v-if="proofConfig.photo.enabled" class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[150px_minmax(0,1fr)]">
                      <div>
                        <label class="mb-1.5 block text-xs font-semibold text-text-body">照片数量</label>
                        <select
                          v-model="proofConfig.photo.count"
                          class="h-10 w-full rounded-lg border border-border bg-card px-3 text-[13.5px] text-text-title transition-colors focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/10"
                        >
                          <option v-for="opt in photoCountOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                        </select>
                      </div>
                      <div>
                        <label class="mb-1.5 block text-xs font-semibold text-text-body">要求说明</label>
                        <textarea
                          v-model="proofConfig.photo.requirements"
                          placeholder="描述照片的具体要求..."
                          rows="2"
                          class="block min-h-[40px] w-full resize-none rounded-lg border border-border bg-card px-3 py-2 text-[13.5px] leading-5 text-text-title placeholder:text-text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/10"
                        ></textarea>
                      </div>
                    </div>
                  </div>

                  <!-- 位置定位 -->
                  <div
                    class="rounded-[10px] border p-3.5 transition-all"
                    :class="proofConfig.gps.enabled ? 'border-[#BFDBFE] bg-card ring-[3px] ring-primary/[0.07]' : 'border-border bg-muted'"
                  >
                    <div class="flex items-center justify-between gap-3">
                      <div class="flex min-w-0 items-center gap-2.5">
                        <span
                          class="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg border transition-colors"
                          :class="proofConfig.gps.enabled ? 'border-[#BFDBFE] bg-primary-soft text-primary' : 'border-border bg-card text-text-placeholder'"
                        >
                          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                            <path d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
                          </svg>
                        </span>
                        <h4 class="text-[13px] font-semibold leading-[18px]" :class="proofConfig.gps.enabled ? 'text-primary' : 'text-text-title'">位置定位</h4>
                      </div>
                      <label class="relative inline-flex shrink-0 cursor-pointer items-center">
                        <input
                          type="checkbox"
                          v-model="proofConfig.gps.enabled"
                          class="peer sr-only"
                        />
                        <div class="h-[22px] w-10 rounded-full border border-border bg-border transition-colors after:absolute after:left-[2px] after:top-[2px] after:h-[18px] after:w-[18px] after:rounded-full after:border after:border-border after:bg-white after:transition-all after:content-[''] peer-checked:bg-primary peer-checked:after:translate-x-[18px] peer-checked:after:border-white peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/30"></div>
                      </label>
                    </div>
                  </div>

                  <!-- 文字描述 -->
                  <div
                    class="rounded-[10px] border p-3.5 transition-all"
                    :class="proofConfig.description.enabled ? 'border-[#BFDBFE] bg-card ring-[3px] ring-primary/[0.07]' : 'border-border bg-muted'"
                  >
                    <div class="flex items-center justify-between gap-3">
                      <div class="flex min-w-0 items-center gap-2.5">
                        <span
                          class="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg border transition-colors"
                          :class="proofConfig.description.enabled ? 'border-[#BFDBFE] bg-primary-soft text-primary' : 'border-border bg-card text-text-placeholder'"
                        >
                          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                          </svg>
                        </span>
                        <h4 class="text-[13px] font-semibold leading-[18px]" :class="proofConfig.description.enabled ? 'text-primary' : 'text-text-title'">文字描述</h4>
                      </div>
                      <label class="relative inline-flex shrink-0 cursor-pointer items-center">
                        <input
                          type="checkbox"
                          v-model="proofConfig.description.enabled"
                          class="peer sr-only"
                        />
                        <div class="h-[22px] w-10 rounded-full border border-border bg-border transition-colors after:absolute after:left-[2px] after:top-[2px] after:h-[18px] after:w-[18px] after:rounded-full after:border after:border-border after:bg-white after:transition-all after:content-[''] peer-checked:bg-primary peer-checked:after:translate-x-[18px] peer-checked:after:border-white peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/30"></div>
                      </label>
                    </div>

                    <div v-if="proofConfig.description.enabled" class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label class="mb-1.5 block text-xs font-semibold text-text-body">最少字数</label>
                        <input
                          v-model="proofConfig.description.minWords"
                          type="number"
                          placeholder="10"
                          class="h-10 w-full rounded-lg border border-border bg-card px-3 text-[13.5px] text-text-title placeholder:text-text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/10"
                        />
                      </div>
                      <div>
                        <label class="mb-1.5 block text-xs font-semibold text-text-body">提示语</label>
                        <input
                          v-model="proofConfig.description.prompt"
                          type="text"
                          placeholder="请描述..."
                          class="h-10 w-full rounded-lg border border-border bg-card px-3 text-[13.5px] text-text-title placeholder:text-text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/10"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- 移动端操作卡片（桌面端由右侧操作卡片承担） -->
          <section class="rounded-xl border border-border bg-card p-4 shadow-soft lg:hidden">
            <p class="mb-2.5 text-xs leading-[17px] text-text-placeholder">确认任务信息无误后即可发布，发布后将展示在任务广场。</p>
            <div class="flex items-center gap-2.5">
              <PixelButton
                @click="navigateTo('/tasks')"
                variant="secondary"
                size="lg"
                class="w-24 shrink-0"
              >
                取消
              </PixelButton>
              <PixelButton
                @click="publishTask"
                :disabled="!canPublish || isPublishing"
                variant="primary"
                size="lg"
                class="flex-1"
              >
                <span class="inline-flex items-center justify-center gap-1.5">
                  <svg v-if="isPublishing" class="h-[15px] w-[15px] animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
                  </svg>
                  <svg v-else class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 0 0 .75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 0 0-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0 1 12 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 0 1-.673-.38m0 0A2.18 2.18 0 0 1 3 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 0 1 3.413-.387m7.5 0V5.25A2.25 2.25 0 0 0 13.5 3h-3a2.25 2.25 0 0 0-2.25 2.25v.894m7.5 0a48.667 48.667 0 0 0-7.5 0M12 12.75h.008v.008H12v-.008Z" />
                  </svg>
                  <span>{{ isPublishing ? '发布中...' : '发布任务' }}</span>
                </span>
              </PixelButton>
            </div>
          </section>
        </div>

        <!-- ============ 右列：实时预览 / 提示 / 操作 ============ -->
        <aside class="sticky top-6 hidden flex-col gap-4 lg:flex">
          <!-- 发布提示 -->
          <section class="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
            <div class="flex items-center gap-2.5 border-b border-border px-4 py-3">
              <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning">
                <svg class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 18v-5.25m0 0a6.01 6.01 0 0 0 1.5-.189m-1.5.189a6.01 6.01 0 0 1-1.5-.189m3.75 7.478a12.06 12.06 0 0 1-4.5 0m3.75 2.383a14.406 14.406 0 0 1-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 1 0-7.517 0c.85.493 1.509 1.333 1.509 2.316V18" />
                </svg>
              </span>
              <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">发布提示</h2>
            </div>
            <div class="px-4 pb-4 pt-3.5">
              <ul class="flex flex-col gap-2.5">
                <li class="flex items-start gap-2 text-[12.5px] leading-[18px] text-text-body">
                  <span class="mt-px inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                    <svg class="h-2.5 w-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" />
                    </svg>
                  </span>
                  <span>带 <b class="text-destructive">*</b> 的为必填项，填写完整后方可发布任务</span>
                </li>
                <li class="flex items-start gap-2 text-[12.5px] leading-[18px] text-text-body">
                  <span class="mt-px inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                    <svg class="h-2.5 w-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="m4.5 12.75 6 6 9-13.5" />
                    </svg>
                  </span>
                  <span>领取截止时间需晚于任务领取时间，提交截止时间需晚于领取截止时间</span>
                </li>
                <li class="flex items-start gap-2 text-[12.5px] leading-[18px] text-text-body">
                  <span class="mt-px inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                    <svg class="h-2.5 w-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="m4.5 12.75 6 6 9-13.5" />
                    </svg>
                  </span>
                  <span>开启「指定参与人员」后，至少选择一位成员且不超过参与人数上限</span>
                </li>
                <li class="flex items-start gap-2 text-[12.5px] leading-[18px] text-text-body">
                  <span class="mt-px inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                    <svg class="h-2.5 w-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="m4.5 12.75 6 6 9-13.5" />
                    </svg>
                  </span>
                  <span>未填写任务领取时间时，将使用发布任务时的当前时间</span>
                </li>
              </ul>
            </div>
          </section>

          <!-- 任务预览 -->
          <section class="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
            <div class="flex items-center gap-2.5 border-b border-border px-4 py-3">
              <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                  <path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                </svg>
              </span>
              <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">任务预览</h2>
              <span class="ml-auto inline-flex h-[22px] items-center gap-1.5 rounded-full bg-primary-soft px-2 text-[11px] font-semibold text-primary">
                <span class="h-[5px] w-[5px] rounded-full bg-primary"></span>
                实时预览
              </span>
            </div>
            <div class="p-4">
              <div class="rounded-xl border border-border bg-card p-3.5 pb-3 shadow-soft">
                <div class="mb-2.5 flex items-center justify-between gap-2 border-b border-border/70 pb-2.5">
                  <div class="flex min-w-0 items-center gap-2">
                    <span class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-success-soft text-[11.5px] font-semibold leading-none text-success">{{ publisherInitial }}</span>
                    <div class="min-w-0">
                      <div class="truncate text-[12.5px] font-semibold leading-4 text-text-title">{{ publisherName }}</div>
                      <div class="mt-px text-[11px] leading-[15px] text-text-placeholder">发布于 刚刚</div>
                    </div>
                  </div>
                  <span class="inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-full bg-success-soft px-2 text-[11px] font-semibold text-success">
                    <span class="h-[5px] w-[5px] rounded-full bg-success"></span>
                    可领取
                  </span>
                </div>

                <h3
                  class="truncate text-[15px] font-bold leading-[21px]"
                  :class="taskForm.title ? 'text-text-title' : 'text-text-placeholder'"
                >{{ taskForm.title || '任务标题预览' }}</h3>
                <p
                  class="mt-1.5 line-clamp-2 whitespace-pre-wrap text-[12.5px] leading-[19px]"
                  :class="taskForm.objective ? 'text-text-body' : 'text-text-placeholder'"
                >{{ taskForm.objective || '任务内容会显示在这里，填写后将同步更新预览。' }}</p>

                <div v-if="selectedTags.length > 0" class="mt-2.5 flex flex-wrap gap-1.5">
                  <span
                    v-for="tag in selectedTags"
                    :key="tag.id"
                    class="inline-flex h-5 items-center rounded-md px-2 text-[10.5px] font-semibold text-white"
                    :style="{ backgroundColor: tag.colorHex }"
                  >{{ tag.name }}</span>
                </div>

                <div v-if="Number(taskForm.participantLimit) > 1" class="mt-2 inline-flex h-[22px] items-center rounded-md border border-border bg-muted px-2 text-[11px] text-text-body">
                  多人任务
                </div>

                <div v-if="enabledProofs.length > 0" class="mt-2 flex flex-wrap gap-1.5">
                  <span
                    v-for="proof in enabledProofs"
                    :key="proof.key"
                    class="inline-flex h-6 items-center gap-1 rounded-md border border-border bg-muted px-1.5 text-[11px] text-text-body"
                  >
                    <svg v-if="proof.key === 'photo'" class="h-3 w-3 text-text-placeholder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z" />
                    </svg>
                    <svg v-else-if="proof.key === 'gps'" class="h-3 w-3 text-text-placeholder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                      <path d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
                    </svg>
                    <svg v-else class="h-3 w-3 text-text-placeholder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                    </svg>
                    <span>{{ proof.label }}</span>
                  </span>
                </div>

                <div class="mt-3 flex items-center justify-between gap-2 border-t border-border/70 pt-2.5">
                  <div class="flex items-center gap-1.5 text-[13.5px] font-bold text-primary">
                    <span class="h-2 w-2 rounded-full bg-primary"></span>
                    {{ rewardPreviewText }}
                  </div>
                  <div class="flex items-center gap-1.5">
                    <span v-if="deadlineCountdown" class="inline-flex items-center gap-1 text-[11.5px] text-text-body">
                      <svg class="h-[13px] w-[13px] text-text-placeholder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                      </svg>
                      {{ deadlineCountdown }}
                    </span>
                    <span class="inline-flex h-[26px] w-[26px] items-center justify-center rounded-full bg-primary text-white">
                      <svg class="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="m8.25 4.5 7.5 7.5-7.5 7.5" />
                      </svg>
                    </span>
                  </div>
                </div>
              </div>

              <div class="mt-3.5 border-t border-border/70 pt-1">
                <div class="flex items-center justify-between gap-3 border-b border-border/70 py-1.5 text-[12.5px]">
                  <span class="text-text-placeholder">发布到</span>
                  <span class="text-right font-semibold text-text-title">{{ communityName }}</span>
                </div>
                <div class="flex items-center justify-between gap-3 border-b border-border/70 py-1.5 text-[12.5px]">
                  <span class="text-text-placeholder">参与人数</span>
                  <span class="text-right font-semibold text-text-title">最多 {{ taskForm.participantLimit || 1 }} 人</span>
                </div>
                <div class="flex items-center justify-between gap-3 border-b border-border/70 py-1.5 text-[12.5px]">
                  <span class="text-text-placeholder">结算方式</span>
                  <span class="text-right font-semibold text-text-title">{{ pointsModeLabel }}</span>
                </div>
                <div class="flex items-center justify-between gap-3 border-b border-border/70 py-1.5 text-[12.5px]">
                  <span class="text-text-placeholder">奖励积分</span>
                  <span class="text-right font-semibold text-text-title">{{ rewardPreviewText }}</span>
                </div>
                <div class="flex items-center justify-between gap-3 border-b border-border/70 py-1.5 text-[12.5px]">
                  <span class="text-text-placeholder">领取截止</span>
                  <span class="text-right font-semibold text-text-title">{{ deadlinePreview }}</span>
                </div>
                <div class="flex items-center justify-between gap-3 py-1.5 text-[12.5px]">
                  <span class="text-text-placeholder">提交截止</span>
                  <span class="text-right font-semibold text-text-title">{{ submitDeadlinePreview }}</span>
                </div>
              </div>
            </div>
          </section>

          <!-- 操作 -->
          <section class="rounded-xl border border-border bg-card p-4 shadow-soft">
            <p class="mb-2.5 text-xs leading-[17px] text-text-placeholder">确认任务信息无误后即可发布，发布后将展示在任务广场。</p>
            <div class="flex items-center gap-2.5">
              <PixelButton
                @click="navigateTo('/tasks')"
                variant="secondary"
                size="lg"
                class="w-24 shrink-0"
              >
                取消
              </PixelButton>
              <PixelButton
                @click="publishTask"
                :disabled="!canPublish || isPublishing"
                variant="primary"
                size="lg"
                class="flex-1"
              >
                <span class="inline-flex items-center justify-center gap-1.5">
                  <svg v-if="isPublishing" class="h-[15px] w-[15px] animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
                  </svg>
                  <svg v-else class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 0 0 .75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 0 0-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0 1 12 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 0 1-.673-.38m0 0A2.18 2.18 0 0 1 3 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 0 1 3.413-.387m7.5 0V5.25A2.25 2.25 0 0 0 13.5 3h-3a2.25 2.25 0 0 0-2.25 2.25v.894m7.5 0a48.667 48.667 0 0 0-7.5 0M12 12.75h.008v.008H12v-.008Z" />
                  </svg>
                  <span>{{ isPublishing ? '发布中...' : '发布任务' }}</span>
                </span>
              </PixelButton>
            </div>
          </section>
        </aside>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import PixelButton from '~/components/pixel/PixelButton.vue'
import { createTask, getApiBaseUrl, getCommunityMembers } from '~/utils/api'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'
import { getCurrentBeijingTime } from '~/utils/time'
import { getPointLabel } from '~/utils/display'
import { useCommunityStore } from '~/stores/community'
import { useUserStore } from '~/stores/user'

definePageMeta({
  layout: 'default'
})

const router = useRouter()
const communityStore = useCommunityStore()
const userStore = useUserStore()
const navigateTo = (path: string) => router.push(path)

const pointsMode = ref<'db' | 'chain'>('db')
const rewardMode = ref<'fixed' | 'range'>('fixed')
const communityPointName = computed(
  () => getPointLabel(communityStore.currentCommunity?.pointName)
)
const communityRequiresChain = computed(
  () => communityStore.currentCommunity?.pointsMode === 'chain'
)
const hasSemiBound = computed(
  () => !!(userStore.user as any)?.semi_id || !!(userStore.user as any)?.hasSemi
)

const syncDefaultPointsMode = () => {
  pointsMode.value = communityRequiresChain.value ? 'chain' : 'db'
}

const promptSemiRequired = (message: string) => {
  const go = window.confirm(`${message}\n\n前往设置绑定 Semi？`)
  if (go) navigateTo('/settings')
}

const TASK_DRAFT_KEY = 'mycoseed_task_withdraw_draft'

// 时间输入框引用
const startDateInput = ref<HTMLInputElement | null>(null)
const deadlineInput = ref<HTMLInputElement | null>(null)
const submitDeadlineInput = ref<HTMLInputElement | null>(null)

// 打开日期选择器的方法
const openStartDatePicker = () => {
  if (startDateInput.value) {
    startDateInput.value.focus()
    // 优先使用 showPicker()（现代浏览器支持），否则使用 click()
    if (typeof startDateInput.value.showPicker === 'function') {
      startDateInput.value.showPicker()
    } else {
      startDateInput.value.click()
    }
  }
}

const openDeadlinePicker = () => {
  if (deadlineInput.value) {
    deadlineInput.value.focus()
    // 优先使用 showPicker()（现代浏览器支持），否则使用 click()
    if (typeof deadlineInput.value.showPicker === 'function') {
      deadlineInput.value.showPicker()
    } else {
      deadlineInput.value.click()
    }
  }
}

const openSubmitDeadlinePicker = () => {
  if (submitDeadlineInput.value) {
    submitDeadlineInput.value.focus()
    // 优先使用 showPicker()（现代浏览器支持），否则使用 click()
    if (typeof submitDeadlineInput.value.showPicker === 'function') {
      submitDeadlineInput.value.showPicker()
    } else {
      submitDeadlineInput.value.click()
    }
  }
}

// 任务表单数据
const taskForm = ref({
  title: '',
  objective: '',
  reward: '',
  rewardMin: '',
  rewardMax: '',
  startDate: '',
  deadline: '',
  submitDeadline: '',
  participantLimit: 1,
  submissionInstructions: ''
})

// 证明配置
const proofConfig = ref({
  photo: {
    enabled: false,
    count: '1',
    requirements: ''
  },
  gps: {
    enabled: false,
    accuracy: 'high'
  },
  description: {
    enabled: false,
    minWords: 10,
    prompt: ''
  }
})

// 加载状态
const isPublishing = ref(false)

// 任务标签
const taskTags = ref<{ id: string; name: string; colorHex: string }[]>([])
const selectedTagIds = ref<string[]>([])

const toggleTag = (tagId: string) => {
  const idx = selectedTagIds.value.indexOf(tagId)
  if (idx >= 0) selectedTagIds.value.splice(idx, 1)
  else selectedTagIds.value.push(tagId)
}

// 参与人数错误信息
const participantError = ref('')

// 指定参与人员相关
const assignUser = ref(false)
const selectedUsers = ref<Array<{ id: string; name: string }>>([]) // 改为数组，支持多人
const allUsers = ref<Array<{ id: string; name: string; phone?: string; email?: string }>>([])
const filteredUsers = ref<Array<{ id: string; name: string; phone?: string; email?: string }>>([])
const userSearchQuery = ref('')
const showUserDropdown = ref(false)

// 奖励积分分配模式：'per_person' 每人积分，'total' 总积分
const rewardDistributionMode = ref<'per_person' | 'total'>('per_person')

// 日期校验相关
const minStart = ref('')
const dateError = ref('')

// 选项数据
const photoCountOptions = [
  { label: '1张', value: '1' },
  { label: '2张', value: '2' },
  { label: '3张', value: '3' },
  { label: '4张', value: '4' },
  { label: '5张', value: '5' }
]


// 计算属性
const rewardFieldsValid = computed(() => {
  if (rewardMode.value === 'range') {
    const min = parseInt(String(taskForm.value.rewardMin), 10)
    const max = parseInt(String(taskForm.value.rewardMax), 10)
    return Number.isInteger(min) && Number.isInteger(max) && min >= 1 && min < max
  }
  const reward = parseInt(String(taskForm.value.reward), 10)
  return Number.isInteger(reward) && reward >= 1
})

const canPublish = computed(() => {
  return communityStore.currentCommunityId &&
         taskForm.value.title && 
         taskForm.value.objective && 
         rewardFieldsValid.value && 
         // startDate 现在是可选的，如果为空会使用当前时间
         taskForm.value.deadline &&
         taskForm.value.submitDeadline &&
         // 参与人数校验：必须填写有效的人数
         (!!taskForm.value.participantLimit && taskForm.value.participantLimit >= 1) &&
         // 如果指定了用户，必须选择用户
         (!assignUser.value || selectedUsers.value.length > 0) &&
         // 日期关系校验（没有错误信息）
         !dateError.value
})

// 奖励积分说明文本
const rewardExplanation = computed(() => {
  const limit = taskForm.value.participantLimit || 1
  if (rewardMode.value === 'range') {
    const min = parseInt(String(taskForm.value.rewardMin), 10)
    const max = parseInt(String(taskForm.value.rewardMax), 10)
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || min >= max) {
      return ''
    }
    return `如果都完成任务，则预计支付约 ${min * limit}~${max * limit} ${communityPointName.value}`
  }
  const reward = parseInt(String(taskForm.value.reward), 10) || 0
  if (reward <= 0) {
    return ''
  }
  return `如果都完成任务，则最多支付 ${reward * limit} ${communityPointName.value}`
})

// 右侧实时预览与摘要（仅 UI 展示，不参与提交）
const communityName = computed(() => communityStore.currentCommunity?.name || '未选择社区')
const publisherName = computed(() => userStore.user?.name || userStore.user?.handle || '当前用户')
const publisherInitial = computed(() => publisherName.value.trim().slice(0, 1) || '我')
const selectedTags = computed(() =>
  taskTags.value.filter(tag => selectedTagIds.value.includes(tag.id))
)
const rewardPreviewText = computed(() => {
  if (rewardMode.value === 'range') {
    const min = parseInt(String(taskForm.value.rewardMin), 10)
    const max = parseInt(String(taskForm.value.rewardMax), 10)
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || min >= max) {
      return `${communityPointName.value}待定`
    }
    return `${min}~${max} ${communityPointName.value}`
  }
  const reward = parseInt(String(taskForm.value.reward), 10)
  if (!Number.isInteger(reward) || reward < 1) {
    return `${communityPointName.value}待定`
  }
  return `${reward} ${communityPointName.value}`
})
const pointsModeLabel = computed(() =>
  communityRequiresChain.value || pointsMode.value === 'chain'
    ? '链上积分（NT · Semi）'
    : `社区积分（${communityPointName.value}）`
)
const formatPreviewDate = (value: string) => {
  if (!value) return '未设置'
  const date = new Date(value)
  if (isNaN(date.getTime())) return '未设置'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
const deadlinePreview = computed(() => formatPreviewDate(taskForm.value.deadline))
const submitDeadlinePreview = computed(() => formatPreviewDate(taskForm.value.submitDeadline))
const deadlineCountdown = computed(() => {
  if (!taskForm.value.deadline) return ''
  const date = new Date(taskForm.value.deadline)
  if (isNaN(date.getTime())) return ''
  const diff = date.getTime() - Date.now()
  if (diff <= 0) return '已截止'
  const days = Math.floor(diff / 86400000)
  if (days >= 1) return `${days}天后`
  const hours = Math.max(1, Math.floor(diff / 3600000))
  return `${hours}小时后`
})
const enabledProofs = computed(() => {
  const list: Array<{ key: 'photo' | 'gps' | 'description'; label: string }> = []
  if (proofConfig.value.photo.enabled) list.push({ key: 'photo', label: '照片' })
  if (proofConfig.value.gps.enabled) list.push({ key: 'gps', label: '定位' })
  if (proofConfig.value.description.enabled) list.push({ key: 'description', label: '描述' })
  return list
})

// 校验参与人数
const validateParticipants = () => {
  participantError.value = ''
  const value = taskForm.value.participantLimit
  if (!value || value < 1) {
    participantError.value = '参与人数至少为 1 人'
    return false
  }
  
  // 如果指定了用户，检查选择的用户数量是否超过参与人数限制
  if (assignUser.value && selectedUsers.value.length > value) {
    participantError.value = `选择的用户数量（${selectedUsers.value.length}）不能超过参与人数限制（${value}）`
    return false
  }
  
  return true
}

// 日期校验：任务领取时间（可选，默认为当前时间），领取截止时间不得早于开始时间，提交截止时间不得早于领取截止时间
const validateDates = () => {
  dateError.value = ''
  
  // 验证必填字段：领取截止时间和提交截止时间
  if (!taskForm.value.deadline || !taskForm.value.submitDeadline) {
    dateError.value = '请填写领取截止时间和提交截止时间'
    return false
  }

  const now = new Date()
  
  // 如果未填写任务领取时间，使用当前时间
  const startDateStr = taskForm.value.startDate || getCurrentDateTimeString()
  
  // 解析时间（datetime-local 输入返回的是本地时间字符串 YYYY-MM-DDTHH:mm）
  const start = new Date(startDateStr)
  const deadline = new Date(taskForm.value.deadline)
  const submitDeadline = new Date(taskForm.value.submitDeadline)
  
  // 检查时间是否有效
  if (isNaN(start.getTime()) || isNaN(deadline.getTime()) || isNaN(submitDeadline.getTime())) {
    dateError.value = '时间格式无效'
    return false
  }

  // 验证时间顺序：任务领取时间 < 领取截止时间 < 提交截止时间
  if (start >= deadline) {
    dateError.value = '任务领取时间必须早于领取截止时间'
    return false
  }

  if (deadline >= submitDeadline) {
    dateError.value = '领取截止时间必须早于提交截止时间'
    return false
  }

  return true
}

// 获取当前时间的 datetime-local 格式字符串（北京时间 UTC+8）
// 统一使用 UTC+8 北京时间，不受机器时区影响
const getCurrentDateTimeString = () => {
  return getCurrentBeijingTime()
}

// 监听字段变化做实时校验
watch(() => [taskForm.value.participantLimit, assignUser.value, selectedUsers.value.length], () => {
  validateParticipants()
})

watch(() => [taskForm.value.startDate, taskForm.value.deadline, taskForm.value.submitDeadline], () => {
  validateDates()
})

// 发布任务
const publishTask = async () => {
  if (isPublishing.value) return
  if (!communityStore.currentCommunityId) {
    const toast = useToast()
    toast.add({
      title: '请先选择社区',
      description: '请先通过社区广场或左上角选择社区',
      color: 'red',
    })
    return
  }
  // 最终前再做一轮校验，给出明确提示
  const participantsOK = validateParticipants()
  const datesOK = validateDates()
  
  // 检查是否指定了用户但没有选择
  if (assignUser.value && selectedUsers.value.length === 0) {
    const toast = useToast()
    toast.add({
      title: '请选择指定用户',
      description: '您已开启"指定参与人员"，请至少选择一个用户',
      color: 'red'
    })
    return
  }
  
  // 检查选择的用户数量是否超过参与人数限制
  if (assignUser.value && selectedUsers.value.length > taskForm.value.participantLimit) {
    const toast = useToast()
    toast.add({
      title: '用户数量超出限制',
      description: `选择的用户数量（${selectedUsers.value.length}）不能超过参与人数限制（${taskForm.value.participantLimit}）`,
      color: 'red'
    })
    return
  }

  if (!participantsOK || !datesOK || !canPublish.value) {
    const toast = useToast()
    const description = !participantsOK
      ? (participantError.value || '请检查参与人数配置')
      : (dateError.value || '请确保所有必填项和时间字段填写正确')
    toast.add({
      title: '请检查表单信息',
      description,
      color: 'red'
    })
    return
  }

  isPublishing.value = true
  
  try {
    console.log('[CREATE TASK] 开始创建任务...')
    console.log('[CREATE TASK] 表单数据:', {
      title: taskForm.value.title,
      description: taskForm.value.objective,
      reward: taskForm.value.reward,
      startDate: taskForm.value.startDate,
      deadline: taskForm.value.deadline,
      submitDeadline: taskForm.value.submitDeadline,
      participantLimit: taskForm.value.participantLimit,
      rewardDistributionMode: rewardDistributionMode.value
    })
    
    // 模拟钱包签名和发布
    await new Promise(resolve => setTimeout(resolve, 2000))
    
    // 创建任务
    const baseUrl = getApiBaseUrl()
    console.log('[CREATE TASK] API Base URL:', baseUrl)
    
    // 检查是否指定了用户（多人任务支持多个用户）
    const assignedUserIds = assignUser.value && selectedUsers.value.length > 0 
      ? selectedUsers.value.map(u => u.id) 
      : undefined
    console.log('[CREATE TASK] 指定用户检查:', {
      assignUser: assignUser.value,
      selectedUsers: selectedUsers.value,
      assignedUserIds: assignedUserIds
    })
    
    // 如果未填写任务领取时间，使用当前时间
    const startDate = taskForm.value.startDate || getCurrentDateTimeString()

    if (communityRequiresChain.value) {
      pointsMode.value = 'chain'
    }

    if (pointsMode.value === 'chain' && !hasSemiBound.value) {
      promptSemiRequired('发布链上积分任务前请先绑定 Semi 账号')
      return
    }
    
    const isRange = rewardMode.value === 'range'
    const rewardMin = isRange ? parseInt(String(taskForm.value.rewardMin), 10) : undefined
    const rewardMax = isRange ? parseInt(String(taskForm.value.rewardMax), 10) : undefined
    const taskParams = {
      title: taskForm.value.title,
      description: taskForm.value.objective,
      reward: isRange ? (rewardMax as number) : parseInt(String(taskForm.value.reward), 10),
      startDate: startDate,
      deadline: taskForm.value.deadline,
      submitDeadline: taskForm.value.submitDeadline,
      participantLimit: taskForm.value.participantLimit,
      rewardDistributionMode: rewardDistributionMode.value,
      submissionInstructions: taskForm.value.submissionInstructions || '请按照任务要求完成并提交相关凭证。',
      proofConfig: proofConfig.value,
      assignedUserIds: assignedUserIds,
      communityId: communityStore.currentCommunityId || undefined,  // 所属社区
      tagIds: selectedTagIds.value.length > 0 ? selectedTagIds.value : undefined,  // 标签
      pointsMode: communityRequiresChain.value ? 'chain' : pointsMode.value,
      rewardMode: rewardMode.value,
      rewardMin,
      rewardMax,
    }
    
    console.log('[CREATE TASK] 发送请求参数:', taskParams)
    
    const newTask = await createTask(taskParams, baseUrl)
    
    console.log('[CREATE TASK] 创建成功，返回的任务:', newTask)
    
    // 显示成功消息
    const toast = useToast()
    toast.add({
      title: '任务发布成功！',
      description: '任务已成功发布到区块链网络',
      color: 'green'
    })
    
    // 跳转到任务列表
    console.log('[CREATE TASK] 准备跳转到任务列表...')
    await navigateTo('/tasks')
    console.log('[CREATE TASK] 跳转完成')
  } catch (error: any) {
    console.error('[CREATE TASK] 发布任务失败:', error)
    console.error('[CREATE TASK] 错误详情:', {
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    })

    if (error?.code === 'SEMI_REQUIRED' || /绑定 Semi/i.test(String(error?.message || ''))) {
      promptSemiRequired(error?.message || '发布链上积分任务前请先绑定 Semi 账号')
      return
    }
    
    const toast = useToast()
    const errorMessage = error instanceof Error ? error.message : '请稍后重试'
    toast.add({
      title: '发布失败',
      description: errorMessage,
      color: 'red'
    })
  } finally {
    console.log('[CREATE TASK] 完成，重置发布状态')
    isPublishing.value = false
  }
}

// 加载用户列表（仅当前社区成员）
const loadUsers = async () => {
  try {
    const baseUrl = getApiBaseUrl()
    const communityId = communityStore.currentCommunityId
    
    if (!communityId) {
      console.warn('未选择社区，无法加载用户列表')
      allUsers.value = []
      filteredUsers.value = []
      return
    }
    
    // 获取当前社区成员列表
    const members = await getCommunityMembers(communityId, baseUrl)
    // 转换为用户列表格式
    allUsers.value = members.map(m => ({
      id: m.userId,
      name: m.name || '未命名',
      phone: undefined,
      email: undefined
    }))
    filteredUsers.value = allUsers.value

    // 如果当前处于草稿回填的“指定用户”状态，补齐 name
    if (assignUser.value && selectedUsers.value.length > 0) {
      selectedUsers.value = selectedUsers.value.map(u => {
        const found = allUsers.value.find(x => x.id === u.id)
        return { id: u.id, name: found?.name || u.name || '未知用户' }
      })
    }
  } catch (error) {
    console.error('加载用户列表失败:', error)
    allUsers.value = []
    filteredUsers.value = []
  }
}

// 加载任务标签
const loadTaskTags = async () => {
  try {
    const communityId = communityStore.currentCommunityId
    if (!communityId) return
    const api = useApi()
    taskTags.value = await api.listTaskTags(communityId)
  } catch (error) {
    console.error('加载任务标签失败:', error)
  }
}

// 过滤用户
const filterUsers = () => {
  if (!userSearchQuery.value.trim()) {
    filteredUsers.value = allUsers.value
  } else {
    const query = userSearchQuery.value.toLowerCase()
    filteredUsers.value = allUsers.value.filter(user => 
      user.name.toLowerCase().includes(query) ||
      user.phone?.toLowerCase().includes(query) ||
      user.email?.toLowerCase().includes(query)
    )
  }
}

// 检查用户是否已选择
const isUserSelected = (userId: string) => {
  return selectedUsers.value.some(u => u.id === userId)
}

// 选择用户（支持多人）
const selectUser = (user: { id: string; name: string }) => {
  // 检查是否已选择
  if (isUserSelected(user.id)) {
    return
  }
  
  // 检查是否超过参与人数限制
  if (selectedUsers.value.length >= taskForm.value.participantLimit) {
    const toast = useToast()
    toast.add({
      title: '已达到人数限制',
      description: `最多只能选择 ${taskForm.value.participantLimit} 个用户`,
      color: 'red'
    })
    return
  }
  
  console.log('[SELECT USER] 选择用户:', user)
  selectedUsers.value.push(user)
  userSearchQuery.value = ''
  showUserDropdown.value = false
  console.log('[SELECT USER] selectedUsers.value:', selectedUsers.value)
}

// 移除用户
const removeUser = (index: number) => {
  selectedUsers.value.splice(index, 1)
}

// 点击外部关闭下拉列表
const handleClickOutside = (event: MouseEvent) => {
  const target = event.target as HTMLElement
  if (!target.closest('.user-selector-container')) {
    showUserDropdown.value = false
  }
}

// 监听社区变化，重新加载用户列表
watch(
  () => communityStore.currentCommunity?.pointsMode,
  () => {
    syncDefaultPointsMode()
  },
  { immediate: true }
)

watch(() => communityStore.currentCommunityId, () => {
  syncDefaultPointsMode()
  loadUsers()
  if (assignUser.value) {
    // 清空已选择的用户（因为可能不属于新社区）
    selectedUsers.value = []
  }
  loadTaskTags()
  selectedTagIds.value = []
})

// 初始化最小开始时间
onMounted(() => {
  const now = new Date()
  now.setSeconds(0, 0)
  // datetime-local 需要到分钟的字符串：YYYY-MM-DDTHH:MM
  minStart.value = now.toISOString().slice(0, 16)
  
  // 加载用户列表
  loadUsers()

  // 加载任务标签
  loadTaskTags()

  // 如果是从“撤回”进入，自动恢复草稿
  try {
    if (typeof window !== 'undefined') {
      const raw = sessionStorage.getItem(TASK_DRAFT_KEY)
      if (raw) {
        const draft = JSON.parse(raw || '{}') || {}
        // 切到对应社区
        if (draft.communityId && typeof draft.communityId === 'string') {
          communityStore.setCurrentCommunity(draft.communityId)
        }
        taskForm.value.title = draft.title || ''
        taskForm.value.objective = draft.description || ''
        taskForm.value.reward = draft.reward != null ? String(draft.reward) : ''
        taskForm.value.startDate = draft.startDate || ''
        taskForm.value.deadline = draft.deadline || ''
        taskForm.value.submitDeadline = draft.submitDeadline || ''
        taskForm.value.participantLimit = Number(draft.participantLimit || 1)
        taskForm.value.submissionInstructions = draft.submissionInstructions || ''
        if (draft.proofConfig) {
          proofConfig.value = draft.proofConfig
        }

        // 指定用户
        const ids: string[] = Array.isArray(draft.assignedUserIds) ? draft.assignedUserIds : []
        if (ids.length > 0) {
          assignUser.value = true
          // loadUsers 是异步的，这里先塞入 id；等用户列表加载后会自动显示名称
          selectedUsers.value = ids.map((id: string) => ({ id, name: '加载中...' }))
        }

        // 用完即清，避免下次误触发
        sessionStorage.removeItem(TASK_DRAFT_KEY)

        const toast = useToast()
        toast.add({
          title: '已恢复草稿',
          description: '你可以继续修改并重新发布',
          color: 'green'
        })
      }
    }
  } catch (e) {
    // 忽略草稿解析错误
  }
  
  // 添加点击外部关闭下拉列表的事件监听
  if (typeof window !== 'undefined') {
    document.addEventListener('click', handleClickOutside)
  }
})
</script>

