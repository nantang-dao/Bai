<template>
  <div class="max-w-[1280px] mx-auto">
    <!-- 没有选择社区 -->
    <div v-if="!communityStore.currentCommunityId" class="bg-card rounded-2xl border border-border shadow-soft">
      <UiEmptyState
        title="还没有选择社区"
        description="前往社区广场浏览并加入社区，或通过左上角切换已加入的社区。"
        icon="heroicons:building-office-2"
      >
        <template #action>
          <PixelButton @click="navigateTo('/communities')">前往社区广场</PixelButton>
        </template>
      </UiEmptyState>
    </div>

    <!-- 社区内容 -->
    <div v-else class="space-y-4">
      <!-- 页头 -->
      <UiPageHeader :title="community?.name || '社区首页'" :subtitle="community?.description || ''">
        <template #actions>
          <PixelButton
            v-if="isCommunityAdmin && community?.id"
            @click="navigateTo(`/community/${community.id}/manage`)"
          >
            <Icon name="heroicons:cog-6-tooth" class="w-4 h-4" />
            <span>管理社区</span>
          </PixelButton>
        </template>
      </UiPageHeader>

      <!-- 精简横幅 -->
      <div
        class="relative h-[72px] sm:h-20 md:h-24 rounded-2xl overflow-hidden border border-border bg-card"
        data-testid="community-banner"
      >
        <template v-if="bannerImages.length">
          <div
            v-for="(url, i) in bannerImages"
            :key="url"
            class="absolute inset-0 bg-cover bg-center transition-opacity duration-700"
            :style="{ backgroundImage: `url(${url})` }"
            :class="currentBannerIndex === i ? 'opacity-100 z-10' : 'opacity-0 z-0'"
          />
          <div class="absolute inset-0 z-20 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
        </template>
        <div v-else class="absolute inset-0 bg-gradient-to-r from-primary to-[#6366F1]" />

        <div class="absolute inset-0 z-30 flex items-end justify-between gap-3 p-3 md:p-4">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-10 h-10 rounded-lg overflow-hidden border border-white/40 bg-white/20 shrink-0 flex items-center justify-center">
              <img
                v-if="community?.avatarUrl"
                :src="community.avatarUrl"
                :alt="community.name"
                class="w-full h-full object-cover"
              />
              <img v-else src="/images/icons/myco-seed-logo.svg" alt="MycoSeed" class="w-6 h-6" />
            </div>
            <div class="min-w-0">
              <div class="text-sm md:text-base font-semibold text-white truncate">
                {{ community?.name || '正在加载...' }}
              </div>
              <div class="text-xs text-white/80 truncate">
                {{ community?.description || '菌丝网络中的一个和平村庄。' }}
              </div>
            </div>
          </div>
          <div v-if="bannerImages.length > 1" class="flex items-center gap-1.5 shrink-0 pb-1">
            <button
              v-for="(_, i) in bannerImages"
              :key="i"
              type="button"
              class="w-1.5 h-1.5 rounded-full transition-colors"
              :class="currentBannerIndex === i ? 'bg-white' : 'bg-white/40'"
              :aria-label="`切换到第 ${i + 1} 张背景图`"
              @click="currentBannerIndex = i"
            />
          </div>
        </div>
      </div>

      <!-- 统计条 -->
      <div
        class="bg-card rounded-xl border border-border shadow-soft grid grid-cols-2 md:grid-cols-4"
        data-testid="community-stats"
      >
        <div class="px-4 py-3 border-border [&:nth-child(odd)]:border-r [&:nth-child(-n+2)]:border-b md:border-b-0 md:border-r md:last:border-r-0">
          <div class="text-xs text-text-placeholder">成员</div>
          <div class="text-lg font-semibold text-text-title tabular-nums mt-0.5">{{ community?.memberCount ?? 0 }}</div>
        </div>
        <div class="px-4 py-3 border-border [&:nth-child(odd)]:border-r [&:nth-child(-n+2)]:border-b md:border-b-0 md:border-r md:last:border-r-0">
          <div class="text-xs text-text-placeholder">公告</div>
          <div class="text-lg font-semibold text-text-title tabular-nums mt-0.5">{{ announcements.length }}</div>
        </div>
        <div class="px-4 py-3 border-border [&:nth-child(odd)]:border-r [&:nth-child(-n+2)]:border-b md:border-b-0 md:border-r md:last:border-r-0">
          <div class="text-xs text-text-placeholder">动态</div>
          <div class="text-lg font-semibold text-text-title tabular-nums mt-0.5" data-testid="community-post-total">{{ postsTotal }}</div>
        </div>
        <div class="px-4 py-3 [&:nth-child(odd)]:border-r md:border-r-0">
          <div class="text-xs text-text-placeholder">我的{{ community?.pointName || '积分' }}</div>
          <div class="text-lg font-semibold text-primary tabular-nums mt-0.5" data-testid="community-my-points">
            <template v-if="userStore.isAuthenticated">{{ community?.myPoints ?? 0 }}</template>
            <template v-else>—</template>
          </div>
        </div>
      </div>

      <!-- 文字 Tab -->
      <div class="flex items-center gap-6 border-b border-border" role="tablist">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.id"
          class="relative pb-2.5 text-sm font-medium transition-colors"
          :class="activeTab === tab.id ? 'text-primary' : 'text-text-body hover:text-text-title'"
          @click="activeTab = tab.id"
        >
          {{ tab.label }}
          <span
            v-if="activeTab === tab.id"
            class="absolute left-0 right-0 -bottom-px h-0.5 bg-primary rounded-full"
          />
        </button>
      </div>

      <!-- 简介 Tab -->
      <div v-if="activeTab === 'INTRO'" class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
        <div class="space-y-4 min-w-0">
          <PixelCard>
            <template #header>
              <span class="flex-1">关于我们</span>
              <NuxtLink
                v-if="isCommunityAdmin && community?.id"
                :to="`/community/${community.id}/edit`"
                class="w-7 h-7 inline-flex items-center justify-center rounded-lg text-text-body hover:bg-muted hover:text-text-title transition-colors"
                title="编辑"
              >
                <Icon name="heroicons:pencil-square" class="w-4 h-4" />
              </NuxtLink>
            </template>
            <div class="text-sm text-text-body whitespace-pre-wrap">{{ community?.markdownIntro || '暂无介绍' }}</div>
          </PixelCard>
          <PixelCard v-if="announcements.length">
            <template #header>
              <span class="flex-1">公告</span>
              <NuxtLink
                v-if="isCommunityAdmin && community?.id"
                :to="`/community/${community.id}/manage`"
                class="text-xs text-primary font-medium hover:underline"
              >
                管理
              </NuxtLink>
            </template>
            <ul class="space-y-3">
              <li v-for="a in sortedAnnouncements" :key="a.id" class="flex items-start gap-2">
                <Icon v-if="a.isPinned" name="heroicons:megaphone" class="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <div class="min-w-0">
                  <div class="text-sm font-medium text-text-title">
                    {{ a.title }}
                    <UiBadge v-if="a.isPinned" tone="primary" class="ml-1 align-middle">置顶</UiBadge>
                  </div>
                  <p v-if="a.content" class="text-xs text-text-body mt-0.5 whitespace-pre-wrap">{{ a.content }}</p>
                </div>
              </li>
            </ul>
          </PixelCard>
        </div>

        <aside class="space-y-4">
          <PixelCard>
            <template #header>成员 ({{ community?.memberCount || 0 }})</template>
            <div class="grid grid-cols-3 gap-2">
              <button
                v-for="member in members.slice(0, 12)"
                :key="member.id"
                type="button"
                class="flex flex-col items-center gap-1.5 p-2 rounded-lg hover:bg-muted transition-colors min-w-0"
                @click="navigateTo(`/member/${member.id}`)"
              >
                <PixelAvatar
                  :src="member.avatar || ''"
                  :seed="member.name || member.id"
                  size="md"
                  class="!w-10 !h-10"
                />
                <span class="text-xs text-text-title truncate w-full text-center" :title="member.name || '未命名'">
                  {{ member.name || '未命名' }}
                </span>
              </button>
            </div>
            <div v-if="members.length > 12" class="text-xs text-text-placeholder mt-2 text-center">
              还有 {{ members.length - 12 }} 位成员
            </div>
          </PixelCard>
        </aside>
      </div>

      <!-- 社区圈 Tab -->
      <div v-else class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
        <!-- 左侧 feed -->
        <div class="space-y-3 min-w-0">
          <!-- 发布入口 -->
          <div v-if="userStore.user" class="bg-card rounded-xl border border-border shadow-soft p-4 flex items-center gap-3">
            <PixelAvatar
              :src="userStore.user.avatar || ''"
              :seed="userStore.user.name || userStore.user.id || 'user'"
              size="sm"
            />
            <button
              type="button"
              class="flex-1 min-w-0 text-left h-9 px-3 rounded-lg bg-muted text-sm text-text-placeholder hover:text-text-body transition-colors truncate"
              @click="navigateTo('/post/create')"
            >
              分享新鲜事…
            </button>
            <PixelButton @click="navigateTo('/post/create')">发动态</PixelButton>
          </div>
          <div v-else class="bg-card rounded-xl border border-border shadow-soft p-4 flex items-center justify-between gap-3">
            <span class="text-sm text-text-body">登录后可以发布动态</span>
            <PixelButton size="sm" @click="router.push('/auth/login')">登录</PixelButton>
          </div>

          <!-- 加载 -->
          <UiSkeleton v-if="postsLoading && posts.length === 0" :count="3" />

          <!-- 错误 -->
          <div v-else-if="postsError" class="bg-card rounded-xl border border-border shadow-soft">
            <div class="text-center py-10 px-4">
              <p class="text-sm text-destructive">{{ postsError }}</p>
              <PixelButton variant="secondary" size="sm" class="mt-3" @click="loadPosts(true)">重试</PixelButton>
            </div>
          </div>

          <!-- 空态 -->
          <div v-else-if="posts.length === 0" class="bg-card rounded-xl border border-border shadow-soft">
            <UiEmptyState
              title="还没有动态"
              description="发一条动态，和社区成员打个招呼。"
              icon="heroicons:chat-bubble-oval-left"
            >
              <template #action>
                <PixelButton v-if="userStore.user" @click="navigateTo('/post/create')">发动态</PixelButton>
              </template>
            </UiEmptyState>
          </div>

          <!-- 动态列表 -->
          <template v-else>
            <article
              v-for="post in posts"
              :key="post.id"
              class="bg-card rounded-xl border border-border shadow-soft p-4"
              data-testid="post-card"
            >
              <!-- 帖子头 -->
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                  <PixelAvatar
                    :src="post.author?.avatar || ''"
                    :seed="post.author?.name || post.authorId"
                    size="sm"
                  />
                  <div class="min-w-0">
                    <div class="text-sm font-semibold text-text-title truncate">{{ post.author?.name || '用户' }}</div>
                    <div class="text-xs text-text-placeholder">{{ formatTimeAgo(post.createdAt) }}</div>
                  </div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button
                    v-if="canWithdrawPost(post)"
                    type="button"
                    class="h-8 px-2.5 rounded-lg text-xs font-medium text-text-body hover:bg-muted transition-colors"
                    @click.stop="handleWithdrawPost(post)"
                  >
                    撤回
                  </button>
                  <button
                    v-if="canDeletePost(post)"
                    type="button"
                    class="h-8 px-2.5 rounded-lg text-xs font-medium text-destructive hover:bg-destructive-soft transition-colors"
                    @click.stop="handleDeletePost(post)"
                  >
                    删除
                  </button>
                </div>
              </div>

              <!-- 帖子正文 -->
              <div
                class="mt-3"
                @pointerdown="startLongPress('post', post.authorId)"
                @pointerup="cancelLongPress"
                @pointerleave="cancelLongPress"
                @pointercancel="cancelLongPress"
              >
                <div class="text-sm text-text-title whitespace-pre-wrap leading-relaxed">
                  <p :class="needsTextExpand(post.content) && !isTextExpanded(post.id) ? 'line-clamp-10' : ''">
                    {{ post.content }}
                  </p>
                  <button
                    v-if="needsTextExpand(post.content)"
                    type="button"
                    class="text-primary text-xs font-medium mt-1 hover:underline"
                    @click.stop="toggleTextExpand(post.id)"
                  >
                    {{ isTextExpanded(post.id) ? '收起' : '展开' }}
                  </button>
                </div>

                <div v-if="post.images?.length" :class="getImageGridClass(post.images)">
                  <img
                    v-for="(url, i) in post.images"
                    :key="i"
                    :src="url"
                    :class="getImageSizeClass(post.images)"
                    alt=""
                    @click.stop="openImagePreview(url, i, post.images)"
                  />
                </div>

                <!-- 点赞名单与评论 -->
                <div
                  v-if="(postLikesMap.get(post.id)?.length ?? 0) > 0 || (postCommentsMap.get(post.id)?.length ?? 0) > 0"
                  class="mt-3 px-3 py-2.5 bg-muted rounded-lg text-xs space-y-1.5"
                >
                  <div v-if="(postLikesMap.get(post.id)?.length ?? 0) > 0" class="text-text-body">
                    <span class="text-primary font-medium">赞 </span>
                    {{ formatLikesNames(postLikesMap.get(post.id) ?? []) }}
                  </div>
                  <div
                    v-for="c in (postCommentsMap.get(post.id) ?? [])"
                    :key="c.id"
                    class="text-text-body flex items-baseline gap-1 flex-wrap rounded px-1 -mx-1 hover:bg-card/70 group/comment"
                  >
                    <div
                      class="flex-1 min-w-0 flex items-baseline gap-1 flex-wrap cursor-pointer"
                      @pointerdown="startLongPress('comment', c.authorId)"
                      @pointerup="cancelLongPress"
                      @pointerleave="cancelLongPress"
                      @pointercancel="cancelLongPress"
                      @click.stop="onCommentClick(post.id, c, $event)"
                    >
                      <span v-if="c.replyTo" class="text-text-body">
                        <span class="font-medium text-text-title">{{ c.author?.name || '用户' }}</span>
                        回复
                        <span class="font-medium text-text-title">{{ c.replyTo.name || '用户' }}</span>：
                        {{ c.content }}
                      </span>
                      <span v-else class="text-text-body">
                        <span class="font-medium text-text-title">{{ c.author?.name || '用户' }}</span>：{{ c.content }}
                      </span>
                    </div>
                    <button
                      v-if="canDeleteComment(c)"
                      type="button"
                      class="shrink-0 text-xs text-destructive opacity-70 hover:opacity-100 px-1"
                      aria-label="删除评论"
                      @click.stop="handleDeleteComment(post.id, c)"
                    >
                      删除
                    </button>
                  </div>
                </div>

                <!-- 评论输入 -->
                <div v-if="commentInputPostId === post.id" class="mt-3 flex flex-col gap-1.5">
                  <span v-if="replyTarget && replyTarget.postId === post.id" class="text-xs text-text-placeholder">
                    回复 {{ replyTarget.userName || '用户' }}
                  </span>
                  <div class="flex gap-2">
                    <input
                      v-model="commentInputText"
                      type="text"
                      class="flex-1 h-9 px-3 rounded-lg border border-border bg-muted text-sm text-text-title placeholder:text-text-placeholder focus:outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/15"
                      :placeholder="replyTarget?.postId === post.id ? '写回复...' : '写评论...'"
                      @keydown.enter.prevent="submitComment(post.id)"
                    />
                    <button
                      type="button"
                      class="h-9 px-3.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors shrink-0"
                      @click="submitComment(post.id)"
                    >
                      发送
                    </button>
                  </div>
                </div>
              </div>

              <!-- 互动栏 -->
              <div class="mt-3 pt-3 border-t border-border flex items-center justify-between gap-3">
                <div class="flex items-center gap-1">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1.5 h-8 px-2 rounded-lg transition-colors"
                    :class="post.isLiked ? 'text-destructive bg-destructive-soft' : 'text-text-body hover:bg-muted hover:text-text-title'"
                    :aria-label="post.isLiked ? '取消赞' : '赞'"
                    :aria-pressed="post.isLiked"
                    @click.stop="handleLike(post)"
                  >
                    <Icon :name="post.isLiked ? 'heroicons:heart-solid' : 'heroicons:heart'" class="w-[18px] h-[18px]" />
                    <span class="text-xs font-medium tabular-nums">{{ post.likesCount ?? 0 }}</span>
                  </button>
                  <button
                    type="button"
                    class="inline-flex items-center gap-1.5 h-8 px-2 rounded-lg text-text-body hover:bg-muted hover:text-text-title transition-colors"
                    aria-label="评论"
                    @click.stop="onPopoverComment(post.id)"
                  >
                    <Icon name="heroicons:chat-bubble-oval-left" class="w-[18px] h-[18px]" />
                    <span class="text-xs font-medium tabular-nums">{{ post.commentsCount ?? 0 }}</span>
                  </button>
                </div>
                <span class="text-xs text-text-placeholder hidden sm:inline">长按帖子或评论可打赏</span>
              </div>
            </article>

            <div v-if="postsHasMore && !postsLoading" class="flex justify-center pt-1 pb-2">
              <PixelButton size="sm" variant="secondary" @click="loadPosts()">加载更多</PixelButton>
            </div>
            <div v-if="postsLoading && posts.length > 0" class="text-center py-3 text-xs text-text-placeholder">
              加载中...
            </div>
          </template>
        </div>

        <!-- 右侧 sticky 信息栏（桌面） -->
        <aside class="hidden lg:block space-y-4 lg:sticky lg:top-[72px]" data-testid="community-sidebar">
          <PixelCard v-if="sortedAnnouncements.length">
            <template #header>
              <span class="flex-1">公告</span>
              <NuxtLink
                v-if="isCommunityAdmin && community?.id"
                :to="`/community/${community.id}/manage`"
                class="text-xs text-primary font-medium hover:underline"
              >
                管理
              </NuxtLink>
            </template>
            <ul class="space-y-3">
              <li v-for="a in sortedAnnouncements.slice(0, 3)" :key="a.id" class="flex items-start gap-2">
                <Icon v-if="a.isPinned" name="heroicons:megaphone" class="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <div class="min-w-0 flex-1">
                  <div class="text-sm font-medium text-text-title">
                    {{ a.title }}
                    <UiBadge v-if="a.isPinned" tone="primary" class="ml-1 align-middle">置顶</UiBadge>
                  </div>
                  <p v-if="a.content" class="text-xs text-text-body mt-0.5 line-clamp-2">{{ a.content }}</p>
                </div>
              </li>
            </ul>
          </PixelCard>

          <PixelCard>
            <template #header>成员 ({{ community?.memberCount || 0 }})</template>
            <div class="grid grid-cols-4 gap-2">
              <button
                v-for="member in members.slice(0, 12)"
                :key="member.id"
                type="button"
                class="flex flex-col items-center gap-1 p-1.5 rounded-lg hover:bg-muted transition-colors min-w-0"
                :title="member.name || '未命名'"
                @click="navigateTo(`/member/${member.id}`)"
              >
                <PixelAvatar
                  :src="member.avatar || ''"
                  :seed="member.name || member.id"
                  size="sm"
                  class="!w-10 !h-10"
                />
                <span class="text-[11px] text-text-body truncate w-full text-center">{{ member.name || '未命名' }}</span>
              </button>
            </div>
            <div v-if="members.length > 12" class="text-xs text-text-placeholder mt-2 text-center">
              还有 {{ members.length - 12 }} 位成员
            </div>
          </PixelCard>

          <PixelCard>
            <template #header>
              <span class="flex-1">关于社区</span>
              <NuxtLink
                v-if="isCommunityAdmin && community?.id"
                :to="`/community/${community.id}/edit`"
                class="text-xs text-primary font-medium hover:underline"
              >
                编辑
              </NuxtLink>
            </template>
            <p class="text-sm text-text-body whitespace-pre-wrap line-clamp-4">{{ community?.markdownIntro || '暂无介绍' }}</p>
            <NuxtLink
              v-if="isCommunityAdmin && community?.id"
              :to="`/community/${community.id}/settings`"
              class="mt-3 inline-flex items-center gap-1 text-xs font-medium text-text-body hover:text-text-title transition-colors"
            >
              <Icon name="heroicons:cog-6-tooth" class="w-4 h-4" />
              社区设置
            </NuxtLink>
          </PixelCard>
        </aside>
      </div>
    </div>

    <!-- 图片预览层 -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="previewImage"
          class="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
          @click="closeImagePreview"
        >
          <button
            type="button"
            class="absolute top-4 right-4 text-white hover:text-gray-300 z-10"
            aria-label="关闭预览"
            @click.stop="closeImagePreview"
          >
            <Icon name="heroicons:x-mark" class="w-8 h-8" />
          </button>

          <button
            v-if="previewImage.allImages.length > 1"
            type="button"
            class="absolute left-4 top-1/2 -translate-y-1/2 text-white hover:text-gray-300 z-10"
            aria-label="上一张"
            @click.stop="prevImage"
          >
            <Icon name="heroicons:arrow-left" class="w-8 h-8" />
          </button>

          <button
            v-if="previewImage.allImages.length > 1"
            type="button"
            class="absolute right-4 top-1/2 -translate-y-1/2 text-white hover:text-gray-300 z-10"
            aria-label="下一张"
            @click.stop="nextImage"
          >
            <Icon name="heroicons:arrow-right" class="w-8 h-8" />
          </button>

          <img
            :src="previewImage.url"
            class="max-w-full max-h-full object-contain"
            alt="预览"
            @click.stop
          />

          <div
            v-if="previewImage.allImages.length > 1"
            class="absolute bottom-4 left-1/2 -translate-x-1/2 text-white bg-black/50 px-3 py-1 rounded-lg text-sm"
          >
            {{ previewImage.index + 1 }} / {{ previewImage.allImages.length }}
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- 打赏确认 -->
    <Teleport to="body">
      <div
        v-if="tipModalOpen"
        class="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(26,29,46,0.4)] p-4"
        @click.self="closeTipModal"
      >
        <div class="bg-card rounded-2xl shadow-soft-lg border border-border p-6 w-full max-w-sm" @click.stop>
          <h3 class="text-base font-semibold text-text-title mb-1">打赏作者</h3>
          <p class="text-sm text-text-body mb-5">向作者打赏 1 NT（可在 Semi 中修改金额）</p>
          <div class="flex items-center justify-end gap-2">
            <PixelButton variant="secondary" size="sm" @click="closeTipModal">取消</PixelButton>
            <PixelButton size="sm" @click="confirmTip">打赏</PixelButton>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useUserStore } from '~/stores/user'
import { useCommunityStore } from '~/stores/community'
import PixelCard from '~/components/pixel/PixelCard.vue'
import PixelAvatar from '~/components/pixel/PixelAvatar.vue'
import PixelButton from '~/components/pixel/PixelButton.vue'
import UiPageHeader from '~/components/ui/UiPageHeader.vue'
import UiBadge from '~/components/ui/UiBadge.vue'
import UiEmptyState from '~/components/ui/UiEmptyState.vue'
import UiSkeleton from '~/components/ui/UiSkeleton.vue'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'
import { getCommunityById, getCommunityMembers, getCommunityAnnouncements, getCommunities, getApiBaseUrl, openTipToSemi, type Community, type Announcement } from '~/utils/api'
import type { Post, Comment, Like } from '~/utils/api'

// Use definePageMeta to ensure layout is applied
definePageMeta({
  layout: 'default',
  middleware: 'auth'
})

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const communityStore = useCommunityStore()
const api = useApi()
const toast = useToast()
const runtimeConfig = useRuntimeConfig()
const activeTab = ref('COMMUNITY')

const LONG_PRESS_MS = 400
let longPressTimer: ReturnType<typeof setTimeout> | null = null
const tipModalOpen = ref(false)
const tipTarget = ref<{ type: 'post' | 'comment'; authorId: string } | null>(null)
const longPressHandled = ref(false)

function startLongPress(type: 'post' | 'comment', authorId: string) {
  if (!authorId || longPressTimer) return
  longPressTimer = setTimeout(() => {
    longPressTimer = null
    longPressHandled.value = true
    tipTarget.value = { type, authorId }
    tipModalOpen.value = true
  }, LONG_PRESS_MS)
}

function cancelLongPress() {
  if (longPressTimer) {
    clearTimeout(longPressTimer)
    longPressTimer = null
  }
}

function closeTipModal() {
  tipModalOpen.value = false
  tipTarget.value = null
}

async function confirmTip() {
  if (!tipTarget.value) {
    closeTipModal()
    return
  }
  if (!userStore.user) {
    toast.add({ title: '请先登录', description: '登录后可打赏', color: 'orange' })
    closeTipModal()
    return
  }
  const baseUrl = getApiBaseUrl()
  const semiAppUrl = (runtimeConfig.public as { semiAppUrl?: string }).semiAppUrl
  const opened = await openTipToSemi(tipTarget.value.authorId, () => baseUrl, semiAppUrl)
  closeTipModal()
  if (!opened) {
    toast.add({
      title: '无法打赏',
      description: '该用户未绑定钱包，无法打赏',
      color: 'orange',
    })
    return
  }
  toast.add({
    title: '已打开转账页面',
    description: '可在 Semi 内修改金额后完成转账',
    color: 'green',
  })
}

function onCommentClick(postId: string, comment: Comment, e: MouseEvent) {
  if (longPressHandled.value) {
    e.preventDefault()
    e.stopPropagation()
    longPressHandled.value = false
    return
  }
  onReplyComment(postId, comment)
}

// 背景图轮播：取社区背景图（最多 3 张）
const bannerImages = computed(() => {
  const raw = (community.value as Community | null)?.backgroundImages
  const list = Array.isArray(raw) ? raw.filter((u: string) => (u || '').trim()) : []
  return list.slice(0, 3)
})
const currentBannerIndex = ref(0)
let bannerTimer: ReturnType<typeof setInterval> | null = null

const tabs = [
  { id: 'COMMUNITY', label: '社区圈' },
  { id: 'INTRO', label: '简介' }
]

// Data
const community = ref<Community | null>(null)
const members = ref<any[]>([])
const announcements = ref<Announcement[]>([])
const sortedAnnouncements = computed(() =>
  [...announcements.value].sort((a, b) => Number(!!b.isPinned) - Number(!!a.isPinned))
)
const isCommunityAdmin = computed(() => {
  const r = community.value?.myRole
  return r === 'super_admin' || r === 'sub_admin'
})

// 用户社区相关数据
const userCommunity = ref<Community | null>(null)

// ---------- 帖子列表状态 ----------
const posts = ref<Post[]>([])
const postsTotal = ref(0)
const postsPage = ref(1)
const postsHasMore = ref(true)
const postsLoading = ref(false)
const postsError = ref('')
const postsLimit = 20

// 朋友圈式：按需加载的点赞/评论
const postLikesMap = ref<Map<string, Like[]>>(new Map())
const postCommentsMap = ref<Map<string, Comment[]>>(new Map())
const commentInputPostId = ref<string | null>(null)
const commentInputText = ref('')
/** 当前回复目标（点击某条评论的「回复」时设置） */
const replyTarget = ref<{ postId: string; userId: string; userName: string } | null>(null)
// 文字展开状态
const expandedPosts = ref<Set<string>>(new Set())
// 图片预览状态
const previewImage = ref<{ url: string; index: number; allImages: string[] } | null>(null)
const POST_DRAFT_KEY = 'mycoseed_post_withdraw_draft'

// 获取当前社区ID（只使用用户选择的社区，不设置默认值）
const getCurrentCommunityId = (): string | null => {
  return communityStore.currentCommunityId
}

// ---------- 加载帖子（分页：reset 为 true 表示从第一页重新拉） ----------
async function loadPosts(reset = false) {
  if (postsLoading.value) return
  const currentCommunityId = getCurrentCommunityId()
  if (!currentCommunityId) {
    posts.value = []
    return
  }

  if (reset) {
    postsPage.value = 1
    posts.value = []
    postsHasMore.value = true
  }
  const requestPage = reset ? 1 : postsPage.value + 1
  postsLoading.value = true
  postsError.value = ''
  try {
    const res = await api.getCommunityPosts({
      communityId: currentCommunityId,
      page: requestPage,
      limit: postsLimit,
    })
    if (reset) {
      posts.value = res.posts
    } else {
      posts.value.push(...res.posts)
    }
    postsTotal.value = res.total
    postsHasMore.value = res.hasMore
    postsPage.value = res.page

    // 懒加载点赞和评论数据（只加载可见的帖子，提升初始加载速度）
    const newPosts = reset ? res.posts : res.posts
    // 使用 requestIdleCallback 或 setTimeout 延迟加载，优先显示内容
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        Promise.all(newPosts.slice(0, 5).map((post: Post) => ensurePostLikesAndComments(post.id)))
      }, 100)
      // 剩余帖子在用户滚动时再加载
      if (newPosts.length > 5) {
        setTimeout(() => {
          Promise.all(newPosts.slice(5).map((post: Post) => ensurePostLikesAndComments(post.id)))
        }, 500)
      }
    }
  } catch (e: any) {
    postsError.value = e?.message || '加载动态失败'
  } finally {
    postsLoading.value = false
  }
}

// ---------- 点赞/取消点赞（只更新本地状态，不重新拉列表） ----------
async function togglePostLike(postId: string) {
  const idx = posts.value.findIndex((p) => p.id === postId)
  if (idx === -1) return
  try {
    const res = await api.togglePostLike(postId)
    const p = posts.value[idx]
    const nowLiked = !!res.liked
    // 通过替换数组项触发 Vue 响应式，点赞状态和数量会正确更新
    posts.value[idx] = {
      ...p,
      isLiked: nowLiked,
      likesCount: Math.max(0, (p.likesCount ?? 0) + (nowLiked ? 1 : -1))
    }
  } catch (e: any) {
    console.error('点赞/取消点赞失败:', e?.message)
  }
}

// 处理点赞（直接调用，无需弹窗）
async function handleLike(post: Post) {
  await togglePostLike(post.id)
  // 强制刷新该帖的点赞列表，使「赞 xxx」显示正确
  try {
    const { likes } = await api.getPostLikes(post.id)
    postLikesMap.value = new Map(postLikesMap.value).set(post.id, likes)
  } catch {
    // 忽略
  }
}

async function ensurePostLikesAndComments(postId: string) {
  if (!postLikesMap.value.has(postId)) {
    try {
      const { likes } = await api.getPostLikes(postId)
      postLikesMap.value = new Map(postLikesMap.value).set(postId, likes)
    } catch {
      postLikesMap.value = new Map(postLikesMap.value).set(postId, [])
    }
  }
  if (!postCommentsMap.value.has(postId)) {
    try {
      const { comments } = await api.getPostComments(postId)
      postCommentsMap.value = new Map(postCommentsMap.value).set(postId, comments)
    } catch {
      postCommentsMap.value = new Map(postCommentsMap.value).set(postId, [])
    }
  }
}

function formatLikesNames(likes: Like[]): string {
  const names = likes.map((l) => l.user?.name || '用户').filter(Boolean)
  return names.join('、')
}

async function onPopoverComment(postId: string) {
  await ensurePostLikesAndComments(postId)
  commentInputPostId.value = postId
  commentInputText.value = ''
  replyTarget.value = null
  nextTick(() => {
    const input = document.querySelector('input[placeholder="写评论..."], input[placeholder="写回复..."]') as HTMLInputElement | null
    input?.focus()
  })
}

function onReplyComment(postId: string, comment: Comment) {
  commentInputPostId.value = postId
  commentInputText.value = ''
  replyTarget.value = {
    postId,
    userId: comment.authorId,
    userName: comment.author?.name || '用户'
  }
  nextTick(() => {
    const input = document.querySelector('input[placeholder="写评论..."], input[placeholder="写回复..."]') as HTMLInputElement | null
    input?.focus()
  })
}

async function submitComment(postId: string) {
  const content = commentInputText.value.trim()
  if (!content) return
  const currentReply = replyTarget.value?.postId === postId ? replyTarget.value : null
  try {
    await api.createComment({
      postId,
      content,
      ...(currentReply ? { replyToUserId: currentReply.userId } : {})
    })
    commentInputText.value = ''
    commentInputPostId.value = null
    replyTarget.value = null
    const post = posts.value.find((p) => p.id === postId)
    if (post) post.commentsCount = (post.commentsCount ?? 0) + 1
    const { comments } = await api.getPostComments(postId)
    postCommentsMap.value = new Map(postCommentsMap.value).set(postId, comments)
  } catch (e: any) {
    console.error('评论失败:', e?.message)
  }
}

function canDeletePost(post: any) {
  return !!userStore.user?.id && post?.authorId === userStore.user.id
}

function canDeleteComment(comment: Comment) {
  return !!userStore.user?.id && comment.authorId === userStore.user.id
}

async function handleDeleteComment(postId: string, comment: Comment) {
  if (!canDeleteComment(comment)) return
  const ok = window.confirm('确认删除这条评论？删除后将无法恢复。')
  if (!ok) return
  try {
    await api.deleteComment(comment.id)
    const list = (postCommentsMap.value.get(postId) ?? []).filter((c) => c.id !== comment.id)
    postCommentsMap.value = new Map(postCommentsMap.value).set(postId, list)
    const post = posts.value.find((p) => p.id === postId)
    if (post) post.commentsCount = Math.max(0, (post.commentsCount ?? 0) - 1)
  } catch (e: any) {
    console.error('删除评论失败:', e?.message)
    toast.add({
      title: '删除失败',
      description: e?.message || '请稍后重试',
      color: 'red',
    })
  }
}

function canWithdrawPost(post: any) {
  // 无评论可撤回；已有评论不能撤回但仍可删除
  return canDeletePost(post) && Number(post?.commentsCount || 0) === 0
}

async function handleDeletePost(post: any) {
  if (!canDeletePost(post)) return
  const ok = window.confirm('确认删除这条动态？删除后将无法恢复。')
  if (!ok) return
  try {
    await api.deletePost(post.id)
    posts.value = posts.value.filter(p => p.id !== post.id)
  } catch (e: any) {
    console.error('删除动态失败:', e?.message)
  }
}

async function handleWithdrawPost(post: any) {
  if (!canWithdrawPost(post)) return
  const ok = window.confirm('确认撤回？撤回后会回到编辑页，并保留你之前填写的内容。')
  if (!ok) return
  try {
    const res = await api.withdrawPost(post.id)
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(POST_DRAFT_KEY, JSON.stringify(res.draft || {}))
    }
    posts.value = posts.value.filter(p => p.id !== post.id)
    await navigateTo('/post/create?from=withdraw')
  } catch (e: any) {
    console.error('撤回动态失败:', e?.message)
  }
}

// 判断文字是否需要展开（超过10行，约500字符）
function needsTextExpand(text: string): boolean {
  return text.length > 500
}

// 切换文字展开状态
function toggleTextExpand(postId: string) {
  if (expandedPosts.value.has(postId)) {
    expandedPosts.value.delete(postId)
  } else {
    expandedPosts.value.add(postId)
  }
}

// 判断文字是否已展开
function isTextExpanded(postId: string): boolean {
  return expandedPosts.value.has(postId)
}

// 获取图片网格布局类
function getImageGridClass(images: string[]): string {
  const count = images.length
  if (count === 1) return 'grid grid-cols-1'
  if (count <= 4) return 'grid grid-cols-2 gap-1.5'
  return 'grid grid-cols-3 gap-1.5'
}

// 获取单张图片的样式类
function getImageSizeClass(images: string[]): string {
  const count = images.length
  if (count === 1) return 'w-full max-h-80 object-cover rounded-lg cursor-pointer hover:opacity-90 transition-opacity'
  return 'w-full aspect-square object-cover rounded-lg cursor-pointer hover:opacity-90 transition-opacity'
}

// 打开图片预览
function openImagePreview(url: string, index: number, allImages: string[]) {
  previewImage.value = { url, index, allImages }
  document.body.style.overflow = 'hidden' // 禁止背景滚动
}

// 关闭图片预览
function closeImagePreview() {
  previewImage.value = null
  document.body.style.overflow = '' // 恢复滚动
}

// 切换到上一张图片
function prevImage() {
  if (!previewImage.value) return
  const { index, allImages } = previewImage.value
  const newIndex = index > 0 ? index - 1 : allImages.length - 1
  previewImage.value = { url: allImages[newIndex], index: newIndex, allImages }
}

// 切换到下一张图片
function nextImage() {
  if (!previewImage.value) return
  const { index, allImages } = previewImage.value
  const newIndex = index < allImages.length - 1 ? index + 1 : 0
  previewImage.value = { url: allImages[newIndex], index: newIndex, allImages }
}

// 处理键盘事件（ESC关闭，左右箭头切换）
function handleKeydown(e: KeyboardEvent) {
  if (!previewImage.value) return
  if (e.key === 'Escape') {
    closeImagePreview()
  } else if (e.key === 'ArrowLeft') {
    prevImage()
  } else if (e.key === 'ArrowRight') {
    nextImage()
  }
}

// 格式化时间差
const formatTimeAgo = (dateString: string): string => {
  if (!dateString) return ''
  const now = new Date()
  const date = new Date(dateString)
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 60) {
    return `${diffMins}分钟前`
  } else if (diffHours < 24) {
    return `${diffHours}小时前`
  } else {
    return `${diffDays}天前`
  }
}

const navigateTo = (path: string) => {
  router.push(path)
}

// 加载社区数据（并行加载，提升速度）
const loadCommunityData = async (communityId: string) => {
  try {
    // 并行加载社区信息、成员列表和公告
    const [communityData, membersList, announcementsList] = await Promise.all([
      getCommunityById(communityId),
      getCommunityMembers(communityId).catch(() => []),
      getCommunityAnnouncements(communityId).catch(() => [])
    ])
    community.value = communityData
    members.value = membersList
    announcements.value = announcementsList
  } catch (error) {
    console.error('Failed to load community data:', error)
  }
}

// 获取用户所属社区（仅用于显示，不自动设置）
const loadUserCommunity = async () => {
  try {
    const user = await userStore.getUser()
    if (!user?.id) {
      router.push('/auth/login')
      return
    }
    const list = await getCommunities({ mine: true })
    if (list.length > 0) {
      userCommunity.value = list[0]
      // 如果用户还没有选择社区，且只有一个社区，自动设置为该社区
      if (!communityStore.currentCommunityId && list.length === 1) {
        await communityStore.setCurrentCommunity(list[0].id)
      }
    }
  } catch (error) {
    console.error('Failed to load user community:', error)
    if (!userStore.isAuthenticated) router.push('/auth/login')
  }
}


// 监听社区变化
watch(() => communityStore.currentCommunityId, async (newId) => {
  if (newId) {
    await loadCommunityData(newId)
    // 如果当前在社区圈标签，重新加载帖子列表
    if (activeTab.value === 'COMMUNITY') {
      await loadPosts(true)
    }
  } else {
    community.value = null
    members.value = []
  }
}, { immediate: true })

// 监听 store 中的社区详情变化
watch(() => communityStore.currentCommunity, (newCommunity) => {
  if (newCommunity) {
    community.value = newCommunity
  }
}, { immediate: true })

// 监听 userCommunity 变化
watch(() => userCommunity.value?.id, (newId) => {
  if (activeTab.value === 'COMMUNITY' && newId) {
    loadPosts(true)
  }
})

// 监听标签切换
watch(activeTab, (newTab) => {
  if (newTab === 'COMMUNITY') {
    loadPosts(true)
  }
})

// 监听路由 query 参数，如果 tab=COMMUNITY 则切换到社区圈并刷新列表
watch(
  () => route.query.tab,
  (tab) => {
    if (tab === 'COMMUNITY') {
      activeTab.value = 'COMMUNITY'
      loadPosts(true)
      // 移除 query 参数，避免刷新页面时仍被强制切换
      router.replace({ path: route.path, query: {} })
    }
  },
  { immediate: true }
)

// 从发帖页返回首页时刷新列表，以便看到新发的帖子
watch(
  () => route.fullPath,
  (newPath, oldPath) => {
    if (oldPath === '/post/create' && newPath === '/' && activeTab.value === 'COMMUNITY') {
      loadPosts(true)
    }
  }
)

// 背景图轮播：多张时每 4 秒切换
watch(
  () => bannerImages.value.length,
  (len) => {
    if (bannerTimer) {
      clearInterval(bannerTimer)
      bannerTimer = null
    }
    currentBannerIndex.value = 0
    if (len > 1) {
      bannerTimer = setInterval(() => {
        currentBannerIndex.value = (currentBannerIndex.value + 1) % len
      }, 4000)
    }
  },
  { immediate: true }
)

onMounted(async () => {
  // 监听键盘事件（用于图片预览）
  window.addEventListener('keydown', handleKeydown)

  // 确保用户信息已加载
  await userStore.getUser()

  // 初始化社区 store
  await communityStore.initialize()

  // 加载用户社区信息（这会确保 communityStore 有社区ID）
  await loadUserCommunity()

  // 如果有当前社区，加载数据
  if (communityStore.currentCommunityId) {
    await loadCommunityData(communityStore.currentCommunityId)
  }

  // 检查 query 参数，如果 tab=COMMUNITY 则切换到社区圈
  if (route.query.tab === 'COMMUNITY') {
    activeTab.value = 'COMMUNITY'
    await loadPosts(true)
    // 移除 query 参数，避免刷新页面时仍被强制切换
    router.replace({ path: route.path, query: {} })
  } else if (activeTab.value === 'COMMUNITY') {
    // 如果当前在社区圈标签，加载帖子列表
    await loadPosts(true)
  }
})

onUnmounted(() => {
  if (bannerTimer) {
    clearInterval(bannerTimer)
    bannerTimer = null
  }
  window.removeEventListener('keydown', handleKeydown)
  if (previewImage.value) previewImage.value = null
})
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
