<template>
  <section :class="[UI_CLASSES.surface, 'overflow-hidden']" data-testid="surface-card">
    <header
      v-if="title || $slots.header"
      class="flex items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b border-gray-200 bg-gray-50"
    >
      <slot name="header">
        <div class="min-w-0">
          <h2 class="text-base font-semibold text-gray-900 truncate">{{ title }}</h2>
          <p v-if="description" class="text-xs text-gray-500 mt-0.5">{{ description }}</p>
        </div>
      </slot>
      <slot name="actions" />
    </header>

    <div :class="padded ? 'p-4 sm:p-6' : ''">
      <slot />
    </div>

    <footer v-if="$slots.footer" class="px-4 sm:px-6 py-3 border-t border-gray-200">
      <slot name="footer" />
    </footer>
  </section>
</template>

<script setup lang="ts">
import { UI_CLASSES } from '~/utils/ui'

withDefaults(defineProps<{
  title?: string
  description?: string
  padded?: boolean
}>(), {
  padded: true,
})
</script>
