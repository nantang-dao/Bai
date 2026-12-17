<template>
  <div class="space-y-3" aria-busy="true" aria-label="加载中">
    <div
      v-for="n in count"
      :key="n"
      class="bg-card rounded-xl border border-border shadow-soft p-4 animate-pulse"
    >
      <div class="flex items-center gap-3">
        <div class="w-8 h-8 rounded-full bg-muted" />
        <div class="space-y-1.5 flex-1">
          <div class="h-3 w-2/5 rounded-md bg-muted" />
          <div class="h-2.5 w-1/4 rounded-md bg-muted" />
        </div>
      </div>
      <div class="mt-4 space-y-2">
        <div class="h-3 w-3/4 rounded-md bg-muted" />
        <div class="h-3 w-1/2 rounded-md bg-muted" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  count?: number
}>(), {
  count: 3
})
</script>
