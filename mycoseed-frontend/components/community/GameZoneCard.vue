<template>
  <PixelCard no-padding class="overflow-hidden" data-testid="community-game-zone">
    <div class="p-4">
      <div class="flex items-center justify-between gap-2 mb-3">
        <div class="flex items-center gap-1.5 min-w-0">
          <Icon name="heroicons:puzzle-piece" class="w-4 h-4 text-primary shrink-0" />
          <span class="text-sm font-semibold text-text-title truncate">社区游戏区</span>
        </div>
        <UiBadge tone="primary">即将上线</UiBadge>
      </div>

      <div class="relative h-32 rounded-lg overflow-hidden bg-muted" data-testid="game-poster">
        <img
          :src="currentPoster.src"
          :alt="currentPoster.title"
          class="w-full h-full object-cover"
        />
        <div class="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
        <div class="absolute left-3 right-3 bottom-2.5 text-white">
          <div class="text-sm font-semibold truncate">{{ currentPoster.title }}</div>
          <div class="text-[11px] text-white/85 truncate">{{ currentPoster.subtitle }}</div>
        </div>
        <div class="absolute top-2 right-2 flex items-center gap-1">
          <button
            v-for="(_, i) in posters"
            :key="i"
            type="button"
            class="w-1.5 h-1.5 rounded-full transition-colors"
            :class="posterIndex === i ? 'bg-white' : 'bg-white/45'"
            :aria-label="`切换到第 ${i + 1} 张游戏海报`"
            @click="posterIndex = i"
          />
        </div>
      </div>

      <div class="mt-3 grid grid-cols-2 gap-2">
        <button
          v-for="game in games"
          :key="game.name"
          type="button"
          class="flex items-center gap-2 p-2 rounded-lg border border-border bg-muted/60 hover:border-primary/50 hover:bg-primary-soft/40 transition-colors text-left min-w-0"
          :data-testid="`game-entry-${game.name}`"
          @click="selectGame(game)"
        >
          <span class="w-7 h-7 rounded-md bg-primary-soft text-primary flex items-center justify-center shrink-0">
            <Icon :name="game.icon" class="w-4 h-4" />
          </span>
          <span class="min-w-0">
            <span class="block text-xs font-medium text-text-title truncate">{{ game.name }}</span>
            <span class="block text-[11px] text-text-placeholder truncate">{{ game.desc }}</span>
          </span>
        </button>
      </div>

      <p class="mt-2.5 text-[11px] text-text-placeholder truncate" data-testid="game-notice">
        {{ notice }}
      </p>
    </div>
  </PixelCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import PixelCard from '~/components/pixel/PixelCard.vue'
import UiBadge from '~/components/ui/UiBadge.vue'

interface GamePoster {
  src: string
  title: string
  subtitle: string
}

interface GameEntry {
  name: string
  desc: string
  icon: string
}

const posters: GamePoster[] = [
  { src: '/images/game/poster-1.jpg', title: '蘑菇农场', subtitle: '种植、照料，收获你的菌丝森林' },
  { src: '/images/game/poster-2.jpg', title: '黄昏市集', subtitle: '在村口交换种子与故事' },
  { src: '/images/game/poster-3.jpg', title: '孢子远征', subtitle: '和邻居组队探索未知林地' },
]

const games: GameEntry[] = [
  { name: '每日签到', desc: '连续签到领积分', icon: 'heroicons:fire' },
  { name: '蘑菇消除', desc: '轻松三消小游戏', icon: 'heroicons:puzzle-piece' },
  { name: '幸运抽奖', desc: '好运转盘等你来', icon: 'heroicons:gift' },
  { name: '社区答题', desc: '答题赢取徽章', icon: 'heroicons:academic-cap' },
]

const posterIndex = ref(0)
const notice = ref('更多小游戏正在筹备中')

const currentPoster = computed(() => posters[posterIndex.value] || posters[0])

function selectGame(game: GameEntry) {
  notice.value = `「${game.name}」即将上线，敬请期待`
}
</script>
