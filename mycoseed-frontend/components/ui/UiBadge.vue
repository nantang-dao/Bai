<template>
  <span
    class="inline-flex items-center h-[22px] px-2 rounded-full text-xs font-medium whitespace-nowrap"
    :class="toneClass"
  >
    <slot />
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  tone?: 'neutral' | 'primary' | 'info' | 'success' | 'warning' | 'danger'
}>(), {
  tone: 'neutral'
})

const toneClass = computed(() => {
  const tones: Record<string, string> = {
    neutral: 'bg-muted text-text-body',
    primary: 'bg-primary-soft text-primary',
    info: 'bg-info-soft text-info',
    success: 'bg-success-soft text-success',
    warning: 'bg-warning-soft text-warning',
    danger: 'bg-destructive-soft text-destructive'
  }
  return tones[props.tone] || tones.neutral
})
</script>
