<template>
  <header class="flex items-center justify-between gap-4 mb-4 min-h-[40px]">
    <div class="flex items-center gap-3 min-w-0">
      <NuxtLink
        v-if="backTo"
        :to="backTo"
        class="w-8 h-8 flex items-center justify-center rounded-lg text-text-body hover:bg-muted hover:text-text-title transition-colors shrink-0"
        aria-label="返回"
      >
        <Icon name="heroicons:arrow-left" class="w-5 h-5" />
      </NuxtLink>
      <button
        v-else-if="back"
        type="button"
        class="w-8 h-8 flex items-center justify-center rounded-lg text-text-body hover:bg-muted hover:text-text-title transition-colors shrink-0"
        aria-label="返回"
        @click="router.back()"
      >
        <Icon name="heroicons:arrow-left" class="w-5 h-5" />
      </button>
      <div class="min-w-0">
        <h1 class="text-xl font-semibold text-text-title leading-tight truncate">{{ title }}</h1>
        <p v-if="subtitle" class="text-xs text-text-placeholder mt-0.5 truncate">{{ subtitle }}</p>
      </div>
    </div>
    <div v-if="$slots.actions" class="flex items-center gap-2 shrink-0">
      <slot name="actions" />
    </div>
  </header>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  title: string
  subtitle?: string
  back?: boolean
  backTo?: string
}>(), {
  subtitle: '',
  back: false,
  backTo: ''
})

const router = useRouter()
</script>
