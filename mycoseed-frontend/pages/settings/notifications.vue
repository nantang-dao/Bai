<template>
  <div class="mx-auto w-full max-w-[1120px]" data-testid="settings-notifications-redirect" />
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'default',
  middleware: [
    'auth',
    () => navigateTo('/messages?settings=1', { replace: true }),
  ],
})
</script>
