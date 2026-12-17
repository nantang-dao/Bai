<template>
  <div
    class="bg-card rounded-xl border border-border shadow-soft relative"
    :class="[
      paddingClass,
      hover ? 'hover:border-border-strong transition-colors duration-150 cursor-pointer' : ''
    ]"
  >
    <div class="relative">
      <div v-if="$slots.header" class="mb-3 border-b border-border pb-3 text-sm font-semibold text-text-title flex items-center flex-wrap gap-2">
        <slot name="header" />
      </div>

      <div class="text-text-body text-sm">
        <slot />
      </div>

      <div v-if="$slots.footer" class="mt-3 pt-3 border-t border-border flex items-center justify-between">
        <slot name="footer" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps({
  noPadding: {
    type: Boolean,
    default: false
  },
  hover: {
    type: Boolean,
    default: false
  }
})

const paddingClass = computed(() => props.noPadding ? 'p-0' : 'p-4')
</script>
