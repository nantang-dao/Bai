<template>
  <MessagesInbox :category="selectedCategory" @update:category="onCategoryChange" />
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'default',
  middleware: 'auth'
})

import MessagesInbox from '~/components/messages/Inbox.vue'
import type { NotificationCategory } from '~/utils/api'

type InboxCategory = NotificationCategory | 'all'

const route = useRoute()
const router = useRouter()

const validCategoryParams: NotificationCategory[] = ['community', 'task', 'due']

const selectedCategory = computed<InboxCategory>(() => {
  const raw = String(route.params.category || '')
  return validCategoryParams.includes(raw as NotificationCategory)
    ? (raw as NotificationCategory)
    : 'all'
})

function onCategoryChange(category: InboxCategory) {
  if (category === 'all') {
    router.replace('/messages')
  } else {
    router.replace(`/messages/${category}`)
  }
}

onMounted(() => {
  const raw = String(route.params.category || '')
  if (!validCategoryParams.includes(raw as NotificationCategory)) {
    router.replace('/messages')
  }
})
</script>
