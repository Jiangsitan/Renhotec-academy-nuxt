<template>
  <div class="mb-4 sm:mb-6" data-testid="page-heading">
    <slot name="breadcrumb" />
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="min-w-0">
        <h1 :class="[UI_CLASSES.title, 'break-words']">{{ title }}</h1>
        <p v-if="description" class="mt-1 text-sm text-gray-500">{{ description }}</p>
      </div>
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { UI_CLASSES } from '~/utils/ui'

defineProps<{
  title: string
  description?: string
}>()
</script>
