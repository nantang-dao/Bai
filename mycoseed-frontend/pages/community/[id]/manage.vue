<template>
  <div class="min-h-screen bg-background pb-24">
    <header class="sticky top-0 z-40 bg-card border-b border-border">
      <div class="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
        <button type="button" class="p-2 -ml-2 rounded-xl hover:bg-input-bg" @click="router.back()">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" /></svg>
        </button>
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2 min-w-0">
            <h1 class="text-lg font-bold text-text-title shrink-0">管理社区</h1>
            <span
              v-if="roleBadge"
              class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-primary-soft text-primary shrink-0"
            >
              {{ roleBadge }}
            </span>
          </div>
          <p v-if="community" class="text-xs text-text-placeholder truncate mt-0.5">{{ community.name }}</p>
        </div>
      </div>

      <div
        v-if="showTabs"
        class="max-w-3xl mx-auto px-4 flex items-center gap-1 overflow-x-auto"
        role="tablist"
      >
        <button
          v-for="tab in visibleTabs"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.id"
          class="relative px-3 pb-2.5 pt-1 text-sm font-medium whitespace-nowrap transition-colors"
          :class="activeTab === tab.id ? 'text-primary' : 'text-text-body hover:text-text-title'"
          @click="selectTab(tab.id)"
        >
          {{ tab.label }}
          <span
            v-if="activeTab === tab.id"
            class="absolute left-0 right-0 bottom-0 h-0.5 bg-primary rounded-full"
          />
        </button>
      </div>
    </header>

    <div class="max-w-3xl mx-auto px-4 py-6">
      <div v-if="loading" class="text-sm text-text-placeholder">加载中...</div>

      <div
        v-else-if="loadError || !community"
        class="bg-card rounded-xl border border-border shadow-soft p-8 text-center space-y-1"
        data-testid="manage-no-permission"
      >
        <p class="text-base font-semibold text-text-title">无权限</p>
        <p class="text-sm text-text-placeholder">{{ loadError || '无法访问该社区管理页面。' }}</p>
      </div>

      <div
        v-else-if="visibleTabs.length === 0"
        class="bg-card rounded-xl border border-border shadow-soft p-8 text-center space-y-1"
        data-testid="manage-no-permission"
      >
        <p class="text-base font-semibold text-text-title">无权限</p>
        <p class="text-sm text-text-placeholder">您不是该社区的管理员，无法访问社区管理功能。</p>
      </div>

      <template v-else>
        <!-- ==================== 社区信息 ==================== -->
        <div v-if="activeTab === 'info'" class="space-y-4" data-testid="manage-tab-info">
          <div v-if="infoError" data-testid="info-error" class="text-red-600 text-sm">{{ infoError }}</div>

          <!-- 只读查看模式 -->
          <div v-if="!infoEditing" data-testid="info-view" class="space-y-4">
            <div class="flex items-center justify-between gap-3">
              <h2 class="text-base font-bold text-text-title">社区信息</h2>
              <button
                v-if="canEditInfo"
                type="button"
                data-testid="info-edit-btn"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-card text-sm font-medium text-primary hover:bg-primary-soft"
                @click="startEditInfo"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125" />
                </svg>
                编辑
              </button>
            </div>

            <p v-if="infoSavedTip" data-testid="info-saved-tip" class="text-sm text-success">{{ infoSavedTip }}</p>

            <section class="bg-card rounded-xl border border-border shadow-soft p-4 sm:p-5 space-y-5">
              <!-- 社区头像 -->
              <div class="space-y-2">
                <p class="text-sm font-medium text-text-title">社区头像</p>
                <div class="flex items-center gap-4">
                  <div
                    data-testid="info-avatar"
                    class="w-20 h-20 rounded-xl overflow-hidden border border-border bg-input-bg flex-shrink-0 flex items-center justify-center"
                  >
                    <img v-if="community.avatarUrl" :src="community.avatarUrl" alt="社区头像" class="w-full h-full object-cover" />
                    <svg v-else class="w-8 h-8 text-text-placeholder" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5" />
                    </svg>
                  </div>
                  <p v-if="!community.avatarUrl" class="text-sm text-text-placeholder">未设置社区头像</p>
                </div>
              </div>

              <!-- 背景图 -->
              <div class="space-y-2">
                <p class="text-sm font-medium text-text-title">背景图</p>
                <div v-if="infoBgImages.length > 0" class="grid grid-cols-3 gap-2">
                  <div
                    v-for="(url, idx) in infoBgImages"
                    :key="idx"
                    data-testid="info-bg-image"
                    class="aspect-video rounded-xl border border-border bg-input-bg overflow-hidden"
                  >
                    <img :src="url" :alt="`背景图 ${idx + 1}`" class="w-full h-full object-cover" />
                  </div>
                </div>
                <p v-else class="text-sm text-text-placeholder">暂无背景图</p>
              </div>

              <div class="space-y-2">
                <p class="text-sm font-medium text-text-title">社区名称</p>
                <p class="text-base font-medium text-text-title break-words whitespace-pre-wrap">{{ community.name || '未设置' }}</p>
              </div>

              <div class="space-y-2">
                <p class="text-sm font-medium text-text-title">简介（短文）</p>
                <p v-if="community.description" class="text-sm text-text-body whitespace-pre-wrap break-words">{{ community.description }}</p>
                <p v-else class="text-sm text-text-placeholder">暂无简介</p>
              </div>

              <div class="space-y-2">
                <p class="text-sm font-medium text-text-title">社区介绍（Markdown）</p>
                <p v-if="community.markdownIntro" class="text-sm text-text-body whitespace-pre-wrap break-words">{{ community.markdownIntro }}</p>
                <p v-else class="text-sm text-text-placeholder">暂无介绍</p>
              </div>

              <div class="space-y-2">
                <p class="text-sm font-medium text-text-title">积分名称</p>
                <p class="text-sm text-text-body">{{ community.pointName || '积分' }}</p>
              </div>

              <div class="space-y-2">
                <p class="text-sm font-medium text-text-title">社区状态</p>
                <span
                  class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium"
                  :class="community.isPublic !== false ? 'bg-primary-soft text-primary' : 'bg-input-bg text-text-body border border-border'"
                >
                  {{ community.isPublic !== false ? '公开社区' : '私有社区' }}
                </span>
              </div>
            </section>
          </div>

          <!-- 编辑模式 -->
          <div v-else data-testid="info-edit-form" class="space-y-4">
            <h2 class="text-base font-bold text-text-title">编辑社区信息</h2>

            <section class="bg-card rounded-xl border border-border shadow-soft p-4 sm:p-5 space-y-4">
              <!-- 社区头像：点击上传 -->
              <div class="space-y-2">
                <label class="text-sm font-medium text-text-title">社区头像（可选）</label>
                <div class="flex items-center gap-4">
                  <div class="w-20 h-20 rounded-xl overflow-hidden border border-border bg-input-bg flex-shrink-0 flex items-center justify-center" data-testid="info-avatar-edit">
                    <img v-if="avatarPreview" :src="avatarPreview" alt="头像预览" class="w-full h-full object-cover" />
                    <svg v-else class="w-8 h-8 text-text-placeholder" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5" />
                    </svg>
                  </div>
                  <div class="flex flex-col gap-2">
                    <input ref="avatarInputRef" type="file" accept="image/*" class="hidden" @change="onAvatarFileChange" />
                    <button
                      type="button"
                      class="px-3 py-1.5 rounded-xl border border-border text-text-body text-sm hover:bg-input-bg disabled:opacity-50"
                      :disabled="avatarUploading"
                      @click="avatarInputRef?.click()"
                    >
                      {{ avatarUploading ? '上传中...' : '选择头像' }}
                    </button>
                    <button
                      v-if="avatarPreview"
                      type="button"
                      data-testid="info-avatar-clear"
                      class="px-3 py-1.5 rounded-xl border border-red-300 text-red-600 text-sm hover:bg-red-50 disabled:opacity-50"
                      :disabled="avatarUploading"
                      @click="clearAvatar"
                    >
                      清除
                    </button>
                  </div>
                </div>
                <p v-if="avatarUploadError" class="text-red-500 text-xs">{{ avatarUploadError }}</p>
              </div>

              <!-- 背景图（最多三张）：逐张上传 -->
              <div class="space-y-2">
                <label class="text-sm font-medium text-text-title">背景图（最多三张）</label>
                <div class="grid grid-cols-3 gap-2">
                  <div v-for="(url, idx) in form.backgroundImages" :key="idx" class="space-y-1">
                    <div class="aspect-video rounded-xl border border-border bg-input-bg overflow-hidden">
                      <img v-if="url" :src="url" :alt="`背景图 ${idx + 1}`" data-testid="info-bg-image" class="w-full h-full object-cover" />
                      <div v-else class="w-full h-full flex items-center justify-center text-lg text-text-placeholder">图 {{ idx + 1 }}</div>
                    </div>
                    <input :ref="(el) => setBgInputRef(el, idx)" type="file" accept="image/*" class="hidden" @change="(e) => onBgFileChange(e, idx)" />
                    <div class="flex gap-1">
                      <button
                        type="button"
                        class="flex-1 px-2 py-1 rounded-lg border border-border text-text-body text-xs hover:bg-input-bg disabled:opacity-50"
                        :disabled="bgUploading[idx]"
                        @click="triggerBgInput(idx)"
                      >
                        {{ bgUploading[idx] ? '上传中' : '上传' }}
                      </button>
                      <button
                        v-if="url"
                        type="button"
                        :data-testid="`info-delete-bg-${idx}`"
                        class="px-2 py-1 rounded-lg border border-red-300 text-red-600 text-xs hover:bg-red-50 disabled:opacity-50"
                        :disabled="bgUploading[idx]"
                        @click="form.backgroundImages[idx] = ''"
                      >
                        删除
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div class="space-y-2">
                <label class="text-sm font-medium text-text-title">社区名称</label>
                <input
                  v-model="form.name"
                  type="text"
                  data-testid="info-name-input"
                  class="w-full px-4 py-2 rounded-xl border border-border bg-input-bg text-text-body focus:outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/15"
                  placeholder="名称"
                />
              </div>

              <div class="space-y-2">
                <label class="text-sm font-medium text-text-title">简介（短文）</label>
                <textarea
                  v-model="form.description"
                  rows="2"
                  data-testid="info-description-input"
                  class="w-full px-4 py-2 rounded-xl border border-border bg-input-bg text-text-body focus:outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/15"
                  placeholder="简短描述"
                />
              </div>

              <div class="space-y-2">
                <label class="text-sm font-medium text-text-title">社区介绍（Markdown）</label>
                <textarea
                  v-model="form.markdownIntro"
                  rows="8"
                  data-testid="info-markdown-input"
                  class="w-full px-4 py-2 rounded-xl border border-border bg-input-bg text-text-body text-sm focus:outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/15"
                  placeholder="多行文字，换行会保留显示"
                />
              </div>

              <div class="space-y-2">
                <label class="text-sm font-medium text-text-title">积分名称</label>
                <input
                  v-model="form.pointName"
                  type="text"
                  data-testid="info-point-name-input"
                  class="w-full px-4 py-2 rounded-xl border border-border bg-input-bg text-text-body focus:outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/15"
                  placeholder="如：南塘豆"
                />
              </div>

              <div class="flex items-center gap-2">
                <input id="isPublic" v-model="form.isPublic" type="checkbox" class="rounded" />
                <label for="isPublic" class="text-sm text-text-body">公开社区（未勾选则为私有，需邀请码加入）</label>
              </div>
            </section>

            <div class="flex gap-3">
              <button
                type="button"
                data-testid="info-edit-cancel"
                class="flex-1 py-3 rounded-xl border border-border bg-card text-text-body font-medium hover:bg-input-bg disabled:opacity-50"
                :disabled="saving"
                @click="cancelEditInfo"
              >
                取消
              </button>
              <button
                type="button"
                data-testid="info-edit-save"
                class="flex-1 py-3 rounded-xl bg-primary text-white font-medium disabled:opacity-50"
                :disabled="saving || !canEditInfo"
                @click="saveInfo"
              >
                {{ saving ? '保存中...' : '保存' }}
              </button>
            </div>
          </div>
        </div>

        <!-- ==================== 成员管理 ==================== -->
        <div v-else-if="activeTab === 'members'" class="space-y-4" data-testid="manage-tab-members">
          <!-- 总管理员：转让总管理员 -->
          <section v-if="community.myRole === 'super_admin'" class="bg-card rounded-xl border border-border shadow-soft p-4 space-y-3">
            <h2 class="font-bold text-text-title">转让总管理员</h2>
            <p class="text-sm text-text-body">转让后您将降为普通成员或分管理员，且无法再设置公开/私有或任命分管理员。</p>
            <div class="flex gap-2 flex-wrap">
              <select v-model="transferTarget" class="flex-1 min-w-[120px] px-3 py-2 rounded-xl border border-border bg-input-bg text-text-body">
                <option value="">选择成员</option>
                <option v-for="m in members.filter(m => m.role !== 'super_admin' && m.userId !== userStore.user?.id)" :key="m.userId" :value="m.userId">{{ m.name || m.userId }}</option>
              </select>
              <select v-model="demoteTo" class="px-3 py-2 rounded-xl border border-border bg-input-bg text-text-body">
                <option value="member">转让后我变为：成员</option>
                <option value="sub_admin">转让后我变为：分管理员</option>
              </select>
              <button type="button" class="px-4 py-2 rounded-xl bg-primary text-white text-sm disabled:opacity-50" :disabled="!transferTarget || transferring" @click="doTransfer">确认转让</button>
            </div>
          </section>

          <!-- 待审批入群申请 -->
          <section v-if="joinRequests.length > 0" class="bg-card rounded-xl border border-border shadow-soft p-4 space-y-3">
            <h2 class="font-bold text-text-title">待审批申请</h2>
            <ul class="space-y-2">
              <li v-for="r in joinRequests" :key="r.id" class="flex items-center justify-between py-2 border-b border-border last:border-0">
                <span class="text-text-body">{{ r.name || r.userId }}</span>
                <div class="flex gap-2">
                  <button type="button" class="px-2 py-1 rounded bg-green-600 text-white text-sm" @click="approve(r.id)">通过</button>
                  <button type="button" class="px-2 py-1 rounded border border-border text-sm" @click="reject(r.id)">拒绝</button>
                </div>
              </li>
            </ul>
          </section>

          <!-- 添加成员 -->
          <section class="bg-card rounded-xl border border-border shadow-soft p-4 space-y-3">
            <h2 class="font-bold text-text-title">添加成员</h2>
            <div class="relative">
              <input
                v-model="addMemberSearch"
                type="text"
                placeholder="搜索用户名、UUID、手机号或邮箱"
                class="w-full px-4 py-2 rounded-xl border border-border bg-input-bg text-text-body"
                @input="searchAddMember"
                @focus="showAddMemberDropdown = true"
              />
              <div
                v-if="showAddMemberDropdown && addMemberSearchResults.length > 0"
                class="absolute z-10 w-full mt-1 bg-card border border-border rounded-xl shadow-lg max-h-48 overflow-y-auto"
              >
                <button
                  v-for="u in addMemberSearchResults"
                  :key="u.id"
                  type="button"
                  class="w-full px-4 py-2 text-left hover:bg-input-bg text-text-body text-sm border-b border-border last:border-0"
                  @click="selectAddMember(u)"
                >
                  <div class="font-medium">{{ u.name || '未命名' }}</div>
                  <div class="text-xs text-text-placeholder font-mono">{{ u.id }}</div>
                </button>
              </div>
            </div>
            <div v-if="selectedAddMember" class="px-3 py-2 rounded-lg bg-input-bg text-sm flex items-center justify-between">
              <div>
                <span class="text-text-body">已选择：</span>
                <span class="font-medium text-text-title">{{ selectedAddMember.name || '未命名' }}</span>
              </div>
              <div class="flex gap-2">
                <select v-model="addMemberRole" class="px-2 py-1 rounded border border-border bg-card text-sm text-text-body">
                  <option value="member">成员</option>
                  <option v-if="community.myRole === 'super_admin'" value="sub_admin">分管理员</option>
                </select>
                <button type="button" class="px-3 py-1 rounded bg-primary text-white text-sm disabled:opacity-50" :disabled="addingMember" @click="doAddMember">添加</button>
                <button type="button" class="px-2 py-1 rounded border border-border text-sm" @click="clearAddMember">取消</button>
              </div>
            </div>
          </section>

          <!-- 成员列表 -->
          <section class="bg-card rounded-xl border border-border shadow-soft p-4 space-y-3">
            <h2 class="font-bold text-text-title">成员 ({{ members.length }})</h2>
            <ul class="space-y-2">
              <li v-for="m in members" :key="m.userId" class="flex items-center justify-between py-2 border-b border-border last:border-0">
                <div class="flex items-center gap-2">
                  <PixelAvatar :seed="m.avatar || m.name || m.userId" size="sm" />
                  <span class="text-text-body">{{ m.name || m.userId }}</span>
                  <span class="text-xs text-text-placeholder">({{ roleLabel(m.role) }})</span>
                </div>
                <div v-if="canManageMember(m)" class="flex gap-2">
                  <template v-if="community.myRole === 'super_admin'">
                    <button v-if="m.role === 'member'" type="button" class="px-2 py-1 rounded border border-border text-xs" @click="setRole(m.userId, 'sub_admin')">设为分管理员</button>
                    <button v-if="m.role === 'sub_admin'" type="button" class="px-2 py-1 rounded border border-border text-xs" @click="setRole(m.userId, 'member')">撤销分管理员</button>
                  </template>
                  <button v-if="m.role !== 'super_admin' && m.userId !== userStore.user?.id" type="button" class="px-2 py-1 rounded text-red-600 border border-red-300 text-xs" @click="removeMember(m.userId)">移出</button>
                </div>
              </li>
            </ul>
          </section>
        </div>

        <!-- ==================== 公告管理 ==================== -->
        <div v-else-if="activeTab === 'announcements'" class="space-y-4" data-testid="manage-tab-announcements">
          <!-- 发布公告 -->
          <section class="bg-card rounded-xl border border-border shadow-soft p-4 sm:p-5 space-y-3">
            <h2 class="font-bold text-text-title">发布新公告</h2>
            <input
              v-model="newAnnTitle"
              type="text"
              placeholder="公告标题（必填）"
              class="w-full px-4 py-2 rounded-xl border border-border bg-input-bg text-text-body focus:outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/15"
            />
            <textarea
              v-model="newAnnContent"
              rows="3"
              placeholder="公告内容（可选）"
              class="w-full px-4 py-2 rounded-xl border border-border bg-input-bg text-text-body text-sm focus:outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/15"
            />
            <label class="flex items-center gap-2 text-sm text-text-body">
              <input v-model="newAnnPinned" type="checkbox" class="rounded" />
              <span>置顶</span>
            </label>
            <p v-if="annError" class="text-sm text-destructive">{{ annError }}</p>
            <button
              type="button"
              class="w-full py-2.5 rounded-xl bg-primary text-white text-sm font-medium disabled:opacity-50"
              :disabled="addingAnn"
              @click="createAnnouncement"
            >
              {{ addingAnn ? '发布中...' : '发布公告' }}
            </button>
          </section>

          <!-- 公告列表 -->
          <section class="bg-card rounded-xl border border-border shadow-soft p-4 sm:p-5 space-y-3">
            <h2 class="font-bold text-text-title">公告列表 ({{ sortedAnnouncements.length }})</h2>
            <p v-if="announcementsLoading" class="text-sm text-text-placeholder">加载中...</p>
            <div v-else-if="sortedAnnouncements.length === 0" class="py-6 text-center text-sm text-text-placeholder">
              暂无公告
            </div>
            <ul v-else class="space-y-2">
              <li v-for="a in sortedAnnouncements" :key="a.id" class="py-3 border-b border-border last:border-0">
                <template v-if="editingId === a.id">
                  <div class="space-y-2">
                    <input
                      v-model="editTitle"
                      type="text"
                      placeholder="公告标题（必填）"
                      class="w-full px-4 py-2 rounded-xl border border-border bg-input-bg text-text-body focus:outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/15"
                    />
                    <textarea
                      v-model="editContent"
                      rows="3"
                      placeholder="公告内容（可选）"
                      class="w-full px-4 py-2 rounded-xl border border-border bg-input-bg text-text-body text-sm focus:outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/15"
                    />
                    <label class="flex items-center gap-2 text-sm text-text-body">
                      <input v-model="editPinned" type="checkbox" class="rounded" />
                      <span>置顶</span>
                    </label>
                    <div class="flex gap-2">
                      <button
                        type="button"
                        class="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-medium disabled:opacity-50"
                        :disabled="savingAnn"
                        @click="saveEdit(a)"
                      >
                        {{ savingAnn ? '保存中...' : '保存' }}
                      </button>
                      <button type="button" class="px-3 py-1.5 rounded-lg border border-border text-xs" @click="cancelEdit">取消</button>
                    </div>
                  </div>
                </template>
                <template v-else>
                  <div class="flex items-start justify-between gap-3">
                    <div class="min-w-0">
                      <div class="text-sm font-medium text-text-title">
                        {{ a.title }}
                        <span v-if="a.isPinned" class="ml-1 inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-primary-soft text-primary align-middle">置顶</span>
                      </div>
                      <p v-if="a.content" class="text-xs text-text-body mt-1 whitespace-pre-wrap">{{ a.content }}</p>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                      <button type="button" class="px-2 py-1 rounded-lg border border-border text-text-body text-xs hover:bg-input-bg" @click="togglePin(a)">
                        {{ a.isPinned ? '取消置顶' : '置顶' }}
                      </button>
                      <button type="button" class="px-2 py-1 rounded-lg border border-border text-text-body text-xs hover:bg-input-bg" @click="startEdit(a)">
                        编辑
                      </button>
                      <button type="button" class="px-2 py-1 rounded-lg text-red-600 border border-red-300 text-xs hover:bg-red-50" @click="removeAnnouncement(a)">
                        删除
                      </button>
                    </div>
                  </div>
                </template>
              </li>
            </ul>
          </section>
        </div>

        <!-- ==================== 发布权限 ==================== -->
        <div v-else-if="activeTab === 'permissions'" class="space-y-6" data-testid="manage-tab-permissions">
          <section
            v-for="block in permissionBlocks"
            :key="block.kind"
            class="bg-card rounded-xl border border-border shadow-soft p-4 space-y-3"
          >
            <div>
              <h2 class="font-bold text-text-title">{{ block.title }}</h2>
              <p class="text-sm text-text-placeholder mt-1">{{ block.hint }}</p>
            </div>

            <div class="space-y-2">
              <label
                v-for="opt in scopeOptions"
                :key="opt.value"
                class="flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors"
                :class="scopeOf(block.kind) === opt.value ? 'border-primary bg-primary/5' : 'border-border bg-input-bg'"
              >
                <input
                  type="radio"
                  class="mt-1 accent-primary"
                  :name="`scope-${block.kind}`"
                  :value="opt.value"
                  :checked="scopeOf(block.kind) === opt.value"
                  @change="setScope(block.kind, opt.value)"
                />
                <div>
                  <div class="font-medium text-text-title">{{ opt.label }}</div>
                  <div class="text-xs text-text-placeholder">{{ opt.desc }}</div>
                </div>
              </label>
            </div>

            <div v-if="scopeOf(block.kind) === 'custom'" class="pt-1 space-y-3">
              <div class="relative">
                <input
                  :value="searchOf(block.kind)"
                  type="text"
                  placeholder="搜索本社区成员（昵称 / ID）"
                  class="w-full px-4 py-2 rounded-xl border border-border bg-input-bg text-text-body"
                  @input="onSearchInput(block.kind, $event)"
                  @focus="syncResults(block.kind)"
                />
                <div
                  v-if="resultsOf(block.kind).length > 0"
                  class="absolute z-10 w-full mt-1 bg-card border border-border rounded-xl shadow-lg max-h-48 overflow-y-auto"
                >
                  <button
                    v-for="m in resultsOf(block.kind)"
                    :key="m.userId"
                    type="button"
                    class="w-full px-4 py-2 text-left hover:bg-input-bg text-text-body text-sm border-b border-border last:border-0"
                    @click="addPermMember(block.kind, m)"
                  >
                    <div class="font-medium">{{ m.name || '未命名' }}</div>
                    <div class="text-xs text-text-placeholder font-mono">{{ m.userId }}</div>
                  </button>
                </div>
              </div>

              <div v-if="selectedOf(block.kind).length === 0" class="text-sm text-text-placeholder">
                尚未添加指定成员（管理员始终可以发布）
              </div>
              <ul v-else class="space-y-2">
                <li
                  v-for="m in selectedOf(block.kind)"
                  :key="m.userId"
                  class="flex items-center justify-between px-3 py-2 rounded-xl bg-input-bg"
                >
                  <div class="flex items-center gap-2 min-w-0">
                    <PixelAvatar :seed="m.avatar || m.name || m.userId" size="sm" />
                    <span class="text-sm text-text-body truncate">{{ m.name || m.userId }}</span>
                  </div>
                  <button type="button" class="text-xs text-destructive px-2 py-1" @click="removePermMember(block.kind, m.userId)">
                    移除
                  </button>
                </li>
              </ul>
            </div>
          </section>

          <p v-if="permError" class="text-sm text-destructive">{{ permError }}</p>
          <p v-if="permSavedTip" class="text-sm text-success">{{ permSavedTip }}</p>

          <button
            type="button"
            class="w-full py-3 rounded-xl bg-primary text-white font-medium disabled:opacity-50"
            :disabled="permSaving || community.myRole !== 'super_admin'"
            @click="savePermissions"
          >
            {{ permSaving ? '保存中...' : '保存权限设置' }}
          </button>
        </div>

        <!-- ==================== 社区设置 ==================== -->
        <div v-else-if="activeTab === 'settings'" class="space-y-4" data-testid="manage-tab-settings">
          <section class="bg-card rounded-xl border border-border shadow-soft p-4 space-y-3">
            <h2 class="font-bold text-text-title">社区可见性</h2>
            <div class="flex items-center gap-2">
              <input id="settingsIsPublic" v-model="settingsIsPublic" type="checkbox" class="rounded" @change="updatePublic" />
              <label for="settingsIsPublic" class="text-sm text-text-body">公开（未勾选则需邀请码加入并审批）</label>
            </div>
            <div v-if="community.slug" class="flex items-center gap-2">
              <span class="text-sm text-text-body">邀请码：</span>
              <code class="flex-1 px-2 py-1 rounded bg-input-bg text-text-title">{{ community.slug }}</code>
              <button type="button" class="px-3 py-1 rounded-lg border border-border text-sm" @click="copySlug">复制</button>
            </div>
            <p v-if="settingsError" class="text-sm text-destructive">{{ settingsError }}</p>
          </section>

          <section class="bg-card rounded-xl border border-border shadow-soft p-4 space-y-3">
            <h2 class="font-bold text-text-title">社区标签管理</h2>
            <NuxtLink
              :to="`/community/${id}/marketplace/settings`"
              class="flex items-center justify-between py-3 border-b border-border"
            >
              <span class="text-text-body">商城标签管理</span>
              <span class="text-text-placeholder">›</span>
            </NuxtLink>
            <NuxtLink
              :to="`/community/${id}/events/calendar-settings`"
              class="flex items-center justify-between py-3 border-b border-border"
            >
              <span class="text-text-body">活动标签管理</span>
              <span class="text-text-placeholder">›</span>
            </NuxtLink>
            <NuxtLink
              :to="`/community/${id}/tasks/tag-settings`"
              class="flex items-center justify-between py-3"
            >
              <span class="text-text-body">任务标签管理</span>
              <span class="text-text-placeholder">›</span>
            </NuxtLink>
          </section>

          <section class="bg-card rounded-xl border border-border shadow-soft p-4 space-y-3">
            <h2 class="font-bold text-text-title">社区功能包管理</h2>
            <div class="flex items-center justify-between py-3 opacity-50 cursor-not-allowed">
              <span class="text-text-body">功能包管理</span>
              <span class="text-xs text-text-placeholder">待完善</span>
            </div>
          </section>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '~/stores/user'
import { useCommunityStore } from '~/stores/community'
import PixelAvatar from '~/components/pixel/PixelAvatar.vue'
import { useFileUpload } from '~/composables/useFileUpload'
import { useApi } from '~/composables/useApi'
import {
  getCommunityById,
  updateCommunity,
  getCommunityMembers,
  transferSuperAdmin as apiTransfer,
  patchCommunityMember,
  addCommunityMember,
  getCommunityJoinRequests,
  approveJoinRequest,
  rejectJoinRequest,
  getAllUsers,
  getCommunityAnnouncements,
  createCommunityAnnouncement,
  updateCommunityAnnouncement,
  deleteCommunityAnnouncement,
  getCommunityPublishPermissions,
  updateCommunityPublishPermissions,
  getApiBaseUrl,
  type Community,
  type CommunityMemberItem,
  type JoinRequestItem,
  type UserListItem,
  type Announcement,
  type PublishScope,
  type CommunityPublishPermissions,
} from '~/utils/api'

definePageMeta({ layout: 'default' })

type TabId = 'info' | 'members' | 'announcements' | 'permissions' | 'settings'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const communityStore = useCommunityStore()
const api = useApi()
const id = route.params.id as string

const loading = ref(true)
const loadError = ref('')
const community = ref<Community | null>(null)
const activeTab = ref<TabId | null>(null)

// ---------- 权限计算（与后端规则对齐） ----------
const isSuperAdmin = computed(() => community.value?.myRole === 'super_admin')
const isCommunityAdminRole = computed(() => community.value?.myRole === 'super_admin' || community.value?.myRole === 'sub_admin')
const canEditInfo = computed(() => isSuperAdmin.value || userStore.isSystemAdmin)

const roleBadge = computed(() => {
  if (community.value?.myRole === 'super_admin') return '总管理员'
  if (community.value?.myRole === 'sub_admin') return '分管理员'
  if (userStore.isSystemAdmin) return '系统管理员'
  return ''
})

const allTabs: Array<{ id: TabId; label: string }> = [
  { id: 'info', label: '社区信息' },
  { id: 'members', label: '成员管理' },
  { id: 'announcements', label: '公告管理' },
  { id: 'permissions', label: '发布权限' },
  { id: 'settings', label: '社区设置' },
]

const visibleTabs = computed(() =>
  allTabs.filter((t) => {
    if (t.id === 'info') return canEditInfo.value
    if (t.id === 'members' || t.id === 'announcements') return isCommunityAdminRole.value
    if (t.id === 'permissions' || t.id === 'settings') return isSuperAdmin.value
    return false
  })
)

const showTabs = computed(() => !loading.value && !loadError.value && !!community.value && visibleTabs.value.length > 0)

function defaultTab(): TabId | null {
  if (isSuperAdmin.value) return 'info'
  if (canEditInfo.value) return 'info'
  if (isCommunityAdminRole.value) return 'members'
  return null
}

function isTabAllowed(tab: string): tab is TabId {
  return visibleTabs.value.some((t) => t.id === tab)
}

function selectTab(tab: TabId) {
  if (!isTabAllowed(tab)) return
  activeTab.value = tab
  if (route.query.tab !== tab) {
    router.replace({ query: { ...route.query, tab } })
  }
}

function initTabFromQuery() {
  const qTab = typeof route.query.tab === 'string' ? route.query.tab : ''
  const next = qTab && isTabAllowed(qTab) ? qTab : defaultTab()
  activeTab.value = next
  if (next && route.query.tab !== next) {
    router.replace({ query: { ...route.query, tab: next } })
  }
}

watch(
  () => route.query.tab,
  (raw) => {
    if (!community.value || loading.value) return
    const tab = typeof raw === 'string' ? raw : ''
    if (tab && isTabAllowed(tab)) {
      if (activeTab.value !== tab) activeTab.value = tab
    } else {
      const fallback = defaultTab()
      if (fallback && activeTab.value !== fallback) activeTab.value = fallback
    }
  }
)

// ==================== 社区信息（原 edit.vue） ====================
const saving = ref(false)
const infoEditing = ref(false)
const infoError = ref('')
const infoSavedTip = ref('')
const form = reactive({
  name: '',
  description: '',
  markdownIntro: '',
  pointName: '积分',
  isPublic: true,
  avatarUrl: '',
  backgroundImages: ['', '', ''] as string[],
})

const avatarInputRef = ref<HTMLInputElement | null>(null)
const {
  uploading: avatarUploading,
  previewUrl: avatarPreviewUrl,
  error: uploadError,
  uploadFile: uploadAvatarFile,
  clearPreview: clearAvatarPreview,
} = useFileUpload()
const avatarUploadError = ref<string | null>(null)
const avatarPreview = computed(() => avatarPreviewUrl.value || form.avatarUrl)

const infoBgImages = computed(() =>
  (community.value?.backgroundImages || []).filter((u) => typeof u === 'string' && u.trim()).slice(0, 3)
)

function syncInfoFormFromCommunity() {
  const c = community.value
  if (!c) return
  form.name = c.name || ''
  form.description = c.description || ''
  form.markdownIntro = c.markdownIntro || ''
  form.pointName = c.pointName || '积分'
  form.isPublic = c.isPublic !== false
  form.avatarUrl = c.avatarUrl || ''
  const bg = c.backgroundImages || []
  form.backgroundImages = [bg[0] || '', bg[1] || '', bg[2] || '']
}

function resetInfoUploadState() {
  clearAvatarPreview()
  avatarUploadError.value = null
  infoError.value = ''
  bgUploading.value = [false, false, false]
  if (avatarInputRef.value) avatarInputRef.value.value = ''
  bgInputRefs.value.forEach((el, idx) => {
    if (el) {
      el.value = ''
      bgInputRefs.value[idx] = el
    }
  })
}

function startEditInfo() {
  if (!canEditInfo.value) return
  resetInfoUploadState()
  syncInfoFormFromCommunity()
  infoSavedTip.value = ''
  infoEditing.value = true
}

function cancelEditInfo() {
  resetInfoUploadState()
  syncInfoFormFromCommunity()
  infoEditing.value = false
}

async function onAvatarFileChange(e: Event) {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  avatarUploadError.value = null
  const url = await uploadAvatarFile(file)
  if (url) form.avatarUrl = url
  else avatarUploadError.value = uploadError?.value ?? '上传失败'
  target.value = ''
}

function clearAvatar() {
  form.avatarUrl = ''
  clearAvatarPreview()
  avatarUploadError.value = null
  if (avatarInputRef.value) avatarInputRef.value.value = ''
}

const bgInputRefs = ref<(HTMLInputElement | null)[]>([])
const bgUploading = ref([false, false, false])

function setBgInputRef(el: any, idx: number) {
  if (el) bgInputRefs.value[idx] = el as HTMLInputElement
}

function triggerBgInput(idx: number) {
  bgInputRefs.value[idx]?.click()
}

async function onBgFileChange(e: Event, idx: number) {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    infoError.value = '请选择图片文件'
    target.value = ''
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    infoError.value = '图片大小不能超过5MB'
    target.value = ''
    return
  }
  bgUploading.value[idx] = true
  infoError.value = ''
  try {
    const result = await api.uploadAvatar(file)
    form.backgroundImages[idx] = result.url
  } catch (err: any) {
    infoError.value = err.message || '上传失败'
  } finally {
    bgUploading.value[idx] = false
    target.value = ''
  }
}

async function saveInfo() {
  if (!canEditInfo.value) {
    infoError.value = '无编辑权限'
    return
  }
  if (!form.name.trim()) {
    infoError.value = '请输入社区名称'
    return
  }
  saving.value = true
  infoError.value = ''
  infoSavedTip.value = ''
  try {
    const updated = await updateCommunity(id, {
      name: form.name.trim(),
      description: form.description,
      markdownIntro: form.markdownIntro,
      pointName: form.pointName || '积分',
      isPublic: form.isPublic,
      avatarUrl: form.avatarUrl || null,
      backgroundImages: form.backgroundImages.map((u) => (u || '').trim()).filter(Boolean).slice(0, 3),
    }, getApiBaseUrl())

    let nextCommunity: Community | null = null
    try {
      nextCommunity = await getCommunityById(id)
    } catch (_) {
      nextCommunity = null
    }
    if (!nextCommunity) {
      nextCommunity = {
        ...(community.value as Community),
        ...updated,
        myRole: community.value?.myRole ?? updated.myRole,
      }
    }
    if (nextCommunity) community.value = nextCommunity
    syncInfoFormFromCommunity()
    syncSettingsFromCommunity()
    clearAvatarPreview()
    avatarUploadError.value = null
    bgUploading.value = [false, false, false]
    infoEditing.value = false

    if (communityStore.currentCommunityId === id) {
      await communityStore.setCurrentCommunity(id)
    } else if (communityStore.currentCommunity?.id === id) {
      communityStore.currentCommunity = community.value
    }

    infoSavedTip.value = '保存成功'
    setTimeout(() => { infoSavedTip.value = '' }, 3000)
  } catch (e: any) {
    infoError.value = e.message || '保存失败'
  } finally {
    saving.value = false
  }
}

// ==================== 成员管理（原 manage.vue） ====================
const members = ref<(CommunityMemberItem & { id: string; avatarSeed?: string })[]>([])
const joinRequests = ref<JoinRequestItem[]>([])
const transferTarget = ref('')
const demoteTo = ref<'member' | 'sub_admin'>('member')
const transferring = ref(false)
const addMemberSearch = ref('')
const addMemberSearchResults = ref<UserListItem[]>([])
const selectedAddMember = ref<UserListItem | null>(null)
const addMemberRole = ref<'member' | 'sub_admin'>('member')
const showAddMemberDropdown = ref(false)
const allUsers = ref<UserListItem[]>([])
const addingMember = ref(false)

function roleLabel(role: string) {
  return ({ super_admin: '总管理员', sub_admin: '分管理员', member: '成员' } as Record<string, string>)[role] || role
}

function canManageMember(m: CommunityMemberItem) {
  if (community.value?.myRole === 'super_admin') return m.role !== 'super_admin'
  if (community.value?.myRole === 'sub_admin') return m.role === 'member'
  return false
}

async function loadMembers() {
  try {
    members.value = await getCommunityMembers(id, getApiBaseUrl())
  } catch (_) {
    members.value = []
  }
}

async function loadJoinRequests() {
  try {
    joinRequests.value = await getCommunityJoinRequests(id, getApiBaseUrl())
  } catch (_) {
    joinRequests.value = []
  }
}

async function loadUsers() {
  if (allUsers.value.length > 0) return
  try {
    allUsers.value = await getAllUsers(getApiBaseUrl())
  } catch (_) {
    allUsers.value = []
  }
}

async function searchAddMember() {
  const q = addMemberSearch.value.trim().toLowerCase()
  if (!q) {
    addMemberSearchResults.value = []
    return
  }
  if (allUsers.value.length === 0) {
    await loadUsers()
  }
  const memberIds = new Set(members.value.map((m) => m.userId))
  addMemberSearchResults.value = allUsers.value
    .filter((u) => !memberIds.has(u.id))
    .filter((u) =>
      (u.name && u.name.toLowerCase().includes(q)) ||
      u.id.toLowerCase().includes(q) ||
      (u.phone && u.phone.includes(q)) ||
      (u.email && u.email.toLowerCase().includes(q))
    )
    .slice(0, 10)
}

function selectAddMember(user: UserListItem) {
  selectedAddMember.value = user
  addMemberSearch.value = user.name || user.id
  showAddMemberDropdown.value = false
}

function clearAddMember() {
  selectedAddMember.value = null
  addMemberSearch.value = ''
  addMemberSearchResults.value = []
  addMemberRole.value = 'member'
}

async function doAddMember() {
  if (!selectedAddMember.value) return
  if (!isCommunityAdminRole.value) return
  if (!confirm(`确定将 ${selectedAddMember.value.name || selectedAddMember.value.id} 添加为${addMemberRole.value === 'sub_admin' ? '分管理员' : '成员'}？`)) return
  addingMember.value = true
  try {
    const role = addMemberRole.value === 'sub_admin' && community.value?.myRole === 'super_admin' ? 'sub_admin' : 'member'
    await addCommunityMember(id, { userId: selectedAddMember.value.id, role }, getApiBaseUrl())
    clearAddMember()
    await Promise.all([loadMembers(), loadJoinRequests()])
  } catch (e: any) {
    alert(e.message || '添加失败')
  } finally {
    addingMember.value = false
  }
}

async function doTransfer() {
  if (!transferTarget.value) return
  if (community.value?.myRole !== 'super_admin') return
  if (!confirm('确定将总管理员转让给该成员？')) return
  transferring.value = true
  try {
    await apiTransfer(id, { targetUserId: transferTarget.value, demoteTo: demoteTo.value }, getApiBaseUrl())
    await Promise.all([loadMembers(), loadJoinRequests()])
    router.push('/')
  } catch (e: any) {
    alert(e.message || '转让失败')
  } finally {
    transferring.value = false
  }
}

async function setRole(userId: string, role: 'member' | 'sub_admin') {
  if (community.value?.myRole !== 'super_admin') return
  try {
    await patchCommunityMember(id, userId, { role }, getApiBaseUrl())
    await loadMembers()
  } catch (e: any) {
    alert(e.message || '操作失败')
  }
}

async function removeMember(userId: string) {
  if (!isCommunityAdminRole.value) return
  if (!confirm('确定将该成员移出社区？')) return
  try {
    await patchCommunityMember(id, userId, { action: 'remove' }, getApiBaseUrl())
    await Promise.all([loadMembers(), loadJoinRequests()])
  } catch (e: any) {
    alert(e.message || '操作失败')
  }
}

async function approve(requestId: string) {
  try {
    await approveJoinRequest(id, requestId, getApiBaseUrl())
    joinRequests.value = joinRequests.value.filter((r) => r.id !== requestId)
    await loadMembers()
  } catch (e: any) {
    alert(e.message || '操作失败')
  }
}

async function reject(requestId: string) {
  try {
    await rejectJoinRequest(id, requestId, getApiBaseUrl())
    joinRequests.value = joinRequests.value.filter((r) => r.id !== requestId)
  } catch (e: any) {
    alert(e.message || '操作失败')
  }
}

// ==================== 公告管理 ====================
const announcements = ref<Announcement[]>([])
const announcementsLoading = ref(false)
const newAnnTitle = ref('')
const newAnnContent = ref('')
const newAnnPinned = ref(false)
const addingAnn = ref(false)
const savingAnn = ref(false)
const annError = ref('')
const editingId = ref<string | null>(null)
const editTitle = ref('')
const editContent = ref('')
const editPinned = ref(false)

const sortedAnnouncements = computed(() =>
  [...announcements.value].sort((a, b) => {
    const pinDiff = Number(!!b.isPinned) - Number(!!a.isPinned)
    if (pinDiff !== 0) return pinDiff
    return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  })
)

async function loadAnnouncements() {
  announcementsLoading.value = true
  try {
    announcements.value = await getCommunityAnnouncements(id, getApiBaseUrl())
  } catch (_) {
    announcements.value = []
  } finally {
    announcementsLoading.value = false
  }
}

async function createAnnouncement() {
  if (!isCommunityAdminRole.value) return
  const title = newAnnTitle.value.trim()
  if (!title) {
    annError.value = '请输入公告标题'
    return
  }
  addingAnn.value = true
  annError.value = ''
  try {
    await createCommunityAnnouncement(id, {
      title,
      content: newAnnContent.value.trim(),
      isPinned: newAnnPinned.value,
    }, getApiBaseUrl())
    newAnnTitle.value = ''
    newAnnContent.value = ''
    newAnnPinned.value = false
    await loadAnnouncements()
  } catch (e: any) {
    annError.value = e.message || '发布失败'
  } finally {
    addingAnn.value = false
  }
}

function startEdit(a: Announcement) {
  editingId.value = a.id
  editTitle.value = a.title || ''
  editContent.value = a.content || ''
  editPinned.value = !!a.isPinned
  annError.value = ''
}

function cancelEdit() {
  editingId.value = null
  editTitle.value = ''
  editContent.value = ''
  editPinned.value = false
}

async function saveEdit(a: Announcement) {
  if (!isCommunityAdminRole.value) return
  const title = editTitle.value.trim()
  if (!title) {
    annError.value = '请输入公告标题'
    return
  }
  savingAnn.value = true
  annError.value = ''
  try {
    await updateCommunityAnnouncement(id, a.id, {
      title,
      content: editContent.value,
      isPinned: editPinned.value,
    }, getApiBaseUrl())
    cancelEdit()
    await loadAnnouncements()
  } catch (e: any) {
    annError.value = e.message || '保存失败'
  } finally {
    savingAnn.value = false
  }
}

async function togglePin(a: Announcement) {
  if (!isCommunityAdminRole.value) return
  annError.value = ''
  try {
    await updateCommunityAnnouncement(id, a.id, {
      title: a.title,
      content: a.content || '',
      isPinned: !a.isPinned,
    }, getApiBaseUrl())
    await loadAnnouncements()
  } catch (e: any) {
    annError.value = e.message || '操作失败'
  }
}

async function removeAnnouncement(a: Announcement) {
  if (!isCommunityAdminRole.value) return
  if (!confirm(`确定删除公告「${a.title}」？删除后将无法恢复。`)) return
  annError.value = ''
  try {
    await deleteCommunityAnnouncement(id, a.id, getApiBaseUrl())
    if (editingId.value === a.id) cancelEdit()
    announcements.value = announcements.value.filter((x) => x.id !== a.id)
  } catch (e: any) {
    annError.value = e.message || '删除失败'
  }
}

// ==================== 发布权限（原 permissions.vue） ====================
type PermKind = 'task' | 'event'

const permSaving = ref(false)
const permError = ref('')
const permSavedTip = ref('')

const taskScope = ref<PublishScope>('everyone')
const eventScope = ref<PublishScope>('admins')
const taskUserIds = ref<string[]>([])
const eventUserIds = ref<string[]>([])

const taskSearch = ref('')
const eventSearch = ref('')
const taskResults = ref<CommunityMemberItem[]>([])
const eventResults = ref<CommunityMemberItem[]>([])

const scopeOptions: Array<{ value: PublishScope; label: string; desc: string }> = [
  { value: 'admins', label: '仅管理员', desc: '总管理员 + 分管理员' },
  { value: 'everyone', label: '所有人', desc: '本社区全体成员' },
  { value: 'custom', label: '指定人', desc: '管理员 + 下方指定的成员' },
]

const permissionBlocks = [
  { kind: 'task' as PermKind, title: '成员任务权限管理', hint: '设置谁可以在本社区发布任务，默认所有人' },
  { kind: 'event' as PermKind, title: '成员活动权限管理', hint: '设置谁可以在本社区发布活动，默认仅管理员' },
]

function scopeOf(kind: PermKind) {
  return kind === 'task' ? taskScope.value : eventScope.value
}

function setScope(kind: PermKind, scope: PublishScope) {
  if (kind === 'task') taskScope.value = scope
  else eventScope.value = scope
  if (scope === 'custom') syncResults(kind)
}

function searchOf(kind: PermKind) {
  return kind === 'task' ? taskSearch.value : eventSearch.value
}

function resultsOf(kind: PermKind) {
  return kind === 'task' ? taskResults.value : eventResults.value
}

function selectedIdsOf(kind: PermKind) {
  return kind === 'task' ? taskUserIds.value : eventUserIds.value
}

function selectedOf(kind: PermKind) {
  const ids = selectedIdsOf(kind)
  return ids
    .map((uid) => members.value.find((m) => m.userId === uid))
    .filter(Boolean) as (CommunityMemberItem & { id: string; avatarSeed?: string })[]
}

function onSearchInput(kind: PermKind, e: Event) {
  const value = (e.target as HTMLInputElement).value
  if (kind === 'task') taskSearch.value = value
  else eventSearch.value = value
  syncResults(kind)
}

function syncResults(kind: PermKind) {
  const q = searchOf(kind).trim().toLowerCase()
  const selected = new Set(selectedIdsOf(kind))
  const base = members.value.filter((m) => !selected.has(m.userId))
  const filtered = q
    ? base.filter(
        (m) =>
          (m.name && m.name.toLowerCase().includes(q)) ||
          m.userId.toLowerCase().includes(q)
      )
    : base
  const list = filtered.slice(0, 10)
  if (kind === 'task') taskResults.value = list
  else eventResults.value = list
}

function closeResults(kind: PermKind) {
  if (kind === 'task') taskResults.value = []
  else eventResults.value = []
}

function addPermMember(kind: PermKind, m: CommunityMemberItem) {
  const ids = selectedIdsOf(kind)
  if (!ids.includes(m.userId)) ids.push(m.userId)
  if (kind === 'task') taskSearch.value = ''
  else eventSearch.value = ''
  closeResults(kind)
}

function removePermMember(kind: PermKind, userId: string) {
  const ids = selectedIdsOf(kind)
  const idx = ids.indexOf(userId)
  if (idx >= 0) ids.splice(idx, 1)
  closeResults(kind)
}

function applyConfig(config: CommunityPublishPermissions) {
  taskScope.value = config.taskScope
  eventScope.value = config.eventScope
  taskUserIds.value = [...config.taskUserIds]
  eventUserIds.value = [...config.eventUserIds]
}

async function loadPublishPermissions() {
  try {
    const permissions = await getCommunityPublishPermissions(id, getApiBaseUrl())
    if (permissions) applyConfig(permissions)
  } catch (_) {
    // 加载失败时保留默认值，保存时会再次校验权限
  }
}

async function savePermissions() {
  if (community.value?.myRole !== 'super_admin') {
    permError.value = '无权限，仅总管理员可设置'
    return
  }
  if (permSaving.value) return
  permSaving.value = true
  permError.value = ''
  permSavedTip.value = ''
  try {
    const res = await updateCommunityPublishPermissions(
      id,
      {
        taskScope: taskScope.value,
        eventScope: eventScope.value,
        taskUserIds: taskUserIds.value,
        eventUserIds: eventUserIds.value,
      },
      getApiBaseUrl()
    )
    applyConfig(res)
    permSavedTip.value = '保存成功'
    setTimeout(() => { permSavedTip.value = '' }, 3000)
  } catch (e: any) {
    permError.value = e.message || '保存失败'
  } finally {
    permSaving.value = false
  }
}

// ==================== 社区设置（原 settings.vue） ====================
const settingsIsPublic = ref(true)
const settingsError = ref('')

function syncSettingsFromCommunity() {
  settingsIsPublic.value = community.value?.isPublic !== false
}

async function updatePublic() {
  if (community.value?.myRole !== 'super_admin') {
    settingsIsPublic.value = community.value?.isPublic !== false
    settingsError.value = '无权限，仅总管理员可设置'
    return
  }
  if (!community.value) return
  settingsError.value = ''
  try {
    await updateCommunity(id, { isPublic: settingsIsPublic.value }, getApiBaseUrl())
    community.value = { ...community.value, isPublic: settingsIsPublic.value }
    syncInfoFormFromCommunity()
    if (communityStore.currentCommunityId === id) {
      await communityStore.setCurrentCommunity(id)
    } else if (communityStore.currentCommunity?.id === id) {
      communityStore.currentCommunity = community.value
    }
  } catch (e: any) {
    settingsIsPublic.value = community.value.isPublic !== false
    settingsError.value = e.message || '更新失败'
  }
}

function copySlug() {
  if (!community.value?.slug) return
  navigator.clipboard.writeText(community.value.slug)
    .then(() => alert('已复制邀请码'))
    .catch(() => alert('复制失败，请手动复制邀请码'))
}

// ==================== 初始化 ====================
async function load() {
  loading.value = true
  loadError.value = ''
  try {
    await userStore.getUser().catch(() => null)
    const communityData = await getCommunityById(id)
    if (!communityData) {
      loadError.value = '社区不存在或您无权查看'
      return
    }
    community.value = communityData
    syncInfoFormFromCommunity()
    syncSettingsFromCommunity()

    if (isCommunityAdminRole.value) {
      await Promise.all([loadMembers(), loadJoinRequests(), loadAnnouncements()])
    }
    if (isSuperAdmin.value) {
      await loadPublishPermissions()
    }
    initTabFromQuery()
  } catch (e: any) {
    community.value = null
    loadError.value = e?.message || '加载失败'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>
