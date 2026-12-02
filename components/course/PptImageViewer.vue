<template>
  <div :class="[UI_CLASSES.surface, 'overflow-hidden select-none']" @contextmenu.prevent>
    <!-- 工具栏 -->
    <div v-if="images.length > 0" class="flex items-center justify-between px-3 sm:px-4 py-2 bg-gray-50 border-b border-gray-200">
      <!-- 左侧占位 -->
      <div class="w-16 sm:w-20"></div>

      <!-- 中间页码 -->
      <span class="text-xs sm:text-sm text-gray-600 font-medium">
        {{ currentPage }} / {{ images.length }}
      </span>

      <!-- 右侧缩放控制 -->
      <div class="flex items-center gap-0.5 sm:gap-2">
        <button
          @click="zoomOut"
          :disabled="scale <= 0.5"
          data-testid="zoom-out-button"
          aria-label="缩小"
          class="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:p-1.5 rounded-lg hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
        >
          <UIcon name="i-heroicons-minus" class="w-4 h-4" />
        </button>
        <span class="text-xs sm:text-sm text-gray-600 min-w-[2.5rem] text-center">{{ Math.round(scale * 100) }}%</span>
        <button
          @click="zoomIn"
          :disabled="scale >= 3"
          data-testid="zoom-in-button"
          aria-label="放大"
          class="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:p-1.5 rounded-lg hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
        >
          <UIcon name="i-heroicons-plus" class="w-4 h-4" />
        </button>
        <button
          v-if="isZoomed"
          @click="fitToWidth"
          data-testid="fit-button"
          class="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:p-1.5 rounded-lg hover:bg-gray-200 transition-colors flex items-center justify-center"
          aria-label="适应宽度"
          title="适应宽度"
        >
          <UIcon name="i-heroicons-arrows-pointing-in" class="w-4 h-4" />
        </button>
      </div>
    </div>

    <!-- 图片渲染区域 -->
    <div
      ref="scrollRef"
      class="relative overflow-auto viewer-scroll"
      :class="isZoomed ? (panning ? 'cursor-grabbing' : 'cursor-grab') : ''"
      :style="{ maxHeight: effectiveMaxHeight, touchAction: isZoomed ? 'pan-x pan-y' : 'pan-y' }"
      @mouseenter="showNav = true"
      @mouseleave="onPanEnd(); showNav = false"
      @mousedown="onPanStart"
      @mousemove="onPanMove"
      @mouseup="onPanEnd"
      @touchstart.passive="onTouchStart"
      @touchmove.passive="onTouchMove"
      @touchend.passive="onTouchEnd"
    >
      <!-- 初始加载状态 -->
      <div v-if="loading" class="flex items-center justify-center py-20">
        <UIcon name="i-heroicons-arrow-path" class="w-8 h-8 text-gray-300 animate-spin" />
        <p class="text-sm text-gray-400 ml-3">{{ UI_TEXT.documentLoading }}</p>
      </div>

      <!-- 错误状态 -->
      <div v-else-if="error" class="flex flex-col items-center justify-center py-20">
        <UIcon name="i-heroicons-exclamation-triangle" class="w-8 h-8 text-orange-400 mb-2" />
        <p class="text-sm text-gray-500 mb-4">{{ error }}</p>
        <button
          @click="loadImages"
          class="min-h-[44px] px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
        >
          刷新重试
        </button>
      </div>

      <!-- 图片画布 -->
      <template v-else>
        <div class="min-w-full w-max flex justify-center py-3 sm:py-4">
          <div class="relative inline-block">
            <img
              v-if="currentImage"
              :src="currentImage"
              :style="imageStyle"
              class="shadow-lg block"
              :class="imageLoaded && !imageLoading ? '' : 'opacity-0'"
              alt="课件页面"
              draggable="false"
              @load="onImageLoad"
              @error="onImageError"
            />

            <!-- 当前页加载反馈（弱网/翻页时避免白屏） -->
            <div
              v-if="imageLoading && !imageError && currentImage"
              data-testid="image-loading"
              class="absolute inset-0 min-w-[12rem] min-h-[9rem] flex flex-col items-center justify-center"
            >
              <UIcon name="i-heroicons-arrow-path" class="w-7 h-7 text-gray-300 animate-spin" />
              <p class="text-xs text-gray-400 mt-2">{{ UI_TEXT.pageLoading }}</p>
            </div>

            <!-- 当前页加载失败，允许单页重试 -->
            <div
              v-if="imageError"
              data-testid="image-error"
              class="absolute inset-0 min-w-[12rem] min-h-[9rem] flex flex-col items-center justify-center"
            >
              <UIcon name="i-heroicons-exclamation-triangle" class="w-7 h-7 text-orange-400 mb-2" />
              <p class="text-xs text-gray-500 mb-2">{{ imageError }}</p>
              <button
                @click="retryImage"
                data-testid="retry-image-button"
                class="min-h-[44px] px-3 py-1.5 text-xs bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                重试
              </button>
            </div>
          </div>
        </div>

        <!-- 翻页按钮：移动端常驻，命中区不小于 44px -->
        <Transition name="nav-btn">
          <button
            v-show="currentPage > 1 && (showNav || isMobile)"
            @click="prevPage"
            data-testid="prev-button"
            aria-label="上一页"
            class="absolute left-1 sm:left-3 top-1/2 -translate-y-1/2 z-10
                   w-11 h-11 sm:w-10 sm:h-10
                   bg-white/80 hover:bg-white
                   rounded-full shadow-md hover:shadow-lg
                   flex items-center justify-center
                   transition-all duration-200
                   active:scale-95"
          >
            <UIcon name="i-heroicons-chevron-left" class="w-5 h-5 text-gray-600" />
          </button>
        </Transition>

        <Transition name="nav-btn">
          <button
            v-show="currentPage < images.length && (showNav || isMobile)"
            @click="nextPage"
            data-testid="next-button"
            aria-label="下一页"
            class="absolute right-1 sm:right-3 top-1/2 -translate-y-1/2 z-10
                   w-11 h-11 sm:w-10 sm:h-10
                   bg-white/80 hover:bg-white
                   rounded-full shadow-md hover:shadow-lg
                   flex items-center justify-center
                   transition-all duration-200
                   active:scale-95"
          >
            <UIcon name="i-heroicons-chevron-right" class="w-5 h-5 text-gray-600" />
          </button>
        </Transition>

        <!-- 移动端页码指示器：限定数量，避免长课件溢出 -->
        <div class="md:hidden flex justify-center items-center gap-0.5 pb-2 safe-area-bottom">
          <template v-for="(item, idx) in indicatorPages" :key="`${item}-${idx}`">
            <span v-if="typeof item !== 'number'" class="w-4 text-center text-xs text-gray-400">…</span>
            <button
              v-else
              @click="goToPage(item)"
              :aria-label="`第 ${item} 页`"
              :aria-current="item === currentPage ? 'page' : undefined"
              data-testid="page-dot"
              class="w-11 h-11 flex items-center justify-center"
            >
              <span
                class="w-2 h-2 rounded-full transition-colors duration-200"
                :class="item === currentPage ? 'bg-primary-500 scale-125' : 'bg-gray-300'"
              />
            </button>
          </template>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { resolveOssUrl } from '~/utils/oss'
import { UI_CLASSES, UI_TEXT } from '~/utils/ui'

const props = withDefaults(defineProps<{
  images: string[]
  maxHeight?: string
  /** 弹窗与正文同时存在时，由父级决定哪个 viewer 响应键盘翻页 */
  active?: boolean
}>(), {
  active: true,
})

const MIN_SCALE = 0.5
const MAX_SCALE = 3
const MIN_SWIPE_DISTANCE = 45
const INDICATOR_WINDOW = 3

type IndicatorItem = number | 'left-ellipsis' | 'right-ellipsis'

const loading = ref(true)
const error = ref('')
const currentPage = ref(1)
const scale = ref(1)
const imageLoaded = ref(false)
const imageLoading = ref(false)
const imageError = ref('')
const imageRetryKey = ref(0)

// 响应式状态
const showNav = ref(false)
const isMobile = ref(false)
const touchStartX = ref(0)
const touchStartY = ref(0)
const touchMulti = ref(false)
const pinchStartDistance = ref(0)
const pinchStartScale = ref(1)

// 滚动容器与平移状态
const scrollRef = ref<HTMLElement | null>(null)
const containerWidth = ref(0)
const panning = ref(false)
const panStartX = ref(0)
const panStartY = ref(0)
const panStartLeft = ref(0)
const panStartTop = ref(0)
let resizeObserver: ResizeObserver | null = null

const effectiveMaxHeight = computed(() => props.maxHeight || 'calc(100dvh - 220px)')
const isZoomed = computed(() => scale.value > 1.01)

const currentImage = computed(() => {
  if (props.images && props.images.length > 0) {
    const path = props.images[currentPage.value - 1]
    const url = resolveOssUrl(path)
    if (!url) return null
    if (imageRetryKey.value > 0) {
      return `${url}${url.includes('?') ? '&' : '?'}retry=${imageRetryKey.value}`
    }
    return url
  }
  return null
})

// 缩放直接改变图片布局宽度，滚容器可以真正平移（transform 不撑开布局）
const imageStyle = computed<Record<string, string>>(() => {
  if (containerWidth.value > 0) {
    return {
      width: `${Math.max(1, Math.round(containerWidth.value * scale.value))}px`,
      maxWidth: 'none',
    }
  }
  return { width: `${scale.value * 100}%`, maxWidth: 'none' }
})

const indicatorPages = computed<IndicatorItem[]>(() => {
  const total = props.images?.length || 0
  if (total <= INDICATOR_WINDOW) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }

  const cur = currentPage.value
  let start = Math.max(1, cur - Math.floor(INDICATOR_WINDOW / 2))
  let end = Math.min(total, start + INDICATOR_WINDOW - 1)
  start = Math.max(1, end - INDICATOR_WINDOW + 1)

  const result: IndicatorItem[] = []
  if (start > 1) {
    result.push(1)
    if (start > 2) result.push('left-ellipsis')
  }
  for (let p = start; p <= end; p++) result.push(p)
  if (end < total) {
    if (end < total - 1) result.push('right-ellipsis')
    result.push(total)
  }
  return result
})

const clampScale = (value: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, value))

const loadImages = () => {
  loading.value = true
  error.value = ''
  imageError.value = ''
  imageRetryKey.value = 0
  // 图片列表可能被转换轮询替换，旧页码可能越界导致永久 loading
  currentPage.value = 1

  if (!props.images || props.images.length === 0) {
    error.value = '没有可显示的图片'
    loading.value = false
    return
  }

  loading.value = false
  imageLoading.value = true
  imageLoaded.value = false
  preloadAdjacent()
}

const onImageLoad = () => {
  imageLoaded.value = true
  imageLoading.value = false
  imageError.value = ''
}

const onImageError = () => {
  imageLoading.value = false
  imageError.value = '图片加载失败'
}

const retryImage = () => {
  imageError.value = ''
  imageLoading.value = true
  imageRetryKey.value++
}

/** 预加载相邻 ±1 页，降低弱网翻页白屏概率 */
const preloadAdjacent = () => {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return
  const total = props.images?.length || 0
  for (const page of [currentPage.value - 1, currentPage.value + 1]) {
    if (page < 1 || page > total) continue
    const url = resolveOssUrl(props.images[page - 1])
    if (url) {
      const preload = new Image()
      preload.src = url
    }
  }
}

const goToPage = (page: number) => {
  const total = props.images?.length || 0
  currentPage.value = Math.min(total, Math.max(1, page))
}

const prevPage = () => {
  if (currentPage.value > 1) {
    currentPage.value--
  }
}

const nextPage = () => {
  if (currentPage.value < (props.images?.length || 0)) {
    currentPage.value++
  }
}

const zoomIn = () => {
  scale.value = clampScale(scale.value + 0.25)
}

const zoomOut = () => {
  scale.value = clampScale(scale.value - 0.25)
}

const fitToWidth = () => {
  scale.value = 1
  if (scrollRef.value) {
    scrollRef.value.scrollLeft = 0
    scrollRef.value.scrollTop = 0
  }
}

// 检测移动端
const checkMobile = () => {
  isMobile.value = window.innerWidth < 768
}

const measureWidth = () => {
  const width = scrollRef.value?.clientWidth
  if (width && width > 0) containerWidth.value = width
}

const onResize = () => {
  checkMobile()
  measureWidth()
}

const distanceOfTwoTouches = (touches: TouchList | Touch[]): number => {
  const a = touches[0]
  const b = touches[1]
  if (!a || !b) return 0
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
}

// 触摸事件处理：双指缩放 / 放大时交给原生滚动平移 / 未放大时左右翻页
const onTouchStart = (e: TouchEvent) => {
  if (e.touches.length >= 2) {
    touchMulti.value = true
    pinchStartDistance.value = distanceOfTwoTouches(e.touches)
    pinchStartScale.value = scale.value
    return
  }
  touchMulti.value = false
  touchStartX.value = e.touches[0]?.clientX ?? 0
  touchStartY.value = e.touches[0]?.clientY ?? 0
}

const onTouchMove = (e: TouchEvent) => {
  if (!touchMulti.value || e.touches.length < 2 || pinchStartDistance.value <= 0) return
  const distance = distanceOfTwoTouches(e.touches)
  scale.value = clampScale(pinchStartScale.value * (distance / pinchStartDistance.value))
}

const onTouchEnd = (e: TouchEvent) => {
  if (touchMulti.value) {
    touchMulti.value = false
    // 双指结束后若还剩一根手指，重置起点，避免后续误判为翻页
    if (e.touches.length === 1) {
      touchStartX.value = e.touches[0].clientX
      touchStartY.value = e.touches[0].clientY
    }
    return
  }

  // 放大状态下由 overflow 容器原生平移，不触发翻页
  if (isZoomed.value) return

  const touch = e.changedTouches?.[0]
  if (!touch) return
  const dx = touch.clientX - touchStartX.value
  const dy = touch.clientY - touchStartY.value

  if (Math.abs(dx) < MIN_SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.2) return

  if (dx < 0) nextPage()
  else prevPage()
}

// 放大时鼠标拖拽平移
const onPanStart = (e: MouseEvent) => {
  if (!isZoomed.value || !scrollRef.value) return
  panning.value = true
  panStartX.value = e.clientX
  panStartY.value = e.clientY
  panStartLeft.value = scrollRef.value.scrollLeft
  panStartTop.value = scrollRef.value.scrollTop
}

const onPanMove = (e: MouseEvent) => {
  if (!panning.value || !scrollRef.value) return
  scrollRef.value.scrollLeft = panStartLeft.value - (e.clientX - panStartX.value)
  scrollRef.value.scrollTop = panStartTop.value - (e.clientY - panStartY.value)
}

const onPanEnd = () => {
  panning.value = false
}

const handleKeydown = (e: KeyboardEvent) => {
  if (props.active === false) return
  const target = e.target as HTMLElement | null
  if (
    target &&
    (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
  ) {
    return
  }

  if (e.key === 'ArrowLeft') prevPage()
  if (e.key === 'ArrowRight') nextPage()
  if (e.key === '+' || e.key === '=') zoomIn()
  if (e.key === '-') zoomOut()
}

watch(currentPage, () => {
  imageLoaded.value = false
  imageLoading.value = true
  imageError.value = ''
  preloadAdjacent()
})

watch(() => props.images, () => {
  if (props.images && props.images.length > 0) loadImages()
})

onMounted(async () => {
  document.addEventListener('keydown', handleKeydown)
  window.addEventListener('resize', onResize)
  checkMobile()
  loadImages()
  await nextTick()
  measureWidth()
  if (typeof ResizeObserver !== 'undefined' && scrollRef.value) {
    resizeObserver = new ResizeObserver(measureWidth)
    resizeObserver.observe(scrollRef.value)
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('resize', onResize)
  resizeObserver?.disconnect()
  resizeObserver = null
})
</script>

<style scoped>
.viewer-scroll {
  scrollbar-gutter: stable;
}

.nav-btn-enter-active,
.nav-btn-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.nav-btn-enter-from,
.nav-btn-leave-to {
  opacity: 0;
  transform: scale(0.9);
}

.safe-area-bottom {
  padding-bottom: calc(0.5rem + env(safe-area-inset-bottom, 0px));
}
</style>
