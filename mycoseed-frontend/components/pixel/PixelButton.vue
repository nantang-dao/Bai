<template>
  <button
    :class="[
      'relative inline-flex items-center justify-center gap-1.5 font-medium transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none rounded-lg active:opacity-90',
      variantClasses,
      sizeClasses,
      block ? 'w-full' : ''
    ]"
    :disabled="disabled"
    @click="$emit('click', $event)"
  >
    <slot />
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps({
  variant: {
    type: String,
    default: 'primary',
    validator: (value: string) => ['primary', 'secondary', 'success', 'warning', 'danger', 'ghost'].includes(value)
  },
  size: {
    type: String,
    default: 'md',
    validator: (value: string) => ['sm', 'md', 'lg'].includes(value)
  },
  block: {
    type: Boolean,
    default: false
  },
  disabled: {
    type: Boolean,
    default: false
  }
})

defineEmits(['click'])

const variantClasses = computed(() => {
  const variants: Record<string, string> = {
    primary: 'bg-primary text-white shadow-primary hover:bg-primary-hover',
    secondary: 'bg-card text-text-title border border-border hover:bg-muted hover:border-border-strong',
    success: 'bg-success text-white hover:opacity-90',
    warning: 'bg-warning text-white hover:opacity-90',
    danger: 'bg-card text-destructive border border-red-200 hover:bg-destructive-soft',
    ghost: 'bg-transparent text-text-body hover:bg-muted hover:text-text-title'
  }
  return variants[props.variant]
})

const sizeClasses = computed(() => {
  const sizes: Record<string, string> = {
    sm: 'text-xs h-8 px-3',
    md: 'text-sm h-9 px-3.5',
    lg: 'text-sm h-10 px-4'
  }
  return sizes[props.size]
})
</script>
