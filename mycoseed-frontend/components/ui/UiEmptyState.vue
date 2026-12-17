<template>
  <div class="flex flex-col items-center justify-center text-center py-12 px-4">
    <div v-if="icon" class="w-10 h-10 rounded-xl bg-muted flex items-center justify-center mb-3 text-text-placeholder">
      <Icon :name="icon" class="w-5 h-5" />
    </div>
    <p class="text-base font-semibold text-text-title">{{ title }}</p>
    <p v-if="description" class="text-xs text-text-placeholder mt-1 max-w-sm">{{ description }}</p>
    <div v-if="$slots.action" class="mt-4">
      <slot name="action" />
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  title: string
  description?: string
  icon?: string
}>(), {
  description: '',
  icon: ''
})
</script>
