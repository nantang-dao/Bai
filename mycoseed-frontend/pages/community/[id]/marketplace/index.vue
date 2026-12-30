<template>
  <div class="w-full max-w-[1120px] mx-auto pb-24" data-testid="mall-page">
    <!-- Page header -->
    <div class="flex flex-col gap-4 md:flex-row md:items-start md:justify-between mb-4">
      <div class="min-w-0">
        <h1 class="text-2xl leading-8 font-semibold text-text-title">商城</h1>
        <p class="mt-1 text-[13px] leading-5 text-text-body">
          <template v-if="billingDisabled">浏览{{ communityName }}社区的在售好物与服务</template>
          <template v-else>浏览{{ communityName }}社区的在售好物与服务，立即购买，通过账单中心统一结算</template>
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2 md:shrink-0 md:pt-0.5">
        <span
          class="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-full bg-card border border-border text-xs font-medium text-text-body whitespace-nowrap"
          data-testid="mall-community-chip"
        >
          <span class="w-[7px] h-[7px] rounded-full bg-success shrink-0" />
          当前社区 <b class="text-text-title font-semibold">{{ communityName }}</b>
        </span>
        <NuxtLink
          to="/bills"
          class="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-lg border border-border bg-card text-text-title text-[13px] font-medium hover:bg-muted hover:border-border-strong transition-colors whitespace-nowrap"
          data-testid="mall-link-bills"
        >
          <svg class="w-[15px] h-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Z" />
          </svg>
          账单中心
        </NuxtLink>
        <span
          v-if="billingDisabled"
          class="inline-flex items-center gap-1.5 text-xs text-text-placeholder whitespace-nowrap"
          data-testid="mall-billing-disabled-notice"
        >
          <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="8.25" />
            <path d="M11.25 11.25h.75v5.25h.75M9.75 16.5h4.5M12 7.5h.008v.008H12V7.5Z" />
          </svg>
          该社区暂未开启账单结算
        </span>
        <NuxtLink
          :to="`/community/${communityId}/marketplace/create`"
          class="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-lg bg-primary text-white text-[13px] font-semibold hover:bg-primary-hover transition-colors whitespace-nowrap"
          data-testid="mall-link-create"
        >
          <svg class="w-[15px] h-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          发布商品
        </NuxtLink>
      </div>
    </div>

    <!-- Assets summary (real data only) -->
    <section
      class="rounded-xl bg-card border border-border shadow-soft p-4 md:px-[18px] md:py-4 mb-4 flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-[18px]"
      aria-label="我的资产"
      data-testid="mall-assets"
    >
      <div class="flex items-center gap-2.5 shrink-0">
        <span class="w-[34px] h-[34px] rounded-[9px] bg-primary-soft text-primary flex items-center justify-center shrink-0">
          <svg class="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 12a2.25 2.25 0 0 0-2.25-2.25H15a3 3 0 1 1-6 0H5.25A2.25 2.25 0 0 0 3 12m18 0v6a2.25 2.25 0 0 1-2.25 2.25H5.25A2.25 2.25 0 0 1 3 18v-6m18 0V9M3 12V9m18 0a2.25 2.25 0 0 0-2.25-2.25H5.25A2.25 2.25 0 0 0 3 9m18 0V6a2.25 2.25 0 0 0-2.25-2.25H5.25A2.25 2.25 0 0 0 3 6v3" />
          </svg>
        </span>
        <div>
          <div class="text-sm font-semibold text-text-title leading-[19px]">我的资产</div>
          <div class="text-[11.5px] text-text-placeholder leading-4 mt-0.5">{{ billingDisabled ? '账户概况，仅自己可见' : '账户与订单概况，仅自己可见' }}</div>
        </div>
      </div>
      <span class="hidden lg:block w-px self-stretch bg-[#EEF1F6] shrink-0" />
      <div class="flex-1 min-w-0 grid grid-cols-2 gap-y-4" :class="billingAvailable === true ? 'lg:grid-cols-3' : 'lg:grid-cols-2'">
        <div class="px-0 lg:px-3.5 min-w-0 relative">
          <span class="flex items-center gap-1.5 text-[11.5px] text-text-placeholder leading-4 whitespace-nowrap">
            <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 6v12m3-8.25c0-1.24-1.34-2.25-3-2.25s-3 1.01-3 2.25 1.34 2.25 3 2.25 3 1.01 3 2.25-1.34 2.25-3 2.25-3-1.01-3-2.25" />
            </svg>
            NT 可用余额
          </span>
          <span class="inline-flex items-baseline gap-1 mt-0.5 text-xl leading-[26px] font-bold text-primary tracking-tight tabular-nums" data-testid="mall-asset-nt">
            {{ ntBalance ?? '—' }}
          </span>
          <div class="text-[11.5px] text-text-placeholder leading-4 mt-0.5 truncate">Semi 钱包余额</div>
        </div>
        <div class="px-0 lg:px-3.5 min-w-0 relative lg:before:content-[''] lg:before:absolute lg:before:left-0 lg:before:top-1 lg:before:bottom-1 lg:before:w-px lg:before:bg-[#EEF1F6]">
          <span class="flex items-center gap-1.5 text-[11.5px] text-text-placeholder leading-4 whitespace-nowrap">
            <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="8.25" />
              <path d="M12 7.5v9M14.6 9.6c-.5-.55-1.4-.9-2.6-.9-1.35 0-2.4.6-2.4 1.65 0 1 .8 1.45 2.4 1.8 1.6.35 2.4.85 2.4 1.85 0 1.05-1.05 1.65-2.4 1.65-1.2 0-2.1-.35-2.6-.9" />
            </svg>
            {{ pointName }}
          </span>
          <span class="inline-flex items-baseline gap-1 mt-0.5 text-xl leading-[26px] font-bold text-text-title tracking-tight tabular-nums" data-testid="mall-asset-points">
            {{ formatCount(pointsBalance) }}
          </span>
          <div class="text-[11.5px] text-text-placeholder leading-4 mt-0.5 truncate">{{ communityName }} · 社区积分</div>
        </div>
        <div
          v-if="billingAvailable === true"
          class="px-0 lg:px-3.5 min-w-0 relative lg:before:content-[''] lg:before:absolute lg:before:left-0 lg:before:top-1 lg:before:bottom-1 lg:before:w-px lg:before:bg-[#EEF1F6]"
        >
          <span class="flex items-center gap-1.5 text-[11.5px] text-text-placeholder leading-4 whitespace-nowrap">
            <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
            </svg>
            待付款账单
          </span>
          <span class="inline-flex items-baseline gap-1 mt-0.5 text-xl leading-[26px] font-bold text-warning tracking-tight tabular-nums" data-testid="mall-asset-pending">
            {{ pendingBillsCount ?? '—' }}<span class="text-xs font-medium text-text-placeholder tracking-normal">笔</span>
          </span>
          <div class="text-[11.5px] leading-4 mt-0.5 truncate">
            <NuxtLink to="/bills" class="inline-flex items-center gap-0.5 text-primary font-medium">
              查看账单
              <svg class="w-[11px] h-[11px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
            </NuxtLink>
          </div>
        </div>
      </div>
      <NuxtLink
        v-if="userStore.user?.id"
        :to="`/member/${userStore.user.id}`"
        class="inline-flex items-center gap-1 text-[12.5px] font-medium text-primary hover:text-primary-hover whitespace-nowrap shrink-0"
      >
        个人主页
        <svg class="w-[13px] h-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
      </NuxtLink>
    </section>

    <!-- Toolbar -->
    <section class="rounded-xl bg-card border border-border shadow-soft px-4 md:px-[18px] py-3.5 mb-4" aria-label="商品搜索与筛选">
      <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <form class="flex items-center gap-2 flex-1 min-w-0 md:max-w-[560px]" @submit.prevent="applySearch">
          <div class="relative flex-1 min-w-0">
            <svg class="absolute left-[11px] top-1/2 -translate-y-1/2 w-[15px] h-[15px] text-text-placeholder pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
            </svg>
            <input
              v-model="searchQ"
              type="search"
              placeholder="搜索标题、描述、卖家、标签…"
              aria-label="搜索商品"
              class="w-full h-9 pl-[34px] pr-3 rounded-lg border border-border bg-input-bg text-[13px] text-text-title placeholder:text-text-placeholder outline-none focus:border-primary focus:bg-card focus:ring-[3px] focus:ring-primary/10"
              data-testid="mall-search-input"
            />
          </div>
          <button
            type="submit"
            class="inline-flex items-center justify-center h-9 px-3.5 rounded-lg bg-primary text-white text-[13px] font-semibold hover:bg-primary-hover transition-colors shrink-0"
            data-testid="mall-search-btn"
          >
            搜索
          </button>
        </form>
        <div class="relative shrink-0 self-start md:self-auto">
          <select
            v-model="sortMode"
            aria-label="排序方式"
            class="appearance-none h-9 pl-3 pr-8 rounded-lg border border-border bg-card text-text-body text-[12.5px] font-medium outline-none hover:bg-muted hover:border-border-strong focus:border-primary cursor-pointer"
            data-testid="mall-sort"
          >
            <option value="latest">最新发布</option>
            <option value="priceAsc">价格从低到高</option>
            <option value="priceDesc">价格从高到低</option>
          </select>
          <svg class="absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-text-placeholder pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 7.5h18M6 12h12M10.5 16.5h3" />
          </svg>
        </div>
      </div>
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-3 pt-3 border-t border-[#EEF1F6]">
        <div class="flex items-center flex-wrap gap-1.5" role="group" aria-label="商品标签筛选" data-testid="mall-tag-pills">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 h-[30px] px-3 rounded-lg border text-[12.5px] font-medium whitespace-nowrap transition-colors"
            :class="filterTagId === '' ? 'bg-primary border-primary text-white font-semibold' : 'bg-card border-border text-text-body hover:bg-muted hover:border-border-strong hover:text-text-title'"
            data-testid="mall-tag-pill"
            :data-tag-id="''"
            :aria-pressed="filterTagId === ''"
            @click="selectTag('')"
          >
            全部
          </button>
          <button
            v-for="t in visibleTags"
            :key="t.id"
            type="button"
            class="inline-flex items-center gap-1.5 h-[30px] px-3 rounded-lg border text-[12.5px] font-medium whitespace-nowrap transition-colors"
            :class="filterTagId === t.id ? 'bg-primary border-primary text-white font-semibold' : 'bg-card border-border text-text-body hover:bg-muted hover:border-border-strong hover:text-text-title'"
            data-testid="mall-tag-pill"
            :data-tag-id="t.id"
            :aria-pressed="filterTagId === t.id"
            @click="selectTag(t.id)"
          >
            <span class="w-1.5 h-1.5 rounded-full shrink-0" :style="{ backgroundColor: t.colorHex || '#64748b' }" />
            {{ t.name }}
          </button>
          <NuxtLink
            v-if="isSuperAdmin"
            :to="`/community/${communityId}/marketplace/settings`"
            class="inline-flex items-center gap-1 h-[30px] px-2.5 rounded-lg text-[12.5px] font-medium text-primary hover:bg-primary-soft whitespace-nowrap"
            data-testid="mall-link-tag-settings"
          >
            标签管理
          </NuxtLink>
        </div>
        <span class="text-xs text-text-placeholder whitespace-nowrap tabular-nums" data-testid="mall-result-count">
          共 {{ total }} 件商品
        </span>
      </div>
    </section>

    <!-- Product grid -->
    <section aria-label="在售商品">
      <div v-if="loading && !listings.length" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" data-testid="mall-loading">
        <div v-for="n in 4" :key="n" class="rounded-xl bg-card border border-border shadow-soft overflow-hidden animate-pulse">
          <div class="h-[148px] bg-input-bg" />
          <div class="p-3.5 space-y-2">
            <div class="h-4 w-16 rounded bg-input-bg" />
            <div class="h-4 w-4/5 rounded bg-input-bg" />
            <div class="h-3 w-full rounded bg-input-bg" />
            <div class="h-8 w-full rounded bg-input-bg" />
          </div>
        </div>
      </div>

      <div
        v-else-if="!sortedListings.length"
        class="rounded-xl bg-card border border-[#EEF1F6] shadow-soft px-5 py-8 text-center flex flex-col items-center"
        data-testid="mall-empty-state"
      >
        <div class="w-[52px] h-[52px] rounded-full bg-primary-soft text-primary flex items-center justify-center mb-3 ring-1 ring-inset ring-primary/10">
          <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007ZM8.625 10.5a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm7.5 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
          </svg>
        </div>
        <h3 class="text-[15px] font-semibold text-text-title">暂无商品</h3>
        <p class="mt-1.5 text-[12.5px] text-text-placeholder max-w-[320px]">
          当前筛选或搜索条件下还没有商品，可以切换标签查看，或发布一件自己的好物。
        </p>
        <div class="flex items-center gap-2 mt-3.5">
          <button
            v-if="searchInput || filterTagId"
            type="button"
            class="inline-flex items-center justify-center h-[34px] px-3 rounded-lg border border-border bg-card text-text-title text-[13px] font-medium hover:bg-muted hover:border-border-strong transition-colors"
            data-testid="mall-clear-filters"
            @click="clearFilters"
          >
            清除筛选
          </button>
          <NuxtLink
            :to="`/community/${communityId}/marketplace/create`"
            class="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-lg bg-primary text-white text-[13px] font-semibold hover:bg-primary-hover transition-colors"
          >
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4.5v15m7.5-7.5h-15" /></svg>
            发布商品
          </NuxtLink>
        </div>
      </div>

      <template v-else>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" data-testid="mall-grid">
          <article
            v-for="(item, idx) in sortedListings"
            :key="item.id"
            class="product-card group rounded-xl bg-card border border-border shadow-soft overflow-hidden flex flex-col min-w-0 cursor-pointer"
            :class="{ 'sold': item.status === 'sold', 'locked': item.status === 'locked' }"
            :data-testid="'mall-card-' + item.id"
            :data-status="item.status"
            @click="goDetail(item)"
          >
            <!-- Thumb -->
            <div class="relative h-[148px] flex items-center justify-center border-b border-[#EEF1F6] overflow-hidden" :style="thumbStyle(item, idx)">
              <div class="absolute w-[150px] h-[150px] rounded-full bg-white/45 -right-[46px] -top-[58px] pointer-events-none" />
              <img
                v-if="item.imageUrls && item.imageUrls[0]"
                :src="item.imageUrls[0]"
                :alt="item.title"
                class="relative z-[1] w-full h-full object-cover"
                loading="lazy"
              />
              <svg v-else class="relative z-[1] w-[112px] h-[90px]" viewBox="0 0 120 96" aria-hidden="true">
                <ellipse cx="60" cy="80" rx="34" ry="6" fill="#E7D6C3" />
                <rect x="34" y="38" width="52" height="36" rx="8" fill="#B9855C" />
                <path d="M34 46h52v7H34z" fill="#A06F49" />
                <path d="M48 38c0-9 5-14 12-14s12 5 12 14" fill="none" stroke="#A06F49" stroke-width="4" stroke-linecap="round" />
                <path d="M48 56h24" stroke="#EBD9C4" stroke-width="3" stroke-linecap="round" />
              </svg>
              <span
                v-if="item.status === 'locked'"
                class="absolute top-2.5 right-2.5 z-[2] inline-flex items-center h-[22px] px-2 rounded-md bg-warning-soft text-warning border border-[#FDE3BE] text-[11.5px] font-semibold leading-none whitespace-nowrap"
                data-testid="mall-card-status"
              >已预订</span>
              <span
                v-else-if="item.status === 'sold'"
                class="absolute top-2.5 right-2.5 z-[2] inline-flex items-center h-[22px] px-2 rounded-md bg-[#EEF1F6] text-text-body border border-border text-[11.5px] font-semibold leading-none whitespace-nowrap"
                data-testid="mall-card-status"
              >已售</span>
            </div>

            <!-- Body -->
            <div class="px-3.5 pt-3 flex flex-col flex-1 min-w-0">
              <div class="flex flex-wrap items-center gap-1.5 min-h-[20px]">
                <span
                  v-for="tg in item.tags.slice(0, 3)"
                  :key="tg.id"
                  class="inline-flex items-center gap-1 h-5 px-1.5 rounded-md text-[11px] font-semibold leading-none whitespace-nowrap"
                  :style="tagChipStyle(tg)"
                  data-testid="mall-card-tag"
                >
                  <span class="w-1.5 h-1.5 rounded-full shrink-0" :style="{ backgroundColor: tg.colorHex || '#64748b' }" />
                  {{ tg.name }}
                </span>
              </div>
              <h3 class="p-title mt-1.5 text-sm leading-5 font-semibold text-text-title line-clamp-2 min-h-[40px]">{{ item.title }}</h3>
              <p class="p-desc mt-1 text-[12.5px] leading-[19px] text-text-body line-clamp-2 min-h-[38px]">{{ item.description || '卖家暂未填写描述' }}</p>
              <div class="p-seller flex items-center gap-1.5 mt-2.5 min-w-0 text-xs text-text-placeholder">
                <span
                  class="w-[22px] h-[22px] rounded-full inline-flex items-center justify-center text-[10.5px] font-semibold shrink-0 overflow-hidden ring-1 ring-inset ring-black/5"
                  :class="avatarClass(item.sellerId)"
                >
                  <img v-if="item.seller?.avatar" :src="item.seller.avatar" :alt="item.seller?.name || '卖家'" class="w-full h-full object-cover" />
                  <template v-else>{{ avatarInitial(item.seller?.name) }}</template>
                </span>
                <span class="font-medium text-text-body truncate" data-testid="mall-card-seller">{{ item.seller?.name || '卖家' }}</span>
                <span class="ml-auto whitespace-nowrap shrink-0 text-[11.5px] text-text-placeholder">{{ formatRelativeTime(item.createdAt) }}</span>
              </div>
            </div>

            <!-- Foot -->
            <div class="p-foot flex items-center justify-between gap-2 mx-3.5 mt-3 mb-3 pt-3 border-t border-[#EEF1F6]">
              <span
                class="inline-flex items-baseline gap-0.5 text-[17px] leading-[22px] font-bold text-primary tracking-tight tabular-nums whitespace-nowrap"
                data-testid="mall-card-price"
              >
                {{ formatPrice(item.price) }} <span class="text-xs font-semibold">{{ pointName }}</span>
              </span>
              <div class="flex items-center gap-1.5">
                <NuxtLink
                  :to="`/community/${communityId}/marketplace/${item.id}`"
                  class="w-[30px] h-[30px] rounded-[7px] border border-border bg-card text-text-body inline-flex items-center justify-center shrink-0 hover:bg-muted hover:border-border-strong hover:text-text-title transition-colors"
                  title="查看详情"
                  aria-label="查看详情"
                  data-testid="mall-card-detail"
                  @click.stop
                >
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                  </svg>
                </NuxtLink>

                <button
                  v-if="item.status === 'sold'"
                  type="button"
                  class="inline-flex items-center justify-center h-[30px] min-w-[84px] px-2.5 rounded-[7px] bg-muted border border-border text-text-placeholder text-[12.5px] font-medium cursor-default"
                  disabled
                >已售出</button>
                <button
                  v-else-if="item.status === 'locked'"
                  type="button"
                  class="inline-flex items-center justify-center h-[30px] min-w-[84px] px-2.5 rounded-[7px] bg-muted border border-border text-text-placeholder text-[12.5px] font-medium cursor-default"
                  disabled
                >已预订</button>
                <button
                  v-else-if="canBuy(item)"
                  type="button"
                  class="inline-flex items-center justify-center h-[30px] min-w-[84px] px-2.5 rounded-[7px] bg-primary text-white text-[12.5px] font-semibold hover:bg-primary-hover transition-colors disabled:opacity-60"
                  :disabled="buyingId === item.id"
                  data-testid="mall-card-buy-now"
                  @click.stop="buyNow(item)"
                >
                  {{ buyingId === item.id ? '处理中…' : '立即购买' }}
                </button>
                <NuxtLink
                  v-else
                  :to="`/community/${communityId}/marketplace/${item.id}`"
                  class="inline-flex items-center justify-center h-[30px] min-w-[84px] px-2.5 rounded-[7px] bg-primary text-white text-[12.5px] font-semibold hover:bg-primary-hover transition-colors"
                  data-testid="mall-card-view"
                  @click.stop
                >查看详情</NuxtLink>
              </div>
            </div>
          </article>
        </div>
        <div v-if="loadingMore" class="text-center py-4 text-sm text-text-placeholder">加载更多…</div>
      </template>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getMyPointsSummary, type MarketplaceListing, type MarketplaceTag } from '~/utils/api'
import { getPointLabel } from '~/utils/display'
import { useCommunityStore } from '~/stores/community'

definePageMeta({ layout: 'default', middleware: 'auth' })

const route = useRoute()
const router = useRouter()
const api = useApi()
const toast = useToast()
const userStore = useUserStore()
const communityStore = useCommunityStore()

const communityId = computed(() => route.params.id as string)
const communityName = computed(() => communityStore.currentCommunity?.name || '社区')
const pointName = computed(() => getPointLabel(communityStore.currentCommunity?.pointName))
const isSuperAdmin = computed(() => communityStore.currentCommunity?.myRole === 'super_admin')

const tags = ref<MarketplaceTag[]>([])
const listings = ref<MarketplaceListing[]>([])
const total = ref(0)
const loading = ref(true)
const loadingMore = ref(false)
const searchInput = ref('')
const searchQ = ref('')
const filterTagId = ref('')
const sortMode = ref<'latest' | 'priceAsc' | 'priceDesc'>('latest')
const offset = ref(0)
const pageSize = 24
const buyingId = ref('')

// Real asset/order data
const ntBalance = ref<string | null>(null)
const pointsBalance = ref<number | null>(null)
const pendingBillsCount = ref<number | null>(null)
const billingAvailable = ref<boolean | null>(null)
const billingDisabled = computed(() => billingAvailable.value === false)

const visibleTags = computed(() => tags.value.filter((t) => !t.archived))

const sortedListings = computed(() => {
  const rows = [...listings.value]
  if (sortMode.value === 'priceAsc') rows.sort((a, b) => Number(a.price) - Number(b.price))
  else if (sortMode.value === 'priceDesc') rows.sort((a, b) => Number(b.price) - Number(a.price))
  return rows
})

function formatPrice(p: number) {
  return Number(p).toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
}

function formatCount(n: number | null) {
  if (n == null) return '—'
  return Number(n).toLocaleString('zh-CN')
}

function formatRelativeTime(iso: string | null | undefined) {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return ''
  const diff = Math.max(0, Date.now() - t)
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚'
  if (min < 60) return `${min} 分钟前`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr} 小时前`
  const day = Math.floor(hr / 24)
  if (day === 1) return '昨天'
  if (day < 30) return `${day} 天前`
  const d = new Date(t)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function normalizeHex(hex: string | undefined | null) {
  return hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#64748b'
}
function mixHex(hex: string, target: [number, number, number], ratio: number) {
  const h = normalizeHex(hex)
  const r = parseInt(h.slice(1, 3), 16)
  const g = parseInt(h.slice(3, 5), 16)
  const b = parseInt(h.slice(5, 7), 16)
  const m = (c: number, t: number) => Math.round(c + (t - c) * ratio)
  return `rgb(${m(r, target[0])}, ${m(g, target[1])}, ${m(b, target[2])})`
}
function tagChipStyle(tag: MarketplaceTag) {
  const h = normalizeHex(tag.colorHex)
  return { backgroundColor: `${h}1F`, color: mixHex(h, [26, 29, 46], 0.35) }
}

const fallbackThumbBgs = [
  'linear-gradient(145deg,#F5EEE4 0%,#FBF8F3 100%)',
  'linear-gradient(145deg,#FFF5DF 0%,#FFFCF5 100%)',
  'linear-gradient(145deg,#F2F6EC 0%,#FBFDF8 100%)',
  'linear-gradient(145deg,#EEF5EF 0%,#F9FCF9 100%)'
]
function thumbStyle(item: MarketplaceListing, idx: number) {
  const c = item.tags?.[0]?.colorHex
  const bg = c ? `linear-gradient(145deg, ${normalizeHex(c)}1A 0%, #FFFFFF 100%)` : fallbackThumbBgs[idx % fallbackThumbBgs.length]
  return { background: bg }
}

const avatarPalettes = [
  'bg-primary-soft text-primary',
  'bg-warning-soft text-warning',
  'bg-[#F1EEFF] text-[#5B3FC4]',
  'bg-success-soft text-success'
]
function avatarClass(seed: string) {
  let h = 0
  for (let i = 0; i < (seed || '').length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return avatarPalettes[h % avatarPalettes.length]
}
function avatarInitial(name: string | null | undefined) {
  return (name || '卖').trim().slice(0, 1) || '卖'
}

function canBuy(item: MarketplaceListing) {
  if (billingAvailable.value !== true) return false
  if (item.status !== 'active') return false
  return item.sellerId !== userStore.user?.id
}

function goDetail(item: MarketplaceListing) {
  router.push(`/community/${communityId.value}/marketplace/${item.id}`)
}

let reqSeq = 0

async function load(reset: boolean) {
  if (reset) {
    offset.value = 0
  }
  const seq = reset ? ++reqSeq : reqSeq
  if (reset) loading.value = true
  try {
    const { listings: rows, total: t } = await api.listMarketplaceListings(communityId.value, {
      q: searchInput.value || undefined,
      tagId: filterTagId.value || undefined,
      limit: pageSize,
      offset: offset.value
    })
    if (seq !== reqSeq) return
    if (reset) listings.value = rows
    else listings.value = [...listings.value, ...rows]
    total.value = t
  } catch (e) {
    if (seq !== reqSeq) return
    if (reset) {
      listings.value = []
      total.value = 0
    }
    console.error(e)
  } finally {
    if (seq === reqSeq) loading.value = false
  }
}

async function loadMore() {
  if (loading.value || loadingMore.value || listings.value.length >= total.value) return
  loadingMore.value = true
  offset.value = listings.value.length
  const seq = reqSeq
  try {
    const { listings: rows, total: t } = await api.listMarketplaceListings(communityId.value, {
      q: searchInput.value || undefined,
      tagId: filterTagId.value || undefined,
      limit: pageSize,
      offset: offset.value
    })
    if (seq !== reqSeq) return
    listings.value = [...listings.value, ...rows]
    total.value = t
  } catch (_) {
    /* ignore */
  } finally {
    loadingMore.value = false
  }
}

function onWindowScroll() {
  const nearBottom = document.documentElement.scrollHeight - window.scrollY - window.innerHeight < 400
  if (nearBottom && !loadingMore.value && !loading.value && listings.value.length < total.value) {
    loadMore()
  }
}

function applySearch() {
  searchInput.value = searchQ.value.trim()
  load(true)
}

function selectTag(id: string) {
  if (filterTagId.value === id) return
  filterTagId.value = id
  load(true)
}

function clearFilters() {
  searchQ.value = ''
  searchInput.value = ''
  filterTagId.value = ''
  load(true)
}

function applyQueryParams() {
  const q = typeof route.query.q === 'string' ? route.query.q : ''
  const tagId = typeof route.query.tagId === 'string' ? route.query.tagId : ''
  if (q) {
    searchQ.value = q
    searchInput.value = q
  }
  if (tagId) filterTagId.value = tagId
}

async function loadAssets() {
  billingAvailable.value = null
  pendingBillsCount.value = null
  await communityStore.setCurrentCommunity(communityId.value)
  const enabled = communityStore.currentCommunity?.billingEnabled === true
  billingAvailable.value = enabled
  await Promise.all([
    getMyPointsSummary(api.apiBaseUrl || undefined)
      .then((res) => {
        ntBalance.value = res.nt
        const off = res.offchain.find((o) => o.communityId === communityId.value)
        if (off) pointsBalance.value = off.balance
        else pointsBalance.value = Number(communityStore.currentCommunity?.myPoints ?? 0) || 0
      })
      .catch(() => {
        pointsBalance.value = Number(communityStore.currentCommunity?.myPoints ?? 0) || 0
      }),
    enabled
      ? api
          .listMyBills({ communityId: communityId.value, limit: 50 })
          .then((res) => {
            pendingBillsCount.value = res.bills.filter((b) => b.status === 'checkout').length
          })
          .catch(() => {
            pendingBillsCount.value = null
          })
      : Promise.resolve()
  ])
}

/** 直接购买：写入当前账单并直跳结算页自动发起付款 */
async function buyNow(item: MarketplaceListing) {
  if (buyingId.value) return
  buyingId.value = item.id
  try {
    const bill = await api.getCurrentBill(communityId.value)
    await api.addBillItem(bill.bill.id, {
      itemType: 'marketplace_listing',
      refId: item.id
    })
    router.push(`/community/${communityId.value}/checkout?direct=true`)
  } catch (e) {
    toast.add({
      title: '立即购买失败',
      description: (e as Error).message || '请稍后重试',
      color: 'red'
    })
  } finally {
    buyingId.value = ''
  }
}

onMounted(async () => {
  window.addEventListener('scroll', onWindowScroll, { passive: true })
  applyQueryParams()
  if (!userStore.user) {
    try {
      await userStore.getUser()
    } catch (_) {
      /* ignore */
    }
  }
  try {
    tags.value = await api.getMarketplaceTags(communityId.value)
  } catch (_) {
    tags.value = []
  }
  await Promise.all([loadAssets(), load(true)])
})

onUnmounted(() => {
  window.removeEventListener('scroll', onWindowScroll)
})

watch(communityId, async () => {
  searchQ.value = ''
  searchInput.value = ''
  filterTagId.value = ''
  applyQueryParams()
  try {
    tags.value = await api.getMarketplaceTags(communityId.value)
  } catch (_) {
    tags.value = []
  }
  await Promise.all([loadAssets(), load(true)])
})

</script>

<style scoped>
.product-card {
  transition: box-shadow 0.15s ease, border-color 0.15s ease;
}
.product-card:hover {
  box-shadow: 0 2px 4px rgba(16, 24, 40, 0.05), 0 10px 28px rgba(16, 24, 40, 0.07);
  border-color: #D5DAE8;
}
.product-card.sold .thumb img,
.product-card.sold > div:first-child {
  filter: grayscale(0.85);
  opacity: 0.68;
}
.product-card.sold .p-title {
  color: #8B93A7;
  text-decoration: line-through;
  text-decoration-color: #C5CBDA;
}
.product-card.sold .p-desc {
  color: #8B93A7;
}
.product-card.sold .p-seller {
  opacity: 0.75;
}
.product-card.sold [data-testid='mall-card-price'] {
  color: #8B93A7;
  text-decoration: line-through;
  text-decoration-color: #C5CBDA;
}
.product-card.locked .p-title {
  color: #5C6478;
}
</style>
