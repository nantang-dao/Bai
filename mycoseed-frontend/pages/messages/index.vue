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

const validCategories: InboxCategory[] = ['all', 'community', 'task', 'due']

const selectedCategory = computed<InboxCategory>(() => {
  const q = String(route.query.category || '')
  return validCategories.includes(q as InboxCategory) ? (q as InboxCategory) : 'all'
})

function onCategoryChange(category: InboxCategory) {
  router.replace({
    path: '/messages',
    query: category === 'all' ? {} : { category }
  })
}
</script>
