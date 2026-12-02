<template>
  <button
    type="button"
    :aria-label="fullscreen ? '退出全屏' : '全屏'"
    :title="fullscreen ? '退出全屏' : '全屏'"
    data-testid="fullscreen-button"
    class="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:p-1.5 rounded-lg hover:bg-gray-200 active:bg-gray-300 transition-colors flex items-center justify-center"
    @click.stop="$emit('toggle')"
  >
    <UIcon
      :name="fullscreen ? 'i-heroicons-arrows-pointing-in' : 'i-heroicons-arrows-pointing-out'"
      class="w-4 h-4"
    />
  </button>
</template>

<script setup lang="ts">
defineProps<{
  fullscreen?: boolean
}>()

defineEmits<{
  (e: 'toggle'): void
}>()
</script>
