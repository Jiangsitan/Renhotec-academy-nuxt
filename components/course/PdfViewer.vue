<template>
  <div :class="[UI_CLASSES.surface, 'overflow-hidden select-none pdf-viewer']" @contextmenu.prevent>
    <!-- 工具栏 -->
    <div v-if="totalPages > 0" class="flex items-center justify-between px-3 sm:px-4 py-2 bg-gray-50 border-b border-gray-200">
      <!-- 左侧占位 -->
      <div class="w-16 sm:w-20"></div>

      <!-- 中间页码 -->
      <span class="text-xs sm:text-sm text-gray-600 font-medium">
        {{ currentPage }} / {{ totalPages }}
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
          aria-label="适应宽度"
          title="适应宽度"
          class="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:p-1.5 rounded-lg hover:bg-gray-200 transition-colors flex items-center justify-center"
        >
          <UIcon name="i-heroicons-arrows-pointing-in" class="w-4 h-4" />
        </button>
      </div>
    </div>

    <!-- PDF 渲染区域 -->
    <div
      ref="scrollRef"
      class="relative overflow-auto pdf-scroll"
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
      <!-- 加载状态 -->
      <div v-if="loading" class="flex items-center justify-center py-20">
        <UIcon name="i-heroicons-arrow-path" class="w-8 h-8 text-gray-300 animate-spin" />
        <p class="text-sm text-gray-400 ml-3">{{ UI_TEXT.documentLoading }}</p>
      </div>

      <!-- 错误状态 -->
      <div v-else-if="error" class="flex flex-col items-center justify-center py-20">
        <UIcon name="i-heroicons-exclamation-triangle" class="w-8 h-8 text-orange-400 mb-2" />
        <p class="text-sm text-gray-500 mb-4">{{ error }}</p>
        <button
          @click="loadPdf"
          class="min-h-[44px] px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
        >
          刷新重试
        </button>
      </div>

      <!-- Canvas 容器 -->
      <template v-else>
        <div class="min-w-full w-max flex justify-center py-3 sm:py-4">
          <div class="relative inline-block">
            <canvas
              ref="canvasRef"
              class="shadow-lg block"
              :style="canvasStyle"
            ></canvas>
            <div
              v-if="pageLoading"
              data-testid="page-loading"
              class="absolute inset-0 min-w-[12rem] min-h-[9rem] flex flex-col items-center justify-center bg-white/70"
            >
              <UIcon name="i-heroicons-arrow-path" class="w-7 h-7 text-gray-300 animate-spin" />
              <p class="text-xs text-gray-400 mt-2">{{ UI_TEXT.pageRendering }}</p>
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
            v-show="currentPage < totalPages && (showNav || isMobile)"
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

        <!-- 移动端页码指示器：最多 5 个圆点 + 省略号，可点击跳转 -->
        <div class="md:hidden flex justify-center items-center gap-0.5 pb-2 safe-area-bottom">
          <template v-for="(item, idx) in pageIndicators" :key="`${item}-${idx}`">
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
import * as pdfjsLib from 'pdfjs-dist'
import { UI_CLASSES, UI_TEXT } from '~/utils/ui'

// 使用本地 Worker 文件（Vite 自动处理）
const pdfjsWorkerUrl = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).href
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl

const props = withDefaults(defineProps<{
  url: string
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

const canvasRef = ref<HTMLCanvasElement | null>(null)
const scrollRef = ref<HTMLElement | null>(null)
const loading = ref(true)
const pageLoading = ref(false)
const error = ref('')
const currentPage = ref(1)
const totalPages = ref(0)
/** 用户缩放系数（1 = 适应宽度），避免移动端默认 1.5 倍导致 canvas 位图过大 */
const scale = ref(1)
/** 由页面原始尺寸与容器宽度计算出的基准 scale */
const baseScale = ref(1)
let baseScaleMeasured = false

// 响应式状态
const showNav = ref(false)
const isMobile = ref(false)
const touchStartX = ref(0)
const touchStartY = ref(0)
const touchMulti = ref(false)
const pinchStartDistance = ref(0)
const pinchStartScale = ref(1)

// 容器尺寸与平移状态
const containerWidth = ref(0)
const panning = ref(false)
const panStartX = ref(0)
const panStartY = ref(0)
const panStartLeft = ref(0)
const panStartTop = ref(0)
let resizeObserver: ResizeObserver | null = null

let pdfDoc: any = null
let loadingTask: any = null
let renderTask: any = null
let measureTimer: ReturnType<typeof setTimeout> | null = null
const pinchNeedsRender = ref(false)
let destroyed = false

const effectiveMaxHeight = computed(() => props.maxHeight || 'calc(100dvh - 220px)')
const isZoomed = computed(() => scale.value > 1.01)
const renderScale = computed(() => Math.max(0.1, baseScale.value * scale.value))

const canvasStyle = computed<Record<string, string>>(() => {
  if (containerWidth.value > 0) {
    return { width: `${Math.max(1, Math.round(containerWidth.value * scale.value))}px`, maxWidth: 'none' }
  }
  return { width: `${scale.value * 100}%`, maxWidth: 'none' }
})

const pageIndicators = computed<IndicatorItem[]>(() => {
  const total = totalPages.value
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

/** 相对路径转完整 URL；在 HTTPS 页面上避免 mixed content */
const resolvePdfUrl = (url: string): string => {
  if (/^https?:\/\//i.test(url)) return url
  if (typeof window === 'undefined') return url
  const resolved = new URL(url, window.location.href)
  if (window.location.protocol === 'https:' && resolved.protocol === 'http:') {
    resolved.protocol = 'https:'
  }
  return resolved.href
}

const loadPdf = async () => {
  loading.value = true
  error.value = ''

  if (!props.url || props.url === '' || props.url === 'undefined' || props.url === 'null') {
    console.error('PdfViewer: Invalid URL:', props.url)
    error.value = '文档 URL 无效'
    loading.value = false
    return
  }

  try {
    const fullUrl = resolvePdfUrl(props.url)

    // 使用 pdf.js 内置 URL 加载，支持 HTTP Range 请求按页加载。
    // disableAutoFetch 避免后台整本下载，移动端更省流量与内存。
    loadingTask = pdfjsLib.getDocument({
      url: fullUrl,
      rangeChunkSize: 65536,
      disableAutoFetch: true,
    })
    pdfDoc = await loadingTask.promise

    if (destroyed) {
      pdfDoc = null
      return
    }

    totalPages.value = pdfDoc.numPages
    currentPage.value = 1
    baseScaleMeasured = false
    baseScale.value = 1
    loading.value = false

    await nextTick()
    if (destroyed) return
    await renderPage(currentPage.value)
  } catch (e: any) {
    if (destroyed) return
    console.error('Failed to load PDF:', e)
    error.value = '加载失败，请联系管理员'
    loading.value = false
  }
}

const renderPage = async (pageNum: number) => {
  if (destroyed || !pdfDoc || !canvasRef.value) return

  pageLoading.value = true
  try {
    const page = await pdfDoc.getPage(pageNum)
    if (destroyed) return

    if (!baseScaleMeasured) {
      const naturalViewport = page.getViewport({ scale: 1 })
      if (containerWidth.value > 0 && naturalViewport.width > 0) {
        baseScale.value = Math.min(2, containerWidth.value / naturalViewport.width)
      }
      baseScaleMeasured = true
    }

    const viewport = page.getViewport({ scale: renderScale.value })
    const canvas = canvasRef.value
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    canvas.height = viewport.height
    canvas.width = viewport.width

    // pdf.js 不允许同一 canvas 上并存多个 render()，缩放/尺寸变化时必须先取消上一次
    try {
      renderTask?.cancel()
    } catch {
      // 已完成的任务取消时可能抛错，忽略
    }
    const task = page.render({ canvasContext: ctx, viewport })
    renderTask = task
    try {
      await task.promise
    } catch (e: any) {
      if (e?.name === 'RenderingCancelledException') return
      throw e
    } finally {
      if (renderTask === task) renderTask = null
    }
    pageLoading.value = false

    // 仅预读下一页，配合 disableAutoFetch 控制流量
    preloadNextPage(pageNum)
  } catch (e: any) {
    if (destroyed) return
    pageLoading.value = false
    console.error('Failed to render page:', e)
  }
}

const preloadNextPage = async (currentPageNum: number) => {
  if (!pdfDoc || currentPageNum >= totalPages.value) return
  try {
    const nextPage = await pdfDoc.getPage(currentPageNum + 1)
    const viewport = nextPage.getViewport({ scale: 0.4 })
    const offscreen = document.createElement('canvas')
    offscreen.width = viewport.width
    offscreen.height = viewport.height
    const ctx = offscreen.getContext('2d')
    if (ctx) {
      await nextPage.render({ canvasContext: ctx, viewport }).promise
    }
  } catch {
    // 预加载失败不影响正常使用
  }
}

const goToPage = async (page: number) => {
  const target = Math.min(totalPages.value, Math.max(1, page))
  if (target === currentPage.value) return
  currentPage.value = target
  if (!destroyed) await renderPage(target)
}

const prevPage = async () => {
  if (destroyed || currentPage.value <= 1) return
  await goToPage(currentPage.value - 1)
}

const nextPage = async () => {
  if (destroyed || currentPage.value >= totalPages.value) return
  await goToPage(currentPage.value + 1)
}

const zoomIn = async () => {
  if (destroyed || scale.value >= MAX_SCALE) return
  scale.value = clampScale(scale.value + 0.25)
  await nextTick()
  if (!destroyed) await renderPage(currentPage.value)
}

const zoomOut = async () => {
  if (destroyed || scale.value <= MIN_SCALE) return
  scale.value = clampScale(scale.value - 0.25)
  await nextTick()
  if (!destroyed) await renderPage(currentPage.value)
}

const fitToWidth = async () => {
  scale.value = 1
  if (scrollRef.value) {
    scrollRef.value.scrollLeft = 0
    scrollRef.value.scrollTop = 0
  }
  if (!destroyed) await renderPage(currentPage.value)
}

const handleKeydown = (e: KeyboardEvent) => {
  // 禁用 Ctrl+P（打印）、Ctrl+S（保存）、Ctrl+Shift+I（开发者工具）、F12
  if (
    ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'p' || e.key === 'i')) ||
    e.key === 'F12'
  ) {
    e.preventDefault()
  }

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
}

// 检测移动端
const checkMobile = () => {
  isMobile.value = window.innerWidth < 768
}

const measureWidth = () => {
  // offsetWidth 不受滚动条出现/消失影响，避免宽度测量与重绘互相触发
  const width = scrollRef.value?.offsetWidth || scrollRef.value?.clientWidth
  if (!width || width <= 0) return
  const previous = containerWidth.value
  containerWidth.value = width
  const ratioChanged = previous === 0 || Math.abs(previous - width) > 2
  if (ratioChanged && pdfDoc && !destroyed) {
    baseScaleMeasured = false
    renderPage(currentPage.value)
  }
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
  const nextScale = clampScale(pinchStartScale.value * (distance / pinchStartDistance.value))
  if (Math.abs(nextScale - scale.value) > 0.01) {
    // CSS 宽度随 scale 实时变化；canvas 重绘延迟到 touchend，避免同一 canvas 并发渲染
    scale.value = nextScale
    pinchNeedsRender.value = true
  }
}

const onTouchEnd = (e: TouchEvent) => {
  if (touchMulti.value) {
    touchMulti.value = false
    if (pinchNeedsRender.value) {
      pinchNeedsRender.value = false
      if (!destroyed) renderPage(currentPage.value)
    }
    if (e.touches.length === 1) {
      touchStartX.value = e.touches[0].clientX
      touchStartY.value = e.touches[0].clientY
    }
    return
  }

  if (isZoomed.value) return

  const touch = e.changedTouches?.[0]
  if (!touch) return
  const dx = touch.clientX - touchStartX.value
  const dy = touch.clientY - touchStartY.value

  if (Math.abs(dx) < MIN_SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.2) return

  if (dx < 0) nextPage()
  else prevPage()
}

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

onMounted(async () => {
  document.addEventListener('keydown', handleKeydown)
  window.addEventListener('resize', onResize)
  checkMobile()
  await nextTick()
  measureWidth()
  if (typeof ResizeObserver !== 'undefined' && scrollRef.value) {
    resizeObserver = new ResizeObserver(() => {
      if (measureTimer) clearTimeout(measureTimer)
      // 防抖，避免滚动条切换导致的连续重绘
      measureTimer = setTimeout(measureWidth, 120)
    })
    resizeObserver.observe(scrollRef.value)
  }
  loadPdf()
})

onBeforeUnmount(() => {
  destroyed = true
  document.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('resize', onResize)
  resizeObserver?.disconnect()
  resizeObserver = null
  if (measureTimer) clearTimeout(measureTimer)
  measureTimer = null
  try {
    renderTask?.cancel()
  } catch {
    // 忽略已完成任务的取消异常
  }
  renderTask = null

  const task = loadingTask
  loadingTask = null
  if (task?.destroy) {
    Promise.resolve(task.destroy()).catch(() => {})
  }
  if (pdfDoc?.destroy) {
    Promise.resolve(pdfDoc.destroy()).catch(() => {})
  }
  pdfDoc = null
})

watch(() => props.url, (newUrl) => {
  if (newUrl && !destroyed) loadPdf()
})
</script>

<style scoped>
.pdf-scroll {
  scrollbar-gutter: stable;
}

.pdf-viewer {
  user-select: none;
  -webkit-user-select: none;
  -moz-user-select: none;
  -ms-user-select: none;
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
