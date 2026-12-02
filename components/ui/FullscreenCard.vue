<template>
  <div
    ref="cardRef"
    class="fullscreen-card bg-white rounded-xl border border-gray-200 overflow-hidden"
    :class="{ 'app-fullscreen': isFullscreen, 'app-pseudo-fullscreen': isPseudo }"
  >
    <div class="viewer-toolbar flex items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-gray-50 border-b border-gray-200">
      <span class="text-xs sm:text-sm text-gray-600 truncate">{{ title }}</span>
      <FullscreenButton :fullscreen="isFullscreen" @toggle="toggle" />
    </div>
    <div class="fullscreen-body overflow-auto" :class="bodyClass" :style="bodyStyle">
      <slot :is-fullscreen="isFullscreen" :is-pseudo="isPseudo" />
    </div>
  </div>
</template>

<script setup lang="ts">
import FullscreenButton from '~/components/ui/FullscreenButton.vue'
import { useFullscreen } from '~/composables/useFullscreen'

const props = withDefaults(defineProps<{
  /** 工具栏标题 */
  title?: string
  /** 内容区最大高度（非全屏时生效） */
  maxHeight?: string
  /** 内容区附加 class（如视频用 bg-black） */
  bodyClass?: string
}>(), {
  title: '',
  maxHeight: 'calc(100dvh - 220px)',
  bodyClass: '',
})

const cardRef = ref<HTMLElement | null>(null)
const { isFullscreen, isPseudo, toggle } = useFullscreen(cardRef)

defineSlots<{
  default?: (props: { isFullscreen: boolean; isPseudo: boolean }) => any
}>()

const bodyStyle = computed(() => ({
  maxHeight: props.maxHeight,
}))
</script>

<style scoped>
/* 全屏：卡片铺满视口，内容区占满剩余高度并独立滚动 */
.fullscreen-card.app-fullscreen {
  display: flex;
  flex-direction: column;
}

.fullscreen-card.app-fullscreen .fullscreen-body {
  max-height: none !important;
  flex: 1 1 auto;
  min-height: 0;
}
</style>
