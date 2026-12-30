<template>
  <div class="events-page" data-testid="events-page">
    <!-- ==================== 页头（标题 + 操作 + 标签筛选 + 我的活动） ==================== -->
    <header class="card events-head" data-testid="events-page-header">
      <div class="head-row">
        <div class="head-title-row">
          <h1 class="page-title">活动</h1>
          <div class="head-right">
            <div v-if="isSuperAdmin || canCreateEvent" class="head-actions">
              <NuxtLink
                v-if="isSuperAdmin"
                :to="`/community/${communityId}/events/calendar-settings`"
                class="btn btn-secondary btn-sm"
                data-testid="tag-manage-btn"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.568 3H5.25A2.25 2.25 0 0 0 3 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 0 0 5.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 0 0 9.568 3Z" /><path d="M6.5 6.5h.01" /></svg>
                标签管理
              </NuxtLink>
              <NuxtLink
                v-if="canCreateEvent"
                :to="`/community/${communityId}/events/create`"
                class="btn btn-primary btn-sm"
                data-testid="create-event-btn"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4.5v15m7.5-7.5h-15" /></svg>
                创建活动
              </NuxtLink>
            </div>
            <div class="view-toggle" role="group" aria-label="视图切换">
              <button
                type="button"
                :class="{ active: viewMode === 'list' }"
                :aria-pressed="viewMode === 'list'"
                data-testid="view-toggle-list"
                @click="viewMode = 'list'"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" /></svg>
                列表
              </button>
              <button
                type="button"
                :class="{ active: viewMode === 'calendar' }"
                :aria-pressed="viewMode === 'calendar'"
                data-testid="view-toggle-calendar"
                @click="switchToCalendar()"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" /></svg>
                日历
              </button>
            </div>
          </div>
        </div>
        <p class="page-sub">
          发现{{ communityName ? communityName + '社区' : '社区' }}里的线下共学、乡村体验与工作坊，报名参与，认识邻里。
        </p>
      </div>

      <div class="tag-bar">
        <span class="filter-label">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.568 3H5.25A2.25 2.25 0 0 0 3 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 0 0 5.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 0 0 9.568 3Z" /><path d="M6.5 6.5h.01" /></svg>
          标签
        </span>
        <div class="tag-filters" role="group" aria-label="标签筛选">
          <button
            type="button"
            class="tag-btn"
            :class="{ active: !filterTagId }"
            data-testid="tag-filter-all"
            @click="setTagFilter('')"
          >
            全部
          </button>
          <button
            v-for="t in activeTags"
            :key="t.id"
            type="button"
            class="tag-btn"
            :class="{ active: filterTagId === t.id }"
            :style="filterTagId === t.id ? {} : tagPillStyle(t.colorHex)"
            :data-testid="`tag-filter-${t.id}`"
            @click="setTagFilter(t.id)"
          >
            <span class="tag-dot" :style="{ backgroundColor: filterTagId === t.id ? 'rgba(255,255,255,0.9)' : t.colorHex }"></span>
            {{ t.name }}
          </button>
        </div>
        <button
          type="button"
          class="mine-toggle"
          :class="{ active: mineOnly }"
          :aria-pressed="mineOnly"
          data-testid="mine-toggle"
          @click="mineOnly = !mineOnly"
        >
          <span class="checkbox" :class="{ checked: mineOnly }">
            <svg v-if="mineOnly" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.75l6 6 9-13.5" /></svg>
          </span>
          我的活动
        </button>
      </div>

      <div class="filter-row">
        <div class="seg seg-sm" role="group" aria-label="活动状态">
          <button
            v-for="tab in statusTabs"
            :key="tab.v"
            type="button"
            class="seg-btn"
            :class="{ active: statusTab === tab.v }"
            :aria-pressed="statusTab === tab.v"
            :data-testid="`status-tab-${tab.v}`"
            @click="statusTab = tab.v"
          >
            {{ tab.l }}
          </button>
        </div>
        <div class="filter-right">
          <div class="search-box">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" /></svg>
            <input
              v-model="searchQuery"
              class="search-input"
              type="text"
              placeholder="搜索活动标题、简介、标签…"
              aria-label="搜索活动"
              data-testid="events-search"
            />
          </div>
          <div class="select-box">
            <select v-model="sortBy" aria-label="排序方式" data-testid="events-sort">
              <option value="default">默认排序</option>
              <option value="upcoming">即将开始</option>
              <option value="participants">报名人数最多</option>
            </select>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m19.5 8.25-7.5 7.5-7.5-7.5" /></svg>
          </div>
          <span class="result-count" data-testid="events-result-count">共 {{ visibleEvents.length }} 个活动</span>
        </div>
      </div>
    </header>

    <!-- ==================== 列表视图 ==================== -->
    <template v-if="viewMode === 'list'">
      <div v-if="loading && !events.length" class="card state-card">加载中…</div>
      <div v-else-if="!visibleEvents.length" class="card empty-state" data-testid="events-empty">
        <span class="empty-ico">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" /></svg>
        </span>
        <template v-if="hasActiveFilters">
          <h3 class="empty-title">没有找到匹配的活动</h3>
          <p class="empty-sub">试试调整搜索关键词、状态或标签筛选。</p>
          <button type="button" class="btn btn-secondary btn-sm" @click="clearFilters">清除筛选</button>
        </template>
        <template v-else>
          <h3 class="empty-title">暂无活动</h3>
          <p class="empty-sub">这个社区还没有发布活动。</p>
          <NuxtLink v-if="canCreateEvent" :to="`/community/${communityId}/events/create`" class="btn btn-primary btn-sm">
            创建活动
          </NuxtLink>
        </template>
      </div>
      <template v-else>
        <section class="events-grid" aria-label="活动列表" data-testid="events-grid">
          <article
            v-for="ev in visibleEvents"
            :key="ev.id"
            class="card event-card"
            :class="{
              'is-ended': eventStatus(ev) === 'ended',
              'is-pinned': isDesktop && ev.isPinned
            }"
            :data-testid="`event-card-${ev.id}`"
          >
            <div class="ec-top">
              <div class="date-tile">
                <span class="m">{{ displayOccDate(ev).month }}月</span>
                <span class="d">{{ displayOccDate(ev).day }}</span>
              </div>
              <div class="ec-badges">
                <span class="badge" :class="statusMeta(eventStatus(ev)).cls">
                  <span class="dot"></span>{{ statusMeta(eventStatus(ev)).label }}
                </span>
                <span class="badge badge-neutral">{{ kindLabel(ev) }}</span>
                <span v-if="ev.tag" class="tag-chip" :style="tagChipStyle(ev.tag)">
                  <span class="tag-dot" :style="{ backgroundColor: ev.tag.colorHex }"></span>{{ ev.tag.name }}
                </span>
                <span v-if="isDesktop && ev.isPinned" class="badge badge-warning pin-badge">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M6.32 2.577a49.255 49.255 0 0 1 11.36 0c1.497.174 2.57 1.46 2.57 2.93V21a.75.75 0 0 1-1.085.67L12 18.089l-7.165 3.583A.75.75 0 0 1 3.75 21V5.507c0-1.47 1.073-2.756 2.57-2.93Z" clip-rule="evenodd" /></svg>
                  置顶
                </span>
              </div>
              <button
                v-if="isDesktop && isAdmin"
                type="button"
                class="pin-toggle"
                :class="{ pinned: ev.isPinned }"
                :title="ev.isPinned ? '取消置顶' : '置顶'"
                :aria-label="ev.isPinned ? '取消置顶' : '置顶'"
                :data-testid="`pin-toggle-${ev.id}`"
                @click="togglePin(ev)"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.32 2.577a49.255 49.255 0 0 1 11.36 0c1.497.174 2.57 1.46 2.57 2.93V21a.75.75 0 0 1-1.085.67L12 18.089l-7.165 3.583A.75.75 0 0 1 3.75 21V5.507c0-1.47 1.073-2.756 2.57-2.93Z" /></svg>
              </button>
            </div>

            <NuxtLink :to="detailLink(ev)" class="ec-title" :data-testid="`event-title-${ev.id}`">{{ ev.title }}</NuxtLink>
            <p class="ec-desc">{{ ev.description || '暂无简介' }}</p>

            <div class="ec-meta">
              <div class="meta-row">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>
                <span>{{ fmtEventTime(ev) }}</span>
              </div>
              <div class="meta-row">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" /></svg>
                <span>报名截止 {{ fmtDateTime(ev.registrationEnd) }}</span>
              </div>
              <div
                v-if="ev.locationText"
                class="meta-row ec-location"
                :data-testid="`event-location-${ev.id}`"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" /><path d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" /></svg>
                <span>地点：{{ ev.locationText }}</span>
              </div>
            </div>

            <div class="ec-people-wrap">
              <div class="ec-people" :data-testid="`event-capacity-${ev.id}`">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" /></svg>
                <span v-if="capacityOf(ev) != null">
                  已报 <b>{{ joinedCountOf(ev) }}</b> / {{ capacityOf(ev) }} 人
                </span>
                <span v-else>已报 <b>{{ ev.participantCount }}</b> 人</span>
                <span
                  v-if="capacityOf(ev) != null"
                  class="ec-remain"
                  :class="{ full: remainOf(ev) <= 0 }"
                >
                  {{ remainOf(ev) > 0 ? `剩余 ${remainOf(ev)} 个名额` : '已满员' }}
                </span>
              </div>
              <div
                v-if="capacityOf(ev) != null"
                class="ec-progress"
                role="progressbar"
                aria-label="报名进度"
                aria-valuemin="0"
                :aria-valuemax="capacityOf(ev)"
                :aria-valuenow="Math.min(joinedCountOf(ev), capacityOf(ev) ?? 0)"
              >
                <div
                  class="ec-progress-fill"
                  :class="{ full: remainOf(ev) <= 0 }"
                  :style="{ width: progressPct(ev) + '%' }"
                ></div>
              </div>
            </div>

            <div class="ec-foot">
              <div class="ec-price">
                <template v-if="priceInfo(ev).free">
                  <span class="free">免费</span>
                </template>
                <template v-else>
                  <span class="amount">{{ priceInfo(ev).text }}</span>
                  <span v-if="priceInfo(ev).unit" class="unit">{{ priceInfo(ev).unit }}</span>
                </template>
              </div>
              <div class="ec-actions">
                <template v-if="eventStatus(ev) === 'ended'">
                  <span class="btn btn-disabled btn-signup" aria-disabled="true">活动已结束</span>
                </template>
                <template v-else-if="isRegisteredForCurrent(ev)">
                  <span class="ec-registered">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.75l6 6 9-13.5" /></svg>
                    已报名
                  </span>
                  <NuxtLink :to="detailLink(ev)" class="btn btn-secondary btn-signup" :data-testid="`event-detail-${ev.id}`">查看详情</NuxtLink>
                </template>
                <template v-else-if="eventStatus(ev) === 'open'">
                  <NuxtLink :to="detailLink(ev)" class="btn btn-primary btn-signup" :data-testid="`event-register-${ev.id}`">报名</NuxtLink>
                </template>
                <template v-else>
                  <NuxtLink :to="detailLink(ev)" class="btn btn-secondary btn-signup" :data-testid="`event-detail-${ev.id}`">查看详情</NuxtLink>
                </template>
              </div>
            </div>
          </article>
        </section>
        <p v-if="loadingMore" class="list-end">加载更多…</p>
        <div v-else-if="hasMore" class="list-more">
          <button type="button" class="btn btn-secondary btn-sm" data-testid="events-load-more" @click="loadMore">加载更多</button>
        </div>
        <div v-else class="list-end">已显示全部 {{ visibleEvents.length }} 个活动</div>
      </template>
    </template>

    <!-- ==================== 日历视图 ==================== -->
    <div v-else class="calendar-view" data-testid="events-calendar">
      <section class="card cal-toolbar">
        <div class="cal-toolbar-row">
          <div class="seg seg-sm" role="group" aria-label="日历粒度">
            <button
              v-for="s in calScaleOptions"
              :key="s.v"
              type="button"
              class="seg-btn"
              :class="{ active: calScale === s.v }"
              :data-testid="`calendar-scale-${s.v}`"
              @click="calScale = s.v; loadCalendar()"
            >
              {{ s.l }}
            </button>
          </div>
          <div class="cal-nav">
            <button type="button" class="icon-btn" aria-label="上一段" data-testid="calendar-prev" @click="navCal(-1)">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15.75 19.5-7.5-7.5 7.5-7.5" /></svg>
            </button>
            <span class="cal-title">{{ calTitle }}</span>
            <button type="button" class="icon-btn" aria-label="下一段" data-testid="calendar-next" @click="navCal(1)">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
            </button>
          </div>
          <div class="cal-toolbar-right">
            <div class="tag-filters">
              <button
                type="button"
                class="tag-btn"
                :class="{ active: !filterTagId }"
                @click="setTagFilter('')"
              >
                全部标签
              </button>
              <button
                v-for="t in activeTags.slice(0, 4)"
                :key="t.id"
                type="button"
                class="tag-btn"
                :class="{ active: filterTagId === t.id }"
                :style="filterTagId === t.id ? {} : tagPillStyle(t.colorHex)"
                @click="setTagFilter(t.id)"
              >
                <span class="tag-dot" :style="{ backgroundColor: filterTagId === t.id ? 'rgba(255,255,255,0.9)' : t.colorHex }"></span>
                {{ t.name }}
              </button>
            </div>
          </div>
        </div>
      </section>

      <p v-if="calLoading" class="card state-card">加载中…</p>
      <template v-else>
        <!-- 月 -->
        <div v-if="calScale === 'month'" class="card cal-month">
          <div class="cal-week-head">
            <span v-for="w in weekDayLabels" :key="w">{{ w }}</span>
          </div>
          <div class="cal-month-grid">
            <button
              v-for="(cell, idx) in monthCells"
              :key="idx"
              type="button"
              class="cal-day-cell"
              :disabled="!cell.dayKey"
              @click="cell.dayKey && openDayModal(cell.dayKey)"
            >
              <template v-if="cell.dayKey">
                <div class="cal-day-num">{{ cell.dayNum }}</div>
                <div class="space-y-0.5">
                  <!-- 活动缩略 -->
                  <div
                    v-for="item in eventsForDay(cell.dayKey).slice(0, 3)"
                    :key="item.ev.id + item.occ.id"
                    class="cal-chip"
                    :style="{ backgroundColor: item.ev.tag?.colorHex || '#64748b' }"
                  >
                    <span class="truncate flex-1">{{ item.ev.title }}</span>
                    <svg v-if="isOccRegistered(item.ev, item.occ.id)" width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true"><path d="M4.5 12.75l6 6 9-13.5" /></svg>
                  </div>
                  <!-- 任务缩略 -->
                  <div
                    v-for="tc in taskCardsForDay(cell.dayKey).slice(0, Math.max(0, 3 - eventsForDay(cell.dayKey).slice(0, 3).length))"
                    :key="'t-' + tc.taskInfoId + tc.labelType"
                    class="cal-chip cal-chip-task"
                    :style="{ borderColor: tc.borderColor, color: tc.borderColor }"
                  >
                    <svg v-if="tc.userStatus === 'completed'" width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true"><path d="M4.5 12.75l6 6 9-13.5" /></svg>
                    <svg v-else-if="tc.userStatus === 'submitted'" width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true"><path d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" /></svg>
                    <svg v-else-if="tc.userStatus === 'claimed'" width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true"><path d="M9 12h3.75M9 15h3.75M9 18h3.75m3-6v7.5M7.5 3h9a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-9a2.25 2.25 0 0 1-2.25-2.25V5.25A2.25 2.25 0 0 1 7.5 3Z" /></svg>
                    <span class="truncate flex-1">({{ taskLabelShort(tc) }}){{ truncateTitle(tc.title) }}</span>
                  </div>
                  <span v-if="totalCardsForDay(cell.dayKey) > 3" class="cal-more">+{{ totalCardsForDay(cell.dayKey) - 3 }}更多</span>
                </div>
              </template>
            </button>
          </div>
        </div>

        <!-- 周 -->
        <div v-else-if="calScale === 'week'" class="cal-week-grid">
          <button
            v-for="wd in weekStrip"
            :key="wd.dayKey"
            type="button"
            class="card cal-week-cell"
            @click="openDayModal(wd.dayKey)"
          >
            <div class="cal-week-label">{{ wd.label }}</div>
            <div class="mt-2 space-y-1">
              <!-- 活动缩略 -->
              <div
                v-for="item in eventsForDay(wd.dayKey).slice(0, 4)"
                :key="item.ev.id + item.occ.id"
                class="cal-chip"
                :style="{ backgroundColor: item.ev.tag?.colorHex || '#64748b' }"
              >
                <span class="truncate flex-1">{{ item.ev.title }}</span>
                <svg v-if="isOccRegistered(item.ev, item.occ.id)" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true"><path d="M4.5 12.75l6 6 9-13.5" /></svg>
              </div>
              <!-- 任务缩略 -->
              <div
                v-for="tc in taskCardsForDay(wd.dayKey).slice(0, Math.max(0, 4 - eventsForDay(wd.dayKey).slice(0, 4).length))"
                :key="'t-' + tc.taskInfoId + tc.labelType"
                class="cal-chip cal-chip-task"
                :style="{ borderColor: tc.borderColor, color: tc.borderColor }"
              >
                <svg v-if="tc.userStatus === 'completed'" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true"><path d="M4.5 12.75l6 6 9-13.5" /></svg>
                <svg v-else-if="tc.userStatus === 'submitted'" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true"><path d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" /></svg>
                <svg v-else-if="tc.userStatus === 'claimed'" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true"><path d="M9 12h3.75M9 15h3.75M9 18h3.75m3-6v7.5M7.5 3h9a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-9a2.25 2.25 0 0 1-2.25-2.25V5.25A2.25 2.25 0 0 1 7.5 3Z" /></svg>
                <span class="truncate flex-1">({{ taskLabelShort(tc) }}){{ truncateTitle(tc.title) }}</span>
              </div>
              <span v-if="totalCardsForDay(wd.dayKey) > 4" class="cal-more">+{{ totalCardsForDay(wd.dayKey) - 4 }}更多</span>
            </div>
          </button>
        </div>

        <!-- 日 -->
        <div v-else class="space-y-2">
          <p v-if="!dayList.length && !dayTaskCards.length" class="card state-card">当日无活动场次</p>
          <!-- 活动卡片 -->
          <NuxtLink
            v-for="item in dayList"
            :key="item.ev.id + item.occ.id"
            :to="`/community/${communityId}/events/${item.ev.id}`"
            class="card day-event-card"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="flex-1 min-w-0">
                <div class="flex items-start gap-2">
                  <span
                    v-if="item.ev.tag"
                    class="tag-chip"
                    :style="tagChipStyle(item.ev.tag)"
                  >
                    <span class="tag-dot" :style="{ backgroundColor: item.ev.tag.colorHex }"></span>{{ item.ev.tag.name }}
                  </span>
                </div>
                <h3 class="font-semibold text-text-title mt-1.5">{{ item.ev.title }}</h3>
                <p class="text-xs text-text-placeholder mt-1">{{ fmtOcc(item.occ) }}</p>
              </div>
              <span v-if="isOccRegistered(item.ev, item.occ.id)" class="ec-registered shrink-0 self-center">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.75l6 6 9-13.5" /></svg>
                已报名
              </span>
            </div>
          </NuxtLink>
          <!-- 任务卡片 -->
          <NuxtLink
            v-for="tc in dayTaskCards"
            :key="'t-' + tc.taskInfoId + tc.labelType"
            :to="`/tasks/${tc.taskId}`"
            class="card day-event-card task-calendar-card"
            :style="{ borderColor: tc.borderColor }"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-1.5">
                  <svg v-if="tc.userStatus === 'completed'" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="text-success shrink-0" aria-hidden="true"><path d="M4.5 12.75l6 6 9-13.5" /></svg>
                  <svg v-else-if="tc.userStatus === 'submitted'" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-primary shrink-0" aria-hidden="true"><path d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" /></svg>
                  <svg v-else-if="tc.userStatus === 'claimed'" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-warning shrink-0" aria-hidden="true"><path d="M9 12h3.75M9 15h3.75M9 18h3.75m3-6v7.5M7.5 3h9a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-9a2.25 2.25 0 0 1-2.25-2.25V5.25A2.25 2.25 0 0 1 7.5 3Z" /></svg>
                  <h3 class="font-semibold text-text-title">{{ truncateTitle(tc.title, 10) }}</h3>
                </div>
                <p class="text-xs text-text-placeholder mt-1">{{ tc.dateLabel }}</p>
              </div>
              <span class="shrink-0 text-xs text-primary font-medium self-end">任务详情</span>
            </div>
          </NuxtLink>
        </div>
      </template>
    </div>

    <Teleport to="body">
      <div
        v-if="modalDayKey"
        class="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center p-4"
        @click.self="modalDayKey = null"
      >
        <div class="bg-card rounded-t-2xl sm:rounded-2xl border border-border p-4 max-w-lg w-full max-h-[70vh] overflow-y-auto">
          <div class="flex justify-between items-center mb-3">
            <h3 class="font-semibold text-lg text-text-title">{{ modalDayLabel }}</h3>
            <button type="button" class="text-text-placeholder text-sm" @click="modalDayKey = null">关闭</button>
          </div>
          <ul class="space-y-3">
            <!-- 活动卡片 -->
            <li v-for="item in modalDayItems" :key="item.ev.id + item.occ.id">
              <NuxtLink
                :to="`/community/${communityId}/events/${item.ev.id}`"
                class="block rounded-xl border border-border p-3 hover:bg-input-bg"
                @click="modalDayKey = null"
              >
                <div class="flex gap-2 items-center justify-between">
                  <div class="flex gap-2 items-center min-w-0">
                    <span
                      v-if="item.ev.tag"
                      class="tag-chip shrink-0"
                      :style="tagChipStyle(item.ev.tag)"
                    >
                      <span class="tag-dot" :style="{ backgroundColor: item.ev.tag.colorHex }"></span>{{ item.ev.tag.name }}
                    </span>
                    <span class="font-medium text-text-title truncate">{{ item.ev.title }}</span>
                  </div>
                  <svg v-if="isOccRegistered(item.ev, item.occ.id)" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 text-success" aria-hidden="true"><path d="M4.5 12.75l6 6 9-13.5" /></svg>
                </div>
                <p class="text-xs text-text-placeholder mt-1">{{ fmtOcc(item.occ) }}</p>
              </NuxtLink>
            </li>
            <!-- 任务卡片 -->
            <li v-for="tc in modalDayTaskCards" :key="'t-' + tc.taskInfoId + tc.labelType">
              <NuxtLink
                :to="`/tasks/${tc.taskId}`"
                class="block rounded-xl border p-3 hover:bg-input-bg task-calendar-card"
                :style="{ borderColor: tc.borderColor }"
                @click="modalDayKey = null"
              >
                <div class="flex gap-2 items-center justify-between">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <svg v-if="tc.userStatus === 'completed'" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="text-success shrink-0" aria-hidden="true"><path d="M4.5 12.75l6 6 9-13.5" /></svg>
                    <svg v-else-if="tc.userStatus === 'submitted'" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-primary shrink-0" aria-hidden="true"><path d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" /></svg>
                    <svg v-else-if="tc.userStatus === 'claimed'" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-warning shrink-0" aria-hidden="true"><path d="M9 12h3.75M9 15h3.75M9 18h3.75m3-6v7.5M7.5 3h9a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-9a2.25 2.25 0 0 1-2.25-2.25V5.25A2.25 2.25 0 0 1 7.5 3Z" /></svg>
                    <span class="font-medium text-text-title truncate">{{ truncateTitle(tc.title, 10) }}</span>
                  </div>
                </div>
                <div class="flex items-center justify-between mt-1">
                  <p class="text-xs text-text-placeholder">{{ tc.dateLabel }}</p>
                  <span class="text-xs text-primary font-medium">任务详情</span>
                </div>
              </NuxtLink>
            </li>
          </ul>
          <p v-if="!modalDayItems.length && !modalDayTaskCards.length" class="text-text-placeholder text-sm py-6 text-center">当日无活动场次</p>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import type { CalendarTag, CalendarTaskCard, CommunityEventListItem, CommunityEventOccurrence } from '~/utils/api'
import { useCommunityStore } from '~/stores/community'
import { getPointLabel } from '~/utils/display'

definePageMeta({ layout: 'default', middleware: 'auth' })

const route = useRoute()
const api = useApi()
const toast = useToast()
const communityStore = useCommunityStore()

const communityId = computed(() => route.params.id as string)
const communityName = computed(() => communityStore.currentCommunity?.name || '')
const pointName = computed(() => getPointLabel(communityStore.currentCommunity?.pointName))
const isAdmin = computed(() => {
  const r = communityStore.currentCommunity?.myRole
  return r === 'super_admin' || r === 'sub_admin'
})
const isSuperAdmin = computed(() => communityStore.currentCommunity?.myRole === 'super_admin')

// 手机端（<1024px）不展示置顶标记/置顶按钮，保持简洁列表
const isDesktop = ref(true)
let desktopMql: MediaQueryList | null = null
function handleDesktopChange(e: MediaQueryListEvent) {
  isDesktop.value = e.matches
}

// 社区发布权限：默认仅管理员可发活动，总管理员可放开
const canCreateEvent = ref(false)
async function loadCreatePermission() {
  try {
    const perm = await getCommunityPublishPermissions(communityId.value)
    canCreateEvent.value = perm.canPublishEvent === true
  } catch (_) {
    canCreateEvent.value = isAdmin.value
  }
}

const viewMode = ref<'list' | 'calendar'>('list')
const calScale = ref<'month' | 'week' | 'day'>('month')
const calScaleOptions = [
  { v: 'month' as const, l: '月' },
  { v: 'week' as const, l: '周' },
  { v: 'day' as const, l: '日' }
]

const cursor = ref(new Date())
const calendarEvents = ref<CommunityEventListItem[]>([])
const taskCards = ref<CalendarTaskCard[]>([])
const calLoading = ref(false)

const tags = ref<CalendarTag[]>([])
const activeTags = computed(() => tags.value.filter(t => !t.archived))

const events = ref<CommunityEventListItem[]>([])
const total = ref(0)
const offset = ref(0)
const pageSize = 50
const loading = ref(true)
const loadingMore = ref(false)
const filterTagId = ref('')
const mineOnly = ref(false)

const statusTabs: { v: 'all' | 'open' | 'upcoming' | 'ended'; l: string }[] = [
  { v: 'all', l: '全部' },
  { v: 'open', l: '报名中' },
  { v: 'upcoming', l: '即将开始' },
  { v: 'ended', l: '已结束' }
]
const statusTab = ref<'all' | 'open' | 'upcoming' | 'ended'>('all')
const searchQuery = ref('')
const sortBy = ref<'default' | 'upcoming' | 'participants'>('default')

const modalDayKey = ref<string | null>(null)
const weekDayLabels = ['日', '一', '二', '三', '四', '五', '六']

// ==================== 状态 / 时间辅助 ====================

function localDayKey(iso: string): string {
  const d = new Date(iso)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function occRegWindow(ev: CommunityEventListItem, occ: CommunityEventOccurrence): { start: number; end: number } {
  const occAny = occ as CommunityEventOccurrence & { registrationStart?: string | null; registrationEnd?: string | null }
  if (occAny.registrationStart && occAny.registrationEnd) {
    return { start: new Date(occAny.registrationStart).getTime(), end: new Date(occAny.registrationEnd).getTime() }
  }
  if (ev.kind === 'pack') {
    const occDate = new Date(occ.activityStart)
    const y = occDate.getFullYear()
    const m = occDate.getMonth()
    const d = occDate.getDate()
    const evRegStart = new Date(ev.registrationStart)
    const evRegEnd = new Date(ev.registrationEnd)
    return {
      start: new Date(y, m, d, evRegStart.getHours(), evRegStart.getMinutes(), evRegStart.getSeconds()).getTime(),
      end: new Date(y, m, d, evRegEnd.getHours(), evRegEnd.getMinutes(), evRegEnd.getSeconds()).getTime()
    }
  }
  return { start: new Date(ev.registrationStart).getTime(), end: new Date(ev.registrationEnd).getTime() }
}

function sortedOccurrences(ev: CommunityEventListItem): CommunityEventOccurrence[] {
  return [...ev.occurrences].sort(
    (a, b) => new Date(a.activityStart).getTime() - new Date(b.activityStart).getTime()
  )
}

function isEnded(ev: CommunityEventListItem) {
  const ends = ev.occurrences.map((o) => new Date(o.activityEnd).getTime())
  if (!ends.length) return false
  return Math.max(...ends) < Date.now()
}

function isRegistrationOpen(ev: CommunityEventListItem): boolean {
  if (isEnded(ev)) return false
  const now = Date.now()
  if (ev.kind === 'pack') {
    return ev.occurrences.some((o) => {
      const w = occRegWindow(ev, o)
      const actEnd = new Date(o.activityEnd).getTime()
      return now >= w.start && now <= w.end && now <= actEnd
    })
  }
  const rs = new Date(ev.registrationStart).getTime()
  const re = new Date(ev.registrationEnd).getTime()
  return now >= rs && now <= re
}

type EventStatus = 'open' | 'upcoming' | 'ended'
function eventStatus(ev: CommunityEventListItem): EventStatus {
  if (isEnded(ev)) return 'ended'
  if (isRegistrationOpen(ev)) return 'open'
  return 'upcoming'
}

function statusMeta(s: EventStatus): { label: string; cls: string } {
  if (s === 'open') return { label: '报名中', cls: 'badge-success' }
  if (s === 'upcoming') return { label: '即将开始', cls: 'badge-primary' }
  return { label: '已结束', cls: 'badge-muted' }
}

function kindLabel(ev: CommunityEventListItem): string {
  if (ev.kind === 'pack') return `活动包 · 共 ${ev.occurrences.length} 场`
  if (ev.kind === 'composite') return '复合活动'
  return '单一活动'
}

function detailLink(ev: CommunityEventListItem) {
  return `/community/${communityId.value}/events/${ev.id}`
}

// ==================== 展示格式化 ====================

const WEEK_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

function pad2(n: number) {
  return String(n).padStart(2, '0')
}

function fmtDay(iso: string): string {
  if (!iso) return '待定'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '待定'
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

function fmtDayWithWeek(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '待定'
  return `${d.getMonth() + 1}月${d.getDate()}日（${WEEK_LABELS[d.getDay()]}）`
}

function fmtTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

function fmtDateTime(iso: string): string {
  if (!iso) return '待定'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '待定'
  return `${d.getMonth() + 1}月${d.getDate()}日 ${fmtTime(iso)}`
}

function occDateTile(iso: string): { month: number | string; day: string } {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return { month: '-', day: '--' }
  return { month: d.getMonth() + 1, day: pad2(d.getDate()) }
}

/** 用于卡片日期块：优先取下一场未结束的场次，否则取最后一场 */
function displayOccDate(ev: CommunityEventListItem): { month: number | string; day: string } {
  const sorted = sortedOccurrences(ev)
  if (!sorted.length) return { month: '-', day: '--' }
  const now = Date.now()
  const next = sorted.find((o) => new Date(o.activityEnd).getTime() >= now)
  const o = next || sorted[sorted.length - 1]
  return occDateTile(o.activityStart)
}

function fmtOccurrenceSpan(s: string, e: string): string {
  const sd = new Date(s)
  const ed = new Date(e)
  if (Number.isNaN(sd.getTime()) || Number.isNaN(ed.getTime())) return '待定'
  if (localDayKey(s) === localDayKey(e)) {
    return `${fmtDayWithWeek(s)} ${fmtTime(s)} – ${fmtTime(e)}`
  }
  return `${fmtDay(s)} ${fmtTime(s)} – ${fmtDay(e)} ${fmtTime(e)}`
}

/** 列表卡片时间：活动包展示整体区间及总场次数 */
function fmtEventTime(ev: CommunityEventListItem): string {
  const sorted = sortedOccurrences(ev)
  if (!sorted.length) return '时间待定'
  if (ev.kind === 'pack' && sorted.length > 1) {
    const first = sorted[0]
    const last = sorted[sorted.length - 1]
    return `${fmtDay(first.activityStart)} – ${fmtDay(last.activityStart)} · 共 ${sorted.length} 场`
  }
  const now = Date.now()
  const o = sorted.find((x) => new Date(x.activityEnd).getTime() >= now) || sorted[sorted.length - 1]
  return fmtOccurrenceSpan(o.activityStart, o.activityEnd)
}

function priceInfo(ev: CommunityEventListItem): { free: boolean; text: string; unit: string } {
  if (ev.kind === 'single') {
    const p = Number(ev.options[0]?.price || 0)
    return p > 0 ? { free: false, text: `${p} ${pointName.value}`, unit: '/ 人' } : { free: true, text: '免费', unit: '' }
  }
  const positive = ev.options.map((o) => Number(o.price) || 0).filter((p) => p > 0)
  if (!positive.length) return { free: true, text: '免费', unit: '' }
  const min = Math.min(...positive)
  return { free: false, text: `${min} ${pointName.value}起`, unit: ev.options.length > 1 ? '' : '/ 人' }
}

function capacityOf(ev: CommunityEventListItem): number | null {
  const c = ev.maxCapacity
  return typeof c === 'number' && c > 0 ? c : null
}

function joinedCountOf(ev: CommunityEventListItem): number {
  return ev.participantUserCount ?? ev.participantCount ?? 0
}

function remainOf(ev: CommunityEventListItem): number {
  const c = capacityOf(ev)
  if (c == null) return 0
  return Math.max(0, c - joinedCountOf(ev))
}

function progressPct(ev: CommunityEventListItem): number {
  const c = capacityOf(ev)
  if (c == null) return 0
  return Math.min(100, Math.max(0, Math.round((joinedCountOf(ev) / c) * 100)))
}

// ==================== 标签颜色（真实标签色） ====================

function hexToRgba(hex: string, alpha: number): string {
  const h = (hex || '').replace('#', '').trim()
  if (h.length !== 6 && h.length !== 3) return `rgba(37, 99, 235, ${alpha})`
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  if ([r, g, b].some((n) => Number.isNaN(n))) return `rgba(37, 99, 235, ${alpha})`
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function tagChipStyle(tag: { colorHex: string }) {
  return {
    backgroundColor: hexToRgba(tag.colorHex, 0.1),
    boxShadow: `inset 0 0 0 1px ${hexToRgba(tag.colorHex, 0.3)}`
  }
}

function tagPillStyle(colorHex: string) {
  return {
    backgroundColor: hexToRgba(colorHex, 0.1),
    borderColor: hexToRgba(colorHex, 0.35),
    color: 'var(--title)'
  }
}

// ==================== 报名状态 ====================

function isRegisteredForCurrent(ev: CommunityEventListItem): boolean {
  if (!ev.myOccIds?.length) return false
  if (ev.kind === 'pack') {
    const now = Date.now()
    const sorted = sortedOccurrences(ev)
    const currentOcc = sorted.find((o) => now <= new Date(o.activityEnd).getTime()) || sorted[sorted.length - 1]
    return currentOcc ? ev.myOccIds.includes(currentOcc.id) : false
  }
  return true
}

function isOccRegistered(ev: CommunityEventListItem, occId: string): boolean {
  return ev.myOccIds?.includes(occId) ?? false
}

// ==================== 列表筛选 / 排序（客户端） ====================

function nextStartMs(ev: CommunityEventListItem): number {
  const now = Date.now()
  const future = sortedOccurrences(ev).find((o) => new Date(o.activityEnd).getTime() >= now)
  if (future) return new Date(future.activityStart).getTime()
  const sorted = sortedOccurrences(ev)
  return sorted.length ? new Date(sorted[sorted.length - 1].activityStart).getTime() + 1e12 : Number.MAX_SAFE_INTEGER
}

const visibleEvents = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  let list = events.value.filter((ev) => {
    if (statusTab.value !== 'all' && eventStatus(ev) !== statusTab.value) return false
    if (q) {
      const hay = `${ev.title || ''} ${ev.description || ''} ${ev.tag?.name || ''} ${kindLabel(ev)}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
  if (sortBy.value === 'upcoming') {
    list = [...list].sort((a, b) => nextStartMs(a) - nextStartMs(b))
  } else if (sortBy.value === 'participants') {
    list = [...list].sort((a, b) => b.participantCount - a.participantCount)
  }
  return list
})

const hasActiveFilters = computed(
  () => !!searchQuery.value.trim() || statusTab.value !== 'all' || !!filterTagId.value || mineOnly.value
)

const hasMore = computed(() => events.value.length < total.value)

function clearFilters() {
  searchQuery.value = ''
  statusTab.value = 'all'
  sortBy.value = 'default'
  filterTagId.value = ''
  mineOnly.value = false
}

function setTagFilter(id: string) {
  filterTagId.value = id
}

// ==================== 任务卡片辅助函数 ====================

/** 任务标签缩写（月/周缩略用） */
function taskLabelShort(tc: CalendarTaskCard): string {
  if (tc.labelType === 'start') return '开领'
  if (tc.labelType === 'deadline') return '领截'
  return '截止'
}

/** 截断标题，maxChars 个汉字，超出加… */
function truncateTitle(title: string, maxChars: number = 10): string {
  if (!title) return ''
  if (title.length <= maxChars) return title
  return title.slice(0, maxChars) + '…'
}

/** 获取某天的任务卡片（按 sortTime 排序） */
function taskCardsForDay(dayKey: string): CalendarTaskCard[] {
  return taskCards.value
    .filter((tc) => tc.dateKey === dayKey)
    .sort((a, b) => new Date(a.sortTime).getTime() - new Date(b.sortTime).getTime())
}

/** 某天活动 + 任务卡片总数 */
function totalCardsForDay(dayKey: string): number {
  return eventsForDay(dayKey).length + taskCardsForDay(dayKey).length
}

// ==================== 日历辅助函数 ====================

function rangeFromCursor(scale: 'month' | 'week' | 'day', d: Date): { from: string; to: string } {
  if (scale === 'month') {
    const y = d.getFullYear()
    const m = d.getMonth()
    const start = new Date(y, m, 1)
    const end = new Date(y, m + 1, 0, 23, 59, 59, 999)
    return { from: start.toISOString(), to: end.toISOString() }
  }
  if (scale === 'week') {
    const day = d.getDay()
    const start = new Date(d)
    start.setDate(d.getDate() - day)
    start.setHours(0, 0, 0, 0)
    const end = new Date(start)
    end.setDate(start.getDate() + 6)
    end.setHours(23, 59, 59, 999)
    return { from: start.toISOString(), to: end.toISOString() }
  }
  const start = new Date(d)
  start.setHours(0, 0, 0, 0)
  const end = new Date(d)
  end.setHours(23, 59, 59, 999)
  return { from: start.toISOString(), to: end.toISOString() }
}

const calTitle = computed(() => {
  const d = cursor.value
  if (calScale.value === 'month') {
    return `${d.getFullYear()}年${d.getMonth() + 1}月`
  }
  if (calScale.value === 'week') {
    const { from, to } = rangeFromCursor('week', d)
    const a = new Date(from)
    const b = new Date(to)
    return `${a.getMonth() + 1}/${a.getDate()} – ${b.getMonth() + 1}/${b.getDate()}`
  }
  return d.toLocaleDateString('zh-CN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
})

const monthCells = computed(() => {
  const d = cursor.value
  const y = d.getFullYear()
  const m = d.getMonth() + 1
  const first = new Date(y, m - 1, 1)
  const lastDay = new Date(y, m, 0).getDate()
  const pad = first.getDay()
  const cells: Array<{ dayKey: string | null; dayNum?: number }> = []
  for (let i = 0; i < pad; i++) cells.push({ dayKey: null })
  for (let day = 1; day <= lastDay; day++) {
    const key = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    cells.push({ dayKey: key, dayNum: day })
  }
  while (cells.length % 7 !== 0) cells.push({ dayKey: null })
  return cells
})

const weekStrip = computed(() => {
  const d = new Date(cursor.value)
  const day = d.getDay()
  const start = new Date(d)
  start.setDate(d.getDate() - day)
  start.setHours(12, 0, 0, 0)
  const out: { dayKey: string; label: string }[] = []
  for (let i = 0; i < 7; i++) {
    const x = new Date(start)
    x.setDate(start.getDate() + i)
    const key = localDayKey(x.toISOString())
    out.push({
      dayKey: key,
      label: `${weekDayLabels[x.getDay()]} ${x.getMonth() + 1}/${x.getDate()}`
    })
  }
  return out
})

function occOnDay(ev: CommunityEventListItem, dayKey: string): CommunityEventOccurrence[] {
  return ev.occurrences.filter((o) => localDayKey(o.activityStart) === dayKey)
}

function eventsForDay(dayKey: string): { ev: CommunityEventListItem; occ: CommunityEventOccurrence }[] {
  const items: { ev: CommunityEventListItem; occ: CommunityEventOccurrence }[] = []
  const seen = new Set<string>()
  for (const ev of calendarEvents.value) {
    for (const occ of occOnDay(ev, dayKey)) {
      const key = ev.id + occ.id
      if (!seen.has(key)) {
        seen.add(key)
        items.push({ ev, occ })
      }
    }
  }
  items.sort((a, b) => new Date(a.occ.activityStart).getTime() - new Date(b.occ.activityStart).getTime())
  return items
}

const dayList = computed(() => {
  const dayKey = localDayKey(cursor.value.toISOString())
  const items: { ev: CommunityEventListItem; occ: CommunityEventOccurrence }[] = []
  for (const ev of calendarEvents.value) {
    for (const occ of occOnDay(ev, dayKey)) {
      items.push({ ev, occ })
    }
  }
  items.sort((a, b) => new Date(a.occ.activityStart).getTime() - new Date(b.occ.activityStart).getTime())
  return items
})

/** 日视图的任务卡片 */
const dayTaskCards = computed(() => {
  const dayKey = localDayKey(cursor.value.toISOString())
  return taskCardsForDay(dayKey)
})

const modalDayLabel = computed(() => {
  if (!modalDayKey.value) return ''
  const [y, m, d] = modalDayKey.value.split('-').map(Number)
  return `${y}年${m}月${d}日`
})

const modalDayItems = computed(() => {
  if (!modalDayKey.value) return []
  const key = modalDayKey.value
  const items: { ev: CommunityEventListItem; occ: CommunityEventOccurrence }[] = []
  for (const ev of calendarEvents.value) {
    for (const occ of occOnDay(ev, key)) {
      items.push({ ev, occ })
    }
  }
  items.sort((a, b) => new Date(a.occ.activityStart).getTime() - new Date(b.occ.activityStart).getTime())
  return items
})

/** 弹窗中的任务卡片 */
const modalDayTaskCards = computed(() => {
  if (!modalDayKey.value) return []
  return taskCardsForDay(modalDayKey.value)
})

function fmtOcc(occ: CommunityEventOccurrence) {
  const s = new Date(occ.activityStart)
  const e = new Date(occ.activityEnd)
  return `${s.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })} – ${e.toLocaleString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`
}

function openDayModal(dayKey: string) {
  modalDayKey.value = dayKey
}

function navCal(delta: number) {
  const d = new Date(cursor.value)
  if (calScale.value === 'month') {
    d.setMonth(d.getMonth() + delta)
    d.setDate(1)
  } else if (calScale.value === 'week') {
    d.setDate(d.getDate() + delta * 7)
  } else {
    d.setDate(d.getDate() + delta)
  }
  cursor.value = d
  loadCalendar()
}

function switchToCalendar() {
  viewMode.value = 'calendar'
  loadCalendar()
}

async function loadCalendar() {
  if (viewMode.value !== 'calendar') return
  calLoading.value = true
  try {
    const { from, to } = rangeFromCursor(calScale.value, cursor.value)
    // 并行请求活动和任务卡片
    const [eventsResult, taskCardsResult] = await Promise.allSettled([
      api.listCommunityEventsCalendar(communityId.value, {
        from,
        to,
        tagId: filterTagId.value || undefined,
        mine: mineOnly.value
      }),
      api.getTaskCalendarCards(communityId.value, { from, to, mine: mineOnly.value })
    ])

    if (eventsResult.status === 'fulfilled') {
      calendarEvents.value = eventsResult.value.events
    } else {
      toast.add({ title: eventsResult.reason?.message || '日历加载失败', color: 'red' })
      calendarEvents.value = []
    }

    if (taskCardsResult.status === 'fulfilled') {
      taskCards.value = taskCardsResult.value.cards
    } else {
      // 任务卡片加载失败不影响活动显示
      console.warn('任务卡片加载失败:', taskCardsResult.reason)
      taskCards.value = []
    }
  } catch (e: any) {
    toast.add({ title: e?.message || '日历加载失败', color: 'red' })
    calendarEvents.value = []
    taskCards.value = []
  } finally {
    calLoading.value = false
  }
}

// ==================== 数据加载 ====================

async function load(reset: boolean) {
  if (reset) {
    offset.value = 0
    events.value = []
  }
  loading.value = true
  try {
    const { events: rows, total: t } = await api.listCommunityEvents(communityId.value, {
      tagId: filterTagId.value || undefined,
      mine: mineOnly.value,
      limit: pageSize,
      offset: offset.value
    })
    if (reset) events.value = rows
    else events.value = [...events.value, ...rows]
    total.value = t
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

async function loadMore() {
  if (!hasMore.value || loadingMore.value || loading.value) return
  loadingMore.value = true
  offset.value = events.value.length
  try {
    const { events: rows, total: t } = await api.listCommunityEvents(communityId.value, {
      tagId: filterTagId.value || undefined,
      mine: mineOnly.value,
      limit: pageSize,
      offset: offset.value
    })
    events.value = [...events.value, ...rows]
    total.value = t
  } catch (e) {
    console.error(e)
  } finally {
    loadingMore.value = false
  }
}

function onWindowScroll() {
  if (typeof window === 'undefined') return
  if (viewMode.value !== 'list') return
  const doc = document.documentElement
  if (window.innerHeight + window.scrollY >= doc.scrollHeight - 160) loadMore()
}

async function togglePin(ev: CommunityEventListItem) {
  try {
    await api.pinCommunityEvent(communityId.value, ev.id, !ev.isPinned)
    toast.add({ title: ev.isPinned ? '已取消置顶' : '已置顶', color: 'green' })
    await load(true)
    if (viewMode.value === 'calendar') await loadCalendar()
  } catch (e: any) {
    toast.add({ title: e?.message || '操作失败', color: 'red' })
  }
}

watch([filterTagId, mineOnly], () => {
  if (viewMode.value === 'calendar') loadCalendar()
  else load(true)
})

watch(calScale, () => {
  if (viewMode.value === 'calendar') loadCalendar()
})

watch(viewMode, (v) => {
  if (v === 'calendar') loadCalendar()
})

onMounted(async () => {
  if (typeof window !== 'undefined') {
    desktopMql = window.matchMedia('(min-width: 1024px)')
    isDesktop.value = desktopMql.matches
    desktopMql.addEventListener('change', handleDesktopChange)
  }
  await communityStore.setCurrentCommunity(communityId.value)
  await loadCreatePermission()
  try {
    tags.value = await api.listCalendarTags(communityId.value)
  } catch {
    tags.value = []
  }
  await load(true)
  window.addEventListener('scroll', onWindowScroll, { passive: true })
})

onUnmounted(() => {
  window.removeEventListener('scroll', onWindowScroll)
  if (desktopMql) desktopMql.removeEventListener('change', handleDesktopChange)
})

watch(communityId, async () => {
  tags.value = await api.listCalendarTags(communityId.value).catch(() => [])
  await loadCreatePermission()
  await load(true)
  if (viewMode.value === 'calendar') await loadCalendar()
})
</script>

<style scoped>
.events-page {
  --border-strong: #D5DAE8;
  --hairline: #EEF1F6;
  --title: #1A1D2E;
  --body: #5C6478;
  --placeholder: #8B93A7;
  --brand: #2563EB;
  --brand-hover: #1D4ED8;
  --brand-soft: #EFF6FF;
  --brand-border: #BFDBFE;
  --input-bg: #F8F9FC;
  --success-c: #047857;
  --success-soft-c: #E7F6EF;
  --warning-c: #B45309;
  --warning-soft-c: #FFF4E5;
  --warning-border-c: #FDE3BE;
  --destructive-c: #B91C1C;
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  color: var(--body);
  padding-bottom: 96px;
}

/* ---------------- Buttons / controls ---------------- */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  letter-spacing: 0.01em;
  box-shadow: none;
  text-decoration: none;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
.btn-sm { height: 32px; padding: 0 11px; font-size: 12.5px; border-radius: 8px; }
.btn-signup { height: 36px; min-width: 84px; padding: 0 18px; border-radius: 9px; font-size: 13.5px; }
.btn-primary { background: var(--brand); color: #fff; }
.btn-primary:hover { background: var(--brand-hover); }
.btn-secondary { background: #fff; color: var(--title); border: 1px solid var(--border); }
.btn-secondary:hover { background: var(--input-bg); }
.btn-disabled { background: var(--input-bg); color: var(--placeholder); border: 1px solid var(--border); cursor: default; }

.seg {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 10px;
  background: var(--input-bg);
  box-shadow: inset 0 0 0 1px var(--border);
}
.seg-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 28px;
  padding: 0 11px;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--body);
  white-space: nowrap;
  background: transparent;
  border: 0;
  cursor: pointer;
}
.seg-btn.active {
  background: #fff;
  color: var(--brand);
  font-weight: 600;
  box-shadow: inset 0 0 0 1px var(--border);
}

.icon-btn {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--body);
  background: #fff;
  border: 1px solid var(--border);
  cursor: pointer;
}
.icon-btn:hover { background: var(--input-bg); }

/* ---------------- Page head (restored original header card) ---------------- */
.card {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 12px;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04), 0 8px 24px rgba(16, 24, 40, 0.04);
  overflow: hidden;
}
.events-head { margin-bottom: 16px; }
.head-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 18px 22px 14px;
}
.head-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
}
.head-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  flex-shrink: 0;
  flex-wrap: wrap;
}
.page-title {
  margin: 0;
  font-size: 23px;
  line-height: 32px;
  font-weight: 600;
  color: var(--title);
  letter-spacing: 0.005em;
}
.page-sub { margin: 0; font-size: 13px; line-height: 20px; color: var(--body); }
.head-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; flex-wrap: wrap; }

.tag-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 11px 22px;
  border-top: 1px solid var(--hairline);
  background: #FBFCFE;
}
.filter-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: var(--placeholder);
  margin-right: 2px;
}
.tag-filters { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; }
.tag-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: #fff;
  font-size: 12px;
  font-weight: 500;
  color: var(--body);
  white-space: nowrap;
  cursor: pointer;
}
.tag-btn .tag-dot { width: 6px; height: 6px; border-radius: 999px; }
.tag-btn.active { background: var(--brand); border-color: var(--brand); color: #fff; font-weight: 600; }

.mine-toggle {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 28px;
  padding: 0 4px;
  border-radius: 8px;
  border: 0;
  background: transparent;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--body);
  cursor: pointer;
  white-space: nowrap;
}
.mine-toggle.active { color: var(--brand); font-weight: 600; }
.checkbox {
  width: 16px;
  height: 16px;
  border-radius: 5px;
  border: 1.5px solid var(--border-strong);
  background: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #fff;
}
.checkbox.checked { background: var(--brand); border-color: var(--brand); }

.filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 22px;
  border-top: 1px solid var(--hairline);
}
.filter-right { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
.search-box { position: relative; }
.search-box svg {
  position: absolute;
  left: 11px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--placeholder);
  pointer-events: none;
}
.search-input {
  width: 230px;
  max-width: 100%;
  height: 34px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--input-bg);
  padding: 0 12px 0 33px;
  font-size: 12.5px;
  color: var(--title);
  outline: none;
}
.search-input:focus { border-color: var(--brand-border); background: #fff; }
.search-input::placeholder { color: var(--placeholder); }
.select-box { position: relative; display: inline-flex; align-items: center; }
.select-box select {
  appearance: none;
  height: 34px;
  padding: 0 28px 0 11px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--input-bg);
  font-size: 12.5px;
  font-weight: 500;
  color: var(--body);
  outline: none;
  cursor: pointer;
}
.select-box svg {
  position: absolute;
  right: 9px;
  color: var(--placeholder);
  pointer-events: none;
}
.result-count { font-size: 12px; color: var(--placeholder); font-variant-numeric: tabular-nums; white-space: nowrap; }

/* ---------------- Badges / chips ---------------- */
.badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  flex-shrink: 0;
}
.badge .dot { width: 5px; height: 5px; border-radius: 999px; background: currentColor; }
.badge-success { background: var(--success-soft-c); color: var(--success-c); }
.badge-primary { background: var(--brand-soft); color: var(--brand); }
.badge-warning { background: var(--warning-soft-c); color: var(--warning-c); }
.badge-neutral { background: var(--input-bg); color: var(--body); box-shadow: inset 0 0 0 1px var(--border); }
.badge-muted { background: #F1F4F9; color: #7C8599; }
.pin-badge { gap: 4px; }

.tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  color: var(--title);
  background: var(--input-bg);
  box-shadow: inset 0 0 0 1px var(--border);
  flex-shrink: 0;
}
.tag-chip .tag-dot { width: 6px; height: 6px; border-radius: 999px; flex-shrink: 0; }

/* ---------------- Events grid + card (reference image states) ---------------- */
.events-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
  align-items: stretch;
}
.event-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 16px 18px 14px;
  border-radius: 14px;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.event-card:hover { border-color: var(--border-strong); }
.event-card.is-pinned {
  border-color: var(--warning-border-c);
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04), 0 10px 26px -14px rgba(180, 83, 9, 0.28);
}
.event-card.is-pinned::before {
  content: '';
  position: absolute;
  left: 0;
  top: 18px;
  bottom: 18px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: #F59E0B;
}

.ec-top { display: flex; align-items: center; gap: 10px; min-width: 0; }
.date-tile {
  width: 50px;
  height: 54px;
  border-radius: 11px;
  background: #fff;
  border: 1px solid var(--border);
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.05);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  line-height: 1;
  flex-shrink: 0;
}
.date-tile .m { font-size: 10.5px; font-weight: 600; color: var(--brand); letter-spacing: 0.03em; }
.date-tile .d { margin-top: 4px; font-size: 20px; font-weight: 700; color: var(--title); font-variant-numeric: tabular-nums; }
.ec-badges { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; min-width: 0; flex: 1; }

.pin-toggle {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: #fff;
  color: var(--placeholder);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  cursor: pointer;
  margin-left: auto;
}
.pin-toggle:hover { background: var(--input-bg); }
.pin-toggle.pinned { background: var(--warning-soft-c); border-color: var(--warning-border-c); color: var(--warning-c); }

.ec-title {
  margin: 12px 0 5px;
  font-size: 17px;
  line-height: 24px;
  font-weight: 600;
  color: var(--title);
  letter-spacing: 0.003em;
  text-decoration: none;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.ec-title:hover { color: var(--brand); }
.ec-desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 19px;
  color: var(--body);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 38px;
}

.ec-meta { margin-top: 11px; display: flex; flex-direction: column; gap: 6px; }
.meta-row {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  line-height: 19px;
  color: var(--body);
  min-width: 0;
}
.meta-row svg { color: var(--placeholder); flex-shrink: 0; }
.meta-row span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.ec-people-wrap { margin-top: 10px; margin-bottom: 14px; }
.ec-people {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  row-gap: 3px;
  font-size: 12.5px;
  line-height: 20px;
  color: var(--body);
  min-width: 0;
}
.ec-people svg { color: var(--brand); flex-shrink: 0; }
.ec-people b { font-size: 14px; font-weight: 700; color: var(--title); font-variant-numeric: tabular-nums; }
.ec-people .ec-remain {
  margin-left: auto;
  font-size: 11.5px;
  color: var(--placeholder);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.ec-people .ec-remain.full { color: #DC2626; font-weight: 600; }
.ec-progress {
  margin-top: 7px;
  height: 6px;
  border-radius: 999px;
  background: #E8EEFA;
  overflow: hidden;
}
.ec-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--brand);
  transition: width 0.25s ease;
}
.ec-progress-fill.full { background: #EF4444; }
.ec-location svg { color: var(--brand); }

.ec-foot {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--hairline);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.ec-price { display: flex; align-items: baseline; gap: 5px; min-width: 0; }
.ec-price .amount { font-size: 19px; line-height: 26px; font-weight: 700; color: var(--title); letter-spacing: 0.005em; font-variant-numeric: tabular-nums; }
.ec-price .unit { font-size: 12px; color: var(--placeholder); }
.ec-price .free { font-size: 15px; font-weight: 600; color: var(--success-c); }
.ec-actions { display: inline-flex; align-items: center; gap: 8px; flex-shrink: 0; flex-wrap: wrap; }
.ec-registered {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 30px;
  padding: 0 10px;
  border-radius: 8px;
  background: var(--success-soft-c);
  color: var(--success-c);
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
}

.event-card.is-ended { background: #FCFCFE; border-color: #EDF0F6; box-shadow: none; }
.event-card.is-ended .ec-title { color: #6B7387; }
.event-card.is-ended .ec-desc,
.event-card.is-ended .meta-row,
.event-card.is-ended .ec-people { color: var(--placeholder); }
.event-card.is-ended .meta-row svg,
.event-card.is-ended .ec-people svg { color: #B2B8C6; }
.event-card.is-ended .ec-location svg { color: #B2B8C6; }
.event-card.is-ended .ec-progress-fill { background: #B2B8C6; }
.event-card.is-ended .date-tile { background: #F4F6FA; border-color: var(--border); }
.event-card.is-ended .date-tile .m { color: var(--placeholder); }
.event-card.is-ended .date-tile .d { color: var(--body); }
.event-card.is-ended .ec-price .amount { color: #6B7387; }
.event-card.is-ended .ec-price .free { color: var(--placeholder); }

/* ---------------- States ---------------- */
.state-card { padding: 40px 16px; text-align: center; font-size: 13px; color: var(--placeholder); }
.empty-state {
  padding: 40px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  text-align: center;
}
.empty-ico {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: var(--brand-soft);
  color: var(--brand);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.empty-title { margin: 4px 0 0; font-size: 16px; font-weight: 600; color: var(--title); }
.empty-sub { margin: 0 0 4px; font-size: 12.5px; color: var(--body); }

.list-end {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 18px 0 0;
  font-size: 12px;
  color: var(--placeholder);
}
.list-end::before,
.list-end::after {
  content: '';
  height: 1px;
  width: 44px;
  background: var(--border);
}
.list-more { display: flex; justify-content: center; padding: 18px 0 0; }

/* ---------------- View toggle (list / calendar segmented pill in page head) ---------------- */
.view-toggle {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 999px;
  background: #fff;
  border: 1px solid var(--border);
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04);
  flex-shrink: 0;
}
.view-toggle button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 13px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--body);
  white-space: nowrap;
  background: transparent;
  border: 0;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}
.view-toggle button:hover:not(.active) { background: var(--input-bg); color: var(--title); }
.view-toggle button.active {
  background: var(--brand);
  color: #fff;
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.08), 0 4px 10px -4px rgba(37, 99, 235, 0.32);
}

/* ---------------- Calendar view ---------------- */
.calendar-view {
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.cal-toolbar { padding: 10px 14px; }
.cal-toolbar-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.cal-nav { display: inline-flex; align-items: center; gap: 8px; }
.cal-title { font-size: 13.5px; font-weight: 600; color: var(--title); min-width: 88px; text-align: center; }
.cal-toolbar-right { margin-left: auto; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
.cal-month { overflow: hidden; }
.cal-week-head {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  text-align: center;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--placeholder);
  padding: 8px 0;
  background: var(--input-bg);
  border-bottom: 1px solid var(--border);
}
.cal-month-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 1px;
  background: var(--border);
}
.cal-day-cell {
  min-height: 78px;
  min-width: 0;
  padding: 4px;
  text-align: left;
  background: #fff;
  border: 0;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.cal-day-cell:hover { background: var(--input-bg); }
.cal-day-cell:disabled { opacity: 0.4; cursor: default; background: var(--input-bg); }
.cal-day-num { font-size: 11.5px; font-weight: 500; color: var(--title); margin-bottom: 3px; }
.cal-chip {
  font-size: 10px;
  line-height: 1.35;
  border-radius: 4px;
  padding: 1px 3px;
  color: #fff;
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
  overflow: hidden;
}
.cal-chip-task { background: #fff; border: 1px solid; }
.cal-more { font-size: 10px; color: var(--placeholder); }
.cal-week-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px; }
.cal-week-cell {
  border-radius: 12px;
  padding: 8px;
  text-align: left;
  min-height: 100px;
  min-width: 0;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.cal-week-cell:hover { background: var(--input-bg); }
.cal-week-label { font-size: 12px; font-weight: 600; color: var(--title); }
.day-event-card {
  display: block;
  padding: 14px;
  border-radius: 12px;
  transition: background-color 0.15s ease;
  text-decoration: none;
}
.day-event-card:hover { background: var(--input-bg); }
.task-calendar-card { border-width: 1px; border-style: solid; background: #fff; }

/* ---------------- Responsive ---------------- */
@media (max-width: 1279px) {
  .events-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 1024px) {
  .cal-week-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}

@media (max-width: 767px) {
  .events-grid { grid-template-columns: minmax(0, 1fr); gap: 14px; }
}

@media (max-width: 640px) {
  .events-page { padding-bottom: 88px; }
  .events-head { margin-bottom: 12px; }
  .head-row { gap: 6px; padding: 16px; }
  .head-title-row { gap: 8px; }
  .view-toggle button { height: 28px; padding: 0 11px; font-size: 12px; }
  .tag-bar { padding: 10px 16px; }
  .filter-row { padding: 10px 16px; }
  .filter-right { width: 100%; }
  .search-box { flex: 1; min-width: 0; }
  .search-input { width: 100%; }
  .seg-btn { padding: 0 10px; }
  .event-card { padding: 14px 14px 12px; }
  .cal-week-grid { grid-template-columns: minmax(0, 1fr); }
  .cal-day-cell { min-height: 64px; padding: 3px; }
  .cal-toolbar-right { margin-left: 0; width: 100%; }
}
</style>
