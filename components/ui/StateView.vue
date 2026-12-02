<template>
  <div :class="[UI_CLASSES.state, compact ? 'py-6' : 'py-12']" data-testid="state-view">
    <UIcon
      v-if="state === 'loading'"
      name="i-heroicons-arrow-path"
      :class="[UI_CLASSES.stateIcon, 'animate-spin text-gray-300']"
    />
    <UIcon
      v-else-if="state === 'error'"
      name="i-heroicons-exclamation-triangle"
      :class="[UI_CLASSES.stateIcon, 'text-orange-400']"
    />
    <UIcon
      v-else
      name="i-heroicons-inbox"
      :class="[UI_CLASSES.stateIcon, 'text-gray-300']"
    />

    <p class="text-sm text-gray-500">{{ resolvedTitle }}</p>
    <p v-if="description" class="text-xs text-gray-400 mt-1">{{ description }}</p>
    <slot />

    <button
      v-if="state === 'error' && showRetry"
      data-testid="state-retry"
      :class="[UI_CLASSES.stateAction, 'mt-3 bg-primary-600 text-white hover:bg-primary-700']"
      @click="$emit('retry')"
    >
      {{ actionLabel || UI_TEXT.retry }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { UI_CLASSES, UI_TEXT } from '~/utils/ui'

type ViewState = 'loading' | 'empty' | 'error'

const props = withDefaults(defineProps<{
  state: ViewState
  title?: string
  description?: string
  actionLabel?: string
  showRetry?: boolean
  compact?: boolean
}>(), {
  showRetry: true,
  compact: false,
})

defineEmits<{ retry: [] }>()

const resolvedTitle = computed(() => {
  if (props.title) return props.title
  return props.state === 'loading'
    ? UI_TEXT.loading
    : props.state === 'error'
      ? UI_TEXT.error
      : UI_TEXT.empty
})
</script>
