<template>
  <div class="min-h-screen bg-background flex items-center justify-center">
    <p class="text-sm text-text-placeholder">正在跳转...</p>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'default', middleware: 'auth' })

const route = useRoute()
const id = route.params.id as string

onMounted(() => {
  navigateTo({ path: `/community/${id}/manage`, query: { tab: 'permissions' } }, { replace: true })
})
</script>
