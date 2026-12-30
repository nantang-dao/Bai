<template>
  <div class="min-h-screen bg-background">
    <!-- 左侧栏 -->
    <LayoutSidebar />

    <div class="lg:pl-60 min-h-screen flex flex-col">
      <!-- 顶栏 -->
      <LayoutHeader />

      <!-- 主内容区域 -->
      <main class="relative flex-grow w-full px-4 py-4 lg:px-6 lg:py-6 pb-[calc(56px+env(safe-area-inset-bottom)+16px)] lg:pb-6">
        <NuxtPage />
      </main>
    </div>

    <!-- 手机端底部导航 -->
    <LayoutBottomNav />

    <UNotifications />
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import LayoutSidebar from '~/components/layout/Sidebar.vue'
import LayoutHeader from '~/components/layout/Header.vue'
import LayoutBottomNav from '~/components/layout/BottomNav.vue'
import { useCommunityStore } from '~/stores/community'

const communityStore = useCommunityStore()

onMounted(async () => {
  await communityStore.initialize()
})
</script>
