<template>
  <div class="min-h-screen bg-background">
    <div class="mx-auto w-full max-w-[900px] pb-8">
      <!-- 页面标题 -->
      <div class="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div class="min-w-0">
          <button
            type="button"
            class="mb-2.5 inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-text-body transition-colors hover:border-border-strong hover:bg-muted hover:text-text-title"
            @click="navigateTo(`/tasks/${taskId}`)"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
            </svg>
            <span>返回任务详情</span>
          </button>
          <h1 class="text-2xl font-semibold leading-8 text-text-title">提交任务</h1>
          <p class="mt-0.5 text-[13px] leading-5 text-text-body">
            <span v-if="requiresFileUpload">请上传您的任务完成证明和相关文件</span>
            <span v-else-if="requiresDescription">请填写任务完成说明</span>
            <span v-else>请提交任务</span>
          </p>
        </div>
        <span
          v-if="task.title && !loading"
          class="inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium text-text-body"
        >
          <span class="h-[7px] w-[7px] rounded-full bg-primary"></span>
          待提交凭证
        </span>
      </div>

      <!-- Loading State -->
      <div v-if="loading" class="rounded-xl border border-border bg-card px-5 py-12 text-center shadow-soft">
        <div class="animate-pulse text-sm text-text-body">加载中...</div>
      </div>

      <!-- 提交表单 -->
      <template v-else>
        <form @submit.prevent="submitForm" class="space-y-4">
          <!-- 卡片 1：任务信息 / 提交说明 -->
          <section class="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
            <div class="flex items-center gap-2.5 border-b border-border px-4 py-3.5 sm:px-5">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9 12h3.75M9 15h3.75M9 18h3.75m3-6v7.5M7.5 3h9a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-9a2.25 2.25 0 0 1-2.25-2.25V5.25A2.25 2.25 0 0 1 7.5 3Z" />
                </svg>
              </span>
              <div class="min-w-0">
                <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">任务信息</h2>
                <p class="mt-px text-xs leading-[17px] text-text-placeholder">任务内容、奖励与提交说明</p>
              </div>
            </div>
            <div class="space-y-4 p-4 sm:p-5">
              <div>
                <h3 class="text-[15px] font-semibold leading-[21px] text-text-title">{{ task.title }}</h3>
                <p class="mt-1.5 whitespace-pre-wrap text-[13px] leading-[21px] text-text-body">{{ task.description }}</p>
              </div>

              <div class="flex flex-wrap items-center gap-3 rounded-[10px] border border-border bg-muted p-3.5">
                <span class="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-primary-soft px-2.5 text-[13px] font-semibold text-primary">
                  <span class="h-[7px] w-[7px] rounded-full bg-primary"></span>
                  {{ task.reward }} {{ taskRewardSymbol }}
                </span>
                <div class="flex min-w-0 flex-col gap-1 text-xs leading-[17px] text-text-body">
                  <span>领取截止: {{ formatDate(task.deadline) }}</span>
                  <span>提交截止: {{ formatDate(task.submitDeadline || task.deadline) }}</span>
                </div>
              </div>

              <div class="h-px bg-border/70"></div>

              <div>
                <div class="mb-2 flex items-center gap-1.5 text-[13px] font-semibold leading-[18px] text-text-title">
                  <span class="h-[13px] w-[3px] rounded-sm bg-primary"></span>
                  <span>提交说明</span>
                </div>
                <div class="whitespace-pre-wrap rounded-[10px] border border-border bg-muted px-3.5 py-3 text-[13px] leading-5 text-text-body">
                  {{ task.submissionInstructions || '请按照任务要求完成并提交相关凭证。' }}
                </div>
              </div>

              <!-- 任务感想（上链备注，最多32字，可修改） -->
              <div>
                <label class="mb-1.5 block text-[13px] font-semibold leading-[18px] text-text-title">
                  任务感想（会随交易记录一起上链，最多32字，可修改）
                </label>
                <input
                  v-model="receiverRemark"
                  :maxlength="32"
                  class="h-10 w-full rounded-lg border border-border bg-input-bg px-3 text-[13.5px] text-text-title placeholder:text-text-placeholder transition-colors focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/10"
                  placeholder="写一句感想吧"
                />
                <p class="mt-1.5 text-xs leading-[17px] text-text-placeholder">{{ receiverRemark.length }} / 32</p>
              </div>
            </div>
          </section>

          <!-- 卡片 2：照片证据（文件上传） -->
          <section v-if="requiresFileUpload" class="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
            <div class="flex items-center gap-2.5 border-b border-border px-4 py-3.5 sm:px-5">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z" />
                  <path d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z" />
                </svg>
              </span>
              <div class="min-w-0">
                <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">照片证据</h2>
                <p class="mt-px text-xs leading-[17px] text-text-placeholder">上传任务完成证明文件，支持点击选择或拖拽</p>
              </div>
            </div>
            <div class="space-y-4 p-4 sm:p-5">
              <!-- 已保存的文件（撤回后从服务器恢复） -->
              <div v-if="savedProofFiles.length > 0" class="space-y-2">
                <label class="block text-[13px] font-semibold leading-[18px] text-text-title">
                  已保存的文件
                </label>
                <div
                  v-for="(file, index) in savedProofFiles"
                  :key="`saved-${index}`"
                  class="rounded-[10px] border border-border bg-muted p-3"
                >
                  <div class="flex items-center gap-3">
                    <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-text-body">
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                      </svg>
                    </span>
                    <div class="min-w-0 flex-1">
                      <div class="truncate text-[13px] font-medium leading-[18px] text-text-title">{{ file.name || '已上传文件' }}</div>
                      <a
                        :href="file.url"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="text-xs text-primary underline"
                      >查看</a>
                    </div>
                    <PixelButton
                      @click="removeSavedProofFile(index)"
                      variant="danger"
                      size="sm"
                    >
                      移除
                    </PixelButton>
                  </div>
                </div>
              </div>

              <!-- 主要证明文件 -->
              <div>
                <label class="mb-1.5 block text-[13px] font-semibold leading-[18px] text-text-title">
                  主要证明文件 <span class="text-destructive">*</span>
                </label>
                <div
                  @click="triggerFileInput('main')"
                  class="flex cursor-pointer flex-col items-center justify-center rounded-[10px] border border-dashed bg-muted px-4 py-7 text-center transition-all"
                  :class="dragOver ? 'border-primary bg-primary-soft ring-[3px] ring-primary/10' : 'border-border-strong hover:border-primary hover:bg-primary-soft/50'"
                  @dragover.prevent="dragOver = true"
                  @dragleave="dragOver = false"
                  @drop.prevent="handleFileDrop($event, 'main')"
                >
                  <span class="mb-2.5 flex h-10 w-10 items-center justify-center rounded-lg border border-[#BFDBFE] bg-primary-soft text-primary">
                    <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                    </svg>
                  </span>
                  <p class="text-[13px] font-semibold leading-[18px] text-text-title">点击上传或拖拽文件到此处</p>
                  <p class="mt-1 text-xs leading-[17px] text-text-placeholder">支持 {{ allowedFileTypesText }} 格式</p>
                  <p class="mt-0.5 text-xs leading-[17px] text-text-placeholder">最大 10MB</p>
                </div>
                <input
                  ref="mainFileInput"
                  type="file"
                  class="hidden"
                  :accept="allowedFileTypes"
                  @change="handleFileSelect($event, 'main')"
                />

                <!-- 已选择的文件 -->
                <div v-if="selectedFiles.main" class="mt-3 rounded-[10px] border border-[#BFDBFE] bg-primary-soft p-3">
                  <div class="flex items-center gap-3">
                    <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#BFDBFE] bg-card text-primary">
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                      </svg>
                    </span>
                    <div class="min-w-0 flex-1">
                      <div class="truncate text-[13px] font-medium leading-[18px] text-text-title">{{ selectedFiles.main.name }}</div>
                      <div class="text-xs leading-[17px] text-text-placeholder">({{ formatFileSize(selectedFiles.main.size) }})</div>
                    </div>
                    <PixelButton
                      @click="removeFile('main')"
                      variant="danger"
                      size="sm"
                    >
                      移除
                    </PixelButton>
                  </div>
                </div>
              </div>

              <!-- 附加文件 -->
              <div>
                <label class="mb-1.5 block text-[13px] font-semibold leading-[18px] text-text-title">
                  附加文件 (可选)
                </label>
                <div
                  @click="triggerFileInput('additional')"
                  class="flex cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-dashed border-border-strong bg-muted px-4 py-4 text-center transition-all hover:border-primary hover:bg-primary-soft/50"
                >
                  <svg class="h-4 w-4 text-text-placeholder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 4.5v15m7.5-7.5h-15" />
                  </svg>
                  <p class="text-[13px] font-medium leading-[18px] text-text-body">添加更多文件</p>
                </div>
                <input
                  ref="additionalFileInput"
                  type="file"
                  multiple
                  class="hidden"
                  :accept="allowedFileTypes"
                  @change="handleFileSelect($event, 'additional')"
                />

                <!-- 已选择的附加文件 -->
                <div v-if="selectedFiles.additional.length > 0" class="mt-3 space-y-2">
                  <div
                    v-for="(file, index) in selectedFiles.additional"
                    :key="index"
                    class="rounded-[10px] border border-border bg-muted p-3"
                  >
                    <div class="flex items-center gap-3">
                      <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-text-body">
                        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                        </svg>
                      </span>
                      <div class="min-w-0 flex-1">
                        <div class="truncate text-[13px] font-medium leading-[18px] text-text-title">{{ file.name }}</div>
                        <div class="text-xs leading-[17px] text-text-placeholder">({{ formatFileSize(file.size) }})</div>
                      </div>
                      <PixelButton
                        @click="removeFile('additional', index)"
                        variant="danger"
                        size="sm"
                      >
                        移除
                      </PixelButton>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- 卡片 3：位置定位 -->
          <section v-if="requiresGPS" class="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
            <div class="flex items-center gap-2.5 border-b border-border px-4 py-3.5 sm:px-5">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                  <path d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
                </svg>
              </span>
              <div class="min-w-0">
                <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">位置定位</h2>
                <p class="mt-px text-xs leading-[17px] text-text-placeholder">提交时需获取当前位置信息以完成验证</p>
              </div>
            </div>
            <div class="p-4 sm:p-5">
              <!-- 未获取位置 -->
              <div v-if="!gpsLocation.latitude" class="space-y-3 rounded-[10px] border border-border bg-muted p-4">
                <p class="text-[13px] leading-[18px] text-text-body">此任务要求提供位置信息</p>
                <PixelButton
                  @click="getGPSLocation"
                  :disabled="isGettingLocation"
                  variant="primary"
                  size="lg"
                  :block="true"
                >
                  <span class="inline-flex items-center justify-center gap-1.5">
                    <svg class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                      <path d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
                    </svg>
                    <span>{{ isGettingLocation ? '获取位置中...' : '获取位置' }}</span>
                  </span>
                </PixelButton>
                <p v-if="locationError" class="text-xs leading-[17px] text-destructive">
                  {{ locationError }}
                </p>
              </div>

              <!-- 已获取位置 -->
              <div v-else class="rounded-[10px] border border-success/40 bg-success-soft p-4">
                <div class="mb-2.5 flex items-center gap-2">
                  <span class="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-success text-white">
                    <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="m4.5 12.75 6 6 9-13.5" />
                    </svg>
                  </span>
                  <span class="text-[13px] font-semibold leading-[18px] text-success">位置已获取</span>
                </div>
                <div class="space-y-1 text-xs leading-[18px] text-text-body">
                  <div>纬度: {{ gpsLocation.latitude?.toFixed(6) }}</div>
                  <div>经度: {{ gpsLocation.longitude?.toFixed(6) }}</div>
                  <div v-if="gpsLocation.accuracy">精度: ±{{ Math.round(gpsLocation.accuracy) }}米</div>
                </div>
                <PixelButton
                  @click="clearLocation"
                  variant="secondary"
                  size="sm"
                  class="mt-3"
                >
                  重新获取
                </PixelButton>
              </div>
            </div>
          </section>

          <!-- 卡片 4：文字描述 -->
          <section v-if="requiresDescription" class="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
            <div class="flex items-center gap-2.5 border-b border-border px-4 py-3.5 sm:px-5">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                </svg>
              </span>
              <div class="min-w-0">
                <h2 class="text-[14.5px] font-semibold leading-5 text-text-title">文字描述</h2>
                <p class="mt-px text-xs leading-[17px] text-text-placeholder">说明任务完成情况与主要工作内容</p>
              </div>
            </div>
            <div class="p-4 sm:p-5">
              <label class="mb-1.5 block text-[13px] font-semibold leading-[18px] text-text-title">
                提交说明 <span class="text-destructive">*</span>
              </label>
              <textarea
                v-model="submissionDescription"
                :placeholder="task.proofConfig?.description?.prompt || '请详细描述您完成的任务内容，包括主要工作、技术实现、遇到的问题和解决方案等...'"
                rows="6"
                class="block w-full resize-y rounded-lg border border-border bg-input-bg px-3 py-2.5 text-[13.5px] leading-5 text-text-title placeholder:text-text-placeholder transition-colors focus:border-primary focus:bg-card focus:outline-none focus:ring-[3px] focus:ring-primary/10"
              />
              <p
                v-if="task.proofConfig?.description?.minWords"
                class="mt-2 text-xs leading-[17px]"
                :class="isValidDescription ? 'text-text-placeholder' : 'text-destructive'"
              >
                最少字数: {{ task.proofConfig.description.minWords }} 字
                <span v-if="submissionDescription.trim().length > 0">
                  (当前: {{ submissionDescription.trim().length }} 字)
                </span>
                <span v-if="!isValidDescription" class="mt-1.5 flex items-center gap-1">
                  <svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" />
                  </svg>
                  <span>字数不足，请至少输入 {{ task.proofConfig.description.minWords }} 字</span>
                </span>
              </p>
            </div>
          </section>
        </form>

        <!-- 操作 -->
        <section class="mt-4 rounded-xl border border-border bg-card p-4 shadow-soft sm:p-5">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div class="flex-1 text-xs leading-[17px] text-text-placeholder" v-if="!canSubmit">
              <span v-if="isSubmissionOverdue">已超过提交截止时间</span>
              <span v-else-if="requiresFileUpload && !selectedFiles.main && savedProofFiles.length === 0">请上传文件</span>
              <span v-else-if="requiresDescription && !isValidDescription">请填写说明（最少{{ task.proofConfig?.description?.minWords || 10 }}字）</span>
              <span v-else-if="requiresGPS && !gpsLocation.latitude">请获取位置</span>
            </div>
            <div class="flex-1" v-else />
            <div class="flex items-center gap-2.5">
              <PixelButton
                @click="navigateTo(`/tasks/${taskId}`)"
                variant="secondary"
                size="lg"
                :block="false"
                class="w-24 shrink-0"
              >
                取消
              </PixelButton>
              <PixelButton
                type="submit"
                variant="primary"
                size="lg"
                :block="false"
                :disabled="!canSubmit || isSubmitting"
                @click="submitForm"
                class="flex-1 sm:min-w-[140px] sm:flex-none"
              >
                <span class="inline-flex items-center justify-center gap-1.5">
                  <svg v-if="isSubmitting" class="h-[15px] w-[15px] animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
                  </svg>
                  <svg v-else class="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5" />
                  </svg>
                  <span>{{ isSubmitting ? '提交中...' : '提交任务' }}</span>
                </span>
              </PixelButton>
            </div>
          </div>
        </section>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getTaskById, getApiBaseUrl, submitProof, uploadProofFile, type ProofData } from '~/utils/api'
import { useToast } from '~/composables/useToast'
import PixelButton from '~/components/pixel/PixelButton.vue'
import { getTaskRewardSymbol } from '~/utils/display'
import type { Task } from '~/utils/api'
import { formatBeijingTime, parseBeijingTime, getCurrentBeijingDate } from '~/utils/time'
import { buildSubmitFormRestore, type ProofFileRef } from '~/utils/taskProof'

// 获取路由参数
const route = useRoute()
const router = useRouter()
const taskId = (route.query.id || route.params.id) as string  // UUID是字符串，不需要parseInt
const toast = useToast()
const loading = ref(true)

// 响应式数据
const selectedFiles = ref<{
  main: File | null
  additional: File[]
}>({
  main: null,
  additional: []
})
const submissionDescription = ref('')
const receiverRemark = ref('')
const savedProofFiles = ref<ProofFileRef[]>([])
const isSubmitting = ref(false)
const dragOver = ref(false)
const taskRewardSymbol = ref('积分') // 任务奖励的积分符号

const SUBMIT_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000

type SubmitDraft = {
  description: string
  savedAt: number
}

function getSubmitDraftKey(id: string) {
  return `task_submit_draft_${id}`
}

let draftSaveTimer: ReturnType<typeof setTimeout> | null = null
let restoringDraft = false

function saveSubmitDraft(description: string) {
  if (typeof window === 'undefined') return
  const trimmed = description.trim()
  const key = getSubmitDraftKey(taskId)
  if (!trimmed) {
    localStorage.removeItem(key)
    return
  }
  const payload: SubmitDraft = { description: trimmed, savedAt: Date.now() }
  localStorage.setItem(key, JSON.stringify(payload))
}

function clearSubmitDraft() {
  if (typeof window === 'undefined') return
  localStorage.removeItem(getSubmitDraftKey(taskId))
}

function getLocalDraftDescription(): string | undefined {
  if (typeof window === 'undefined') return undefined
  const raw = localStorage.getItem(getSubmitDraftKey(taskId))
  if (!raw) return undefined
  try {
    const draft = JSON.parse(raw) as SubmitDraft
    if (!draft?.description?.trim()) return undefined
    if (draft.savedAt && Date.now() - draft.savedAt > SUBMIT_DRAFT_TTL_MS) return undefined
    return draft.description.trim()
  } catch {
    return undefined
  }
}

function applyProofRestore(taskData: Task) {
  const restore = buildSubmitFormRestore({
    localDescription: getLocalDraftDescription(),
    proof: taskData.proof,
    receiverRemark: taskData.receiverRemark,
  })

  if (restore.source === 'local') {
    submissionDescription.value = restore.description
    return 'local'
  }

  if (restore.source === 'server') {
    submissionDescription.value = restore.description
    savedProofFiles.value = [...restore.files]
    if (restore.gps) {
      gpsLocation.value = {
        latitude: restore.gps.latitude,
        longitude: restore.gps.longitude,
        accuracy: restore.gps.accuracy ?? null,
        timestamp: restore.gps.timestamp ? new Date(restore.gps.timestamp).getTime() : Date.now(),
      }
    }
    if (restore.receiverRemark) {
      receiverRemark.value = restore.receiverRemark
    }
    return 'server'
  }

  return 'none'
}

function removeSavedProofFile(index: number) {
  savedProofFiles.value.splice(index, 1)
}

watch(submissionDescription, (val) => {
  if (restoringDraft) return
  if (draftSaveTimer) clearTimeout(draftSaveTimer)
  draftSaveTimer = setTimeout(() => saveSubmitDraft(val), 300)
})

onBeforeUnmount(() => {
  if (draftSaveTimer) clearTimeout(draftSaveTimer)
})

// 文件输入引用
const mainFileInput = ref<HTMLInputElement | null>(null)
const additionalFileInput = ref<HTMLInputElement | null>(null)

// 任务数据
const task = ref<{
  id: string | number
  title: string
  description: string
  reward: number
  deadline: string
  submitDeadline?: string
  submissionInstructions: string
  proofConfig?: any
}>({
  id: taskId,
  title: '',
  description: '',
  reward: 0,
  deadline: '',
  submitDeadline: '',
  submissionInstructions: '请按照任务要求完成并提交相关凭证。',
  proofConfig: null
})

// 加载任务详情
const loadTask = async () => {
  loading.value = true
  try {
    const baseUrl = getApiBaseUrl()
    const taskData = await getTaskById(taskId, baseUrl)
    if (!taskData) {
      toast.add({
        title: '任务不存在',
        description: '无法找到该任务',
        color: 'red'
      })
      router.push('/tasks')
      return
    }

    if (!['claimed', 'unsubmit'].includes(taskData.status)) {
      toast.add({
        title: '无法提交',
        description: taskData.status === 'submitted' ? '任务已提交，如需修改请先撤回' : '当前任务状态不允许提交',
        color: 'red'
      })
      router.push(`/tasks/${taskData.id || taskId}`)
      return
    }
    
    // 转换API数据为页面需要的格式
    task.value = {
      id: taskData.id,
      title: taskData.title,
      description: taskData.description,
      reward: taskData.reward,
      deadline: taskData.deadline || taskData.createdAt,
      submitDeadline: taskData.submitDeadline || taskData.deadline || taskData.createdAt,
      submissionInstructions: taskData.submissionInstructions || '请按照任务要求完成并提交相关凭证。',
      proofConfig: taskData.proofConfig || null
    }

    const restoreSource = applyProofRestore(taskData)
    if (restoreSource === 'local') {
      toast.add({
        title: '已恢复上次编辑内容',
        description: '提交说明草稿已从本地恢复',
        color: 'green'
      })
    } else if (restoreSource === 'server') {
      toast.add({
        title: '已恢复已提交内容',
        description: '可在此基础上继续编辑后重新提交',
        color: 'green'
      })
    }
    
    // 获取任务奖励的积分符号
    taskRewardSymbol.value = await getTaskRewardSymbol(taskData)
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

// 默认生成「任务感想」（不带 task_id，短时间格式），用户可编辑覆盖
watch(
  () => task.value?.title,
  (title) => {
    if (!title) return
    if (receiverRemark.value.trim()) return

    const now = new Date()
    const mm = String(now.getMonth() + 1).padStart(2, '0')
    const dd = String(now.getDate()).padStart(2, '0')
    const hh = String(now.getHours()).padStart(2, '0')
    const mi = String(now.getMinutes()).padStart(2, '0')
    const shortTime = `${mm}${dd}-${hh}:${mi}`
    receiverRemark.value = `完成任务：《${title}》${shortTime}`.slice(0, 32)
  },
  { immediate: true }
)

// 判断是否需要文件上传
const requiresFileUpload = computed(() => {
  const config = task.value.proofConfig
  if (!config) return false
  
  // 如果启用了照片证据，需要文件上传
  if (config.photo?.enabled) return true
  
  return false
})

// 判断是否需要GPS定位验证
const requiresGPS = computed(() => {
  const config = task.value.proofConfig
  if (!config) return false
  
  // 如果启用了GPS定位，需要位置验证
  return config.gps?.enabled === true
})

// 判断是否需要文字描述
const requiresDescription = computed(() => {
  const config = task.value.proofConfig
  if (!config) return false
  
  // 如果启用了文字描述，需要填写说明
  return config.description?.enabled === true
})

// GPS位置数据
const gpsLocation = ref<{
  latitude: number | null
  longitude: number | null
  accuracy: number | null
  timestamp: number | null
}>({
  latitude: null,
  longitude: null,
  accuracy: null,
  timestamp: null
})

const isGettingLocation = ref(false)
const locationError = ref('')

const clearLocation = () => {
  gpsLocation.value = { latitude: null, longitude: null, accuracy: null, timestamp: null }
  locationError.value = ''
}

const getGPSLocation = async () => {
  isGettingLocation.value = true
  locationError.value = ''

  if (!navigator.geolocation) {
    locationError.value = '您的浏览器不支持定位功能，请使用现代浏览器'
    isGettingLocation.value = false
    return
  }

  try {
    const position = await new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: task.value.proofConfig?.gps?.accuracy === 'high',
        timeout: 15000,
        maximumAge: 0
      })
    })

    gpsLocation.value = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy || null,
      timestamp: position.timestamp
    }
  } catch (error: any) {
    console.error('获取位置失败:', error)
    if (error.code === 1) {
      locationError.value = '位置权限被拒绝，请在浏览器设置中允许位置访问'
    } else if (error.code === 2) {
      locationError.value = '无法获取位置信息，请检查设备定位是否开启'
    } else if (error.code === 3) {
      locationError.value = '获取位置超时，请重试'
    } else {
      locationError.value = error.message || '无法获取您的位置，请检查位置权限设置'
    }
  } finally {
    isGettingLocation.value = false
  }
}

// 验证文字描述是否符合最小字数要求
const isValidDescription = computed(() => {
  if (!requiresDescription.value) return true
  
  const minWords = task.value.proofConfig?.description?.minWords || 0
  const currentLength = submissionDescription.value.trim().length
  
  return currentLength >= minWords
})

const isSubmissionOverdue = computed(() => {
  if (!task.value.submitDeadline) return false
  const submitDeadline = parseBeijingTime(task.value.submitDeadline)
  if (!submitDeadline) return false
  return getCurrentBeijingDate().getTime() > submitDeadline.getTime()
})

// 计算属性
const canSubmit = computed(() => {
  if (isSubmissionOverdue.value) return false

  // 如果需要文件上传，则必须上传文件或保留已保存文件
  if (requiresFileUpload.value) {
    const hasFile = selectedFiles.value.main !== null || savedProofFiles.value.length > 0
    const hasGPS = requiresGPS.value ? (gpsLocation.value.latitude !== null && gpsLocation.value.longitude !== null) : true
    const hasDescription = requiresDescription.value ? isValidDescription.value : true
    return hasFile && hasGPS && hasDescription
  }
  
  // 如果需要GPS定位，必须获取位置
  if (requiresGPS.value) {
    return gpsLocation.value.latitude !== null && gpsLocation.value.longitude !== null
  }
  
  // 如果需要文字描述，必须填写说明并满足最小字数
  if (requiresDescription.value) {
    return isValidDescription.value
  }
  
  // 如果没有任何要求，可以直接提交
  return true
})

// 根据 proofConfig 动态生成允许的文件类型
const allowedFileTypes = computed(() => {
  const types: string[] = []
  
  // 始终允许文档格式
  types.push('.pdf', '.doc', '.docx', '.txt')
  
  // 如果启用了照片要求，添加图片格式
  if (task.value.proofConfig?.photo?.enabled) {
    types.push('.png', '.jpg', '.jpeg', '.gif', '.webp')
  }
  
  // 如果只有文字描述要求，也允许文档格式（已经在上面添加了）
  
  return types.join(',')
})

// 生成文件类型提示文本
const allowedFileTypesText = computed(() => {
  const parts: string[] = []
  
  // 文档格式
  const docFormats = ['PDF', 'DOC', 'DOCX', 'TXT']
  parts.push(docFormats.join(', '))
  
  // 如果启用了照片要求，添加图片格式
  if (task.value.proofConfig?.photo?.enabled) {
    const imageFormats = ['PNG', 'JPG', 'JPEG']
    parts.push(imageFormats.join(', '))
  }
  
  return parts.join(', ')
})

// 触发文件输入
const triggerFileInput = (type: 'main' | 'additional') => {
  if (type === 'main') {
    mainFileInput.value?.click()
  } else {
    additionalFileInput.value?.click()
  }
}

// 处理文件选择
const handleFileSelect = (event: Event, type: 'main' | 'additional') => {
  const target = event.target as HTMLInputElement
  const files = Array.from(target.files || [])
  if (type === 'main') {
    selectedFiles.value.main = files[0] || null
  } else {
    selectedFiles.value.additional = [...selectedFiles.value.additional, ...files]
  }
}

// 处理文件拖拽
const handleFileDrop = (event: DragEvent, type: 'main' | 'additional') => {
  dragOver.value = false
  const files = Array.from(event.dataTransfer?.files || [])
  if (type === 'main') {
    selectedFiles.value.main = files[0] || null
  } else {
    selectedFiles.value.additional = [...selectedFiles.value.additional, ...files]
  }
}

// 移除文件
const removeFile = (type: 'main' | 'additional', index?: number) => {
  if (type === 'main') {
    selectedFiles.value.main = null
  } else if (index !== undefined) {
    selectedFiles.value.additional.splice(index, 1)
  }
}

// 格式化文件大小
const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

// 格式化日期
// 统一使用 UTC+8 北京时间显示，不受机器时区影响
const formatDate = (dateString: string | undefined): string => {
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

// 提交表单
const submitForm = async () => {
  if (isSubmitting.value) return
  if (!canSubmit.value) return

  isSubmitting.value = true
  
  try {
    const baseUrl = getApiBaseUrl()
    
    let proofData: ProofData = {
      description: '',
      files: [],
      submittedAt: new Date().toISOString()
    }

    if (requiresGPS.value && gpsLocation.value.latitude && gpsLocation.value.longitude) {
      proofData.gps = {
        latitude: gpsLocation.value.latitude,
        longitude: gpsLocation.value.longitude,
        accuracy: gpsLocation.value.accuracy,
        timestamp: new Date(gpsLocation.value.timestamp!).toISOString()
      }
    }

    if (requiresDescription.value && submissionDescription.value.trim()) {
      proofData.description = submissionDescription.value.trim()
    }

    if (requiresFileUpload.value && (selectedFiles.value.main || selectedFiles.value.additional.length > 0 || savedProofFiles.value.length > 0)) {
      const fileEntries = savedProofFiles.value.map(f => ({
        url: f.url,
        hash: f.hash,
        name: f.name || '文件',
        size: f.size,
        type: f.type,
      }))

      const filesToUpload: File[] = []
      if (selectedFiles.value.main) filesToUpload.push(selectedFiles.value.main)
      filesToUpload.push(...selectedFiles.value.additional)

      if (filesToUpload.length > 0) {
        try {
          const uploadedFiles = await uploadProofFile(filesToUpload, String(taskId), baseUrl)
          fileEntries.push(...uploadedFiles.map(f => ({
            url: f.url,
            hash: f.hash,
            name: f.name,
            size: f.size,
            type: f.type
          })))
        } catch (e) {
          console.error('文件上传失败:', e)
          toast.add({
            title: '文件上传失败',
            description: '请检查网络后重试，或联系管理员',
            color: 'red'
          })
          return
        }
      }

      proofData.files = fileEntries
    }
    
    const result = await submitProof(taskId, proofData, baseUrl, receiverRemark.value)
    
    if (result.success) {
      clearSubmitDraft()
      toast.add({
        title: '提交成功',
        description: result.message || '任务提交成功，等待审核',
        color: 'green'
      })
      // 提交成功后跳转到任务详情页，并更新任务状态
      // 对于多人任务，使用当前任务行ID（task.value.id），否则使用taskId
      const redirectTaskId = task.value.id || taskId
      router.push(`/tasks/${redirectTaskId}?submitted=true`)
    } else {
      toast.add({
        title: '提交失败',
        description: result.message || '任务提交失败，请稍后重试',
        color: 'red'
      })
    }
    
  } catch (error) {
    console.error('提交失败:', error)
    toast.add({
      title: '提交失败',
      description: '网络错误，请稍后重试',
      color: 'red'
    })
  } finally {
    isSubmitting.value = false
  }
}

// 导航函数
const navigateTo = (path: string) => {
  router.push(path)
}

// 组件挂载时加载任务
onMounted(() => {
  loadTask()
})
</script>

