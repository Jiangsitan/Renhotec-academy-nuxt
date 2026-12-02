<template>
  <div>
    <!-- PDF 预览（Office 文件已转换为 PDF） -->
    <PdfViewer 
      v-if="pdfUrl" 
      :url="pdfUrl" 
      :max-height="maxHeight"
      :active="active"
    />

    <!-- 客户端 DOCX / XLSX 渲染 -->
    <div
      v-else-if="docxReady || xlsxReady"
      ref="cardRef"
      class="bg-white rounded-xl border border-gray-200 overflow-hidden docx-card"
      :class="{ 'app-fullscreen': isFullscreen, 'app-pseudo-fullscreen': isPseudo }"
      @contextmenu.prevent
    >
      <div class="viewer-toolbar flex items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-gray-50 border-b border-gray-200">
        <span class="text-xs sm:text-sm text-gray-600 truncate">{{ fileName || '文档预览' }}</span>
        <FullscreenButton :fullscreen="isFullscreen" @toggle="toggle" />
      </div>
      <div
        class="docx-content overflow-auto"
        :style="{ maxHeight: maxHeight || 'calc(100dvh - 220px)' }"
        @dragstart.prevent
      >
        <!-- 窄屏下表格可横向滚动，不撑破视口 -->
        <div class="docx-scroll">
          <!-- docx-preview 渲染容器 -->
          <div ref="docxPreviewContainer" />
          <!-- mammoth.js 渲染内容（兜底） -->
          <div v-if="docxHtml && !docxPreviewRendered" v-html="docxHtml" />
          <!-- xlsx 客户端渲染内容（多工作表切换） -->
          <div v-if="xlsxReady" class="xlsx-content">
            <div v-if="xlsxSheets.length > 1" class="xlsx-tabs">
              <button
                v-for="(sheet, idx) in xlsxSheets"
                :key="sheet.name"
                class="xlsx-tab"
                :class="{ 'xlsx-tab-active': idx === activeSheet }"
                @click="activeSheet = idx"
              >
                {{ sheet.name }}
              </button>
            </div>
            <div v-if="currentSheet" v-html="currentSheet.html" />
          </div>
        </div>
      </div>
    </div>
    
    <!-- 加载状态 -->
    <div v-else-if="loading" class="bg-white rounded-xl border border-gray-200 p-12 text-center">
      <UIcon name="i-heroicons-arrow-path" class="w-8 h-8 text-gray-300 animate-spin mx-auto" />
      <p class="text-sm text-gray-400 mt-2">{{ loadingMessage }}</p>
    </div>

    <!-- 错误状态 -->
    <div v-else-if="error" class="bg-white rounded-xl border border-gray-200 p-12 text-center">
      <UIcon name="i-heroicons-exclamation-triangle" class="w-8 h-8 text-orange-400 mb-2" />
      <p class="text-sm text-gray-500 mb-4">{{ error }}</p>
      <button @click="loadPreview" class="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors">
        刷新重试
      </button>
    </div>

    <!-- 不支持的文件类型 -->
    <div v-else class="bg-white rounded-xl border border-gray-200 p-12 text-center">
      <UIcon name="i-heroicons-document" class="w-8 h-8 text-gray-400 mb-2" />
      <p class="text-sm text-gray-500">该文件类型不支持预览</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import FullscreenButton from '~/components/ui/FullscreenButton.vue'
import { useFullscreen } from '~/composables/useFullscreen'

const props = withDefaults(defineProps<{
  url: string
  fileName: string
  maxHeight?: string
  /** 弹窗打开时关闭正文内的 PdfViewer 键盘响应，避免双重翻页 */
  active?: boolean
}>(), {
  active: true,
})

const { getApiUrl } = useApi()

const loading = ref(true)
const error = ref('')
const pdfUrl = ref('')
const docxHtml = ref('')
const docxReady = ref(false)
const docxPreviewRendered = ref(false)

interface XlsxSheet {
  name: string
  html: string
}

const xlsxSheets = ref<XlsxSheet[]>([])
const activeSheet = ref(0)
const xlsxReady = ref(false)
const docxPreviewContainer = ref<HTMLDivElement | null>(null)
const cardRef = ref<HTMLElement | null>(null)
const { isFullscreen, isPseudo, toggle } = useFullscreen(cardRef)
const loadingMessage = ref('文档加载中...')

const currentSheet = computed(() => xlsxSheets.value[activeSheet.value] ?? null)

const ext = computed(() => {
  // 优先从 url 判断，因为 url 是实际文件路径
  const urlPath = props.url || ''
  const urlExt = urlPath.split('.').pop()?.toLowerCase() || ''
  if (urlExt === 'pdf') return 'pdf'
  
  // 如果 url 不是 pdf，则从 fileName 判断
  const name = props.fileName || ''
  return name.split('.').pop()?.toLowerCase() || ''
})

const isOfficeFile = computed(() => ['docx', 'doc', 'xlsx', 'xls', 'odt', 'ods', 'odp'].includes(ext.value))
const isDocxFile = computed(() => ['docx', 'doc'].includes(ext.value))
const isXlsxFile = computed(() => ['xlsx', 'xls', 'ods'].includes(ext.value))
const isPdfFile = computed(() => ext.value === 'pdf')

const loadPreview = async () => {
  loading.value = true
  error.value = ''
  pdfUrl.value = ''
  docxHtml.value = ''
  docxReady.value = false
  docxPreviewRendered.value = false
  xlsxSheets.value = []
  activeSheet.value = 0
  xlsxReady.value = false
  loadingMessage.value = '文档加载中...'

  try {
    // 如果是 PDF 文件（根据 url 或 fileName 判断），直接预览
    if (isPdfFile.value || props.url?.endsWith('.pdf')) {
      pdfUrl.value = props.url
      loading.value = false
      return
    }

    // 如果是 Office 文件，调用 preview-office 接口
    if (isOfficeFile.value) {
      // 站内静态示例课件直接走客户端渲染，跳过服务端转换
      const isStaticAsset = props.url.startsWith('/')

      if (!isStaticAsset) {
        try {
          loadingMessage.value = '正在转换文档...'
          const token = useAuthStore().token
          const data = await $fetch<{ data?: { redirect?: string; error?: boolean; message?: string } }>(
            getApiUrl(`/files/preview-office/${props.url}`),
            {
              headers: {
                'Accept': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              }
            }
          )

          if (data.data?.redirect) {
            // 重定向到 PDF 预览（iframe 无法带请求头，附上 token）
            const redirect = data.data.redirect
            pdfUrl.value = token
              ? `${redirect}${redirect.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`
              : redirect
            loading.value = false
            return
          }
        } catch (e: any) {
          // 服务器转换失败或接口不可用，继续尝试客户端渲染
          console.warn('Server-side conversion failed, trying client-side fallback:', e)
        }
      }

      // 服务器转换失败，尝试客户端渲染
      if (isDocxFile.value) {
        await loadDocxClientSide()
      } else if (isXlsxFile.value) {
        await loadXlsxClientSide()
      } else {
        error.value = '文档转换中，请稍后再试'
        loading.value = false
      }
    } else {
      error.value = '该文件类型不支持预览'
      loading.value = false
    }
  } catch (e) {
    console.error('Failed to load preview:', e)
    error.value = '加载失败，请联系管理员'
    loading.value = false
  }
}

/** 获取文件二进制：站内静态资源直连，其余优先走认证预览接口 */
const fetchDocumentBuffer = async (): Promise<ArrayBuffer> => {
  // 站内静态资源（示例课件）直接取，无需认证接口
  if (props.url.startsWith('/')) {
    const direct = await fetch(props.url)
    if (!direct.ok) throw new Error(`HTTP ${direct.status}`)
    return await direct.arrayBuffer()
  }

  try {
    const response = await fetch(getApiUrl(`/files/preview/${props.url}`), {
      headers: {
        'Authorization': `Bearer ${useAuthStore().token}`,
        'Accept': '*/*'
      }
    })

    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return await response.arrayBuffer()
  } catch {
    // 回退：直接从 OSS 地址获取
    console.warn('Authenticated fetch failed, trying direct URL')
    const response = await fetch(props.url)
    return await response.arrayBuffer()
  }
}

/**
 * 客户端渲染 DOCX（mammoth 快速出内容，卡片挂载后再用 docx-preview 提升还原度）
 */
const loadDocxClientSide = async () => {
  try {
    loadingMessage.value = '正在加载文档预览...'

    const arrayBuffer = await fetchDocumentBuffer()

    // mammoth 不依赖 DOM，可先渲染出可读内容
    const mammoth = await import('mammoth')
    const result = await mammoth.convertToHtml({ arrayBuffer })

    if (!result.value) {
      error.value = '文档内容为空'
      return
    }

    docxHtml.value = result.value
    docxReady.value = true
    loading.value = false

    // 输出警告信息（如有）
    if (result.messages?.length > 0) {
      console.warn('Mammoth conversion warnings:', result.messages)
    }

    // 卡片挂载后再尝试 docx-preview，还原排版；窄屏保留 mammoth 流式排版，避免整页横向滚动
    if (typeof window === 'undefined' || window.innerWidth < 640) return
    await nextTick()
    try {
      const { renderAsync } = await import('docx-preview')
      if (docxPreviewContainer.value) {
        await renderAsync(
          arrayBuffer,
          docxPreviewContainer.value,
          undefined,
          {
            className: 'docx-preview-content',
            inWrapper: true,
            ignoreFonts: false,
            breakPages: true,
            ignoreLastRenderedPageBreak: true,
            experimental: true
          }
        )
        docxPreviewRendered.value = true
        docxHtml.value = ''
      }
    } catch (e) {
      // docx-preview 失败时保留 mammoth 输出
      console.warn('docx-preview failed, keep mammoth output:', e)
    }
  } catch (e) {
    console.error('Client-side DOCX rendering failed:', e)
    error.value = '文档预览失败，请稍后再试'
  } finally {
    loading.value = false
  }
}

/**
 * 客户端渲染 XLSX（SheetJS）：多工作表以 Tab 切换
 */
const loadXlsxClientSide = async () => {
  try {
    loadingMessage.value = '正在加载表格预览...'

    const arrayBuffer = await fetchDocumentBuffer()
    const XLSX = await import('xlsx')
    const workbook = XLSX.read(arrayBuffer, { type: 'array' })

    const sheets = workbook.SheetNames.slice(0, 10).map((name) => {
      const sheet = workbook.Sheets[name]
      const raw = XLSX.utils.sheet_to_html(sheet, { header: '', footer: '' })
      const table = raw.match(/<table[\s\S]*<\/table>/i)?.[0] ?? raw
      return { name, html: table }
    })

    xlsxSheets.value = sheets
    activeSheet.value = 0
    xlsxReady.value = true
  } catch (e) {
    console.error('Client-side XLSX rendering failed:', e)
    error.value = '表格预览失败，请稍后再试'
  } finally {
    loading.value = false
  }
}

onMounted(loadPreview)

watch(() => props.url, () => {
  if (props.url) loadPreview()
})
</script>

<style scoped>
/* 文档课件禁止长按保存图片/拖拽下载 */
.docx-card {
  -webkit-touch-callout: none;
}

.docx-card img {
  -webkit-user-drag: none;
}

/* 全屏：卡片铺满视口，内容区占满剩余高度并独立滚动 */
.docx-card.app-fullscreen {
  display: flex;
  flex-direction: column;
}

.docx-card.app-fullscreen .docx-content {
  max-height: none !important;
  flex: 1 1 auto;
  min-height: 0;
}

.docx-content {
  padding: 2rem;
  line-height: 1.6;
  font-size: 14px;
}

.docx-content :deep(h1) {
  font-size: 1.5rem;
  font-weight: bold;
  margin: 1rem 0;
}

.docx-content :deep(h2) {
  font-size: 1.25rem;
  font-weight: bold;
  margin: 0.75rem 0;
}

.docx-content :deep(h3) {
  font-size: 1.1rem;
  font-weight: bold;
  margin: 0.5rem 0;
}

.docx-content :deep(p) {
  margin: 0.5rem 0;
}

.docx-content :deep(ul),
.docx-content :deep(ol) {
  padding-left: 1.5rem;
  margin: 0.5rem 0;
}

.docx-scroll {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.docx-content :deep(table) {
  border-collapse: collapse;
  width: 100%;
  min-width: 32rem;
  margin: 1rem 0;
}

.docx-content :deep(th),
.docx-content :deep(td) {
  border: 1px solid #e5e7eb;
  padding: 0.5rem;
  text-align: left;
}

.docx-content :deep(th) {
  background-color: #f9fafb;
  font-weight: 600;
}

.docx-content :deep(img) {
  max-width: 100%;
  height: auto;
}

.docx-content :deep(blockquote) {
  border-left: 4px solid #e5e7eb;
  padding-left: 1rem;
  margin: 0.5rem 0;
  color: #6b7280;
}

/* XLSX 客户端渲染内容样式 */
.xlsx-content {
  padding: 2rem;
  font-size: 13px;
}

.xlsx-tabs {
  display: flex;
  gap: 0.5rem;
  overflow-x: auto;
  padding-bottom: 0.75rem;
  margin-bottom: 0.75rem;
  border-bottom: 1px solid #e5e7eb;
  -webkit-overflow-scrolling: touch;
}

.xlsx-tab {
  flex: 0 0 auto;
  max-width: 12rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 0.4rem 0.9rem;
  border-radius: 0.5rem;
  border: 1px solid #e5e7eb;
  background: #f9fafb;
  color: #6b7280;
  font-size: 13px;
  transition: all 0.15s ease;
}

.xlsx-tab-active {
  background: #1d4ed8;
  border-color: #1d4ed8;
  color: #ffffff;
  font-weight: 600;
}

.xlsx-content :deep(table) {
  border-collapse: collapse;
  min-width: 32rem;
  margin-bottom: 1rem;
}

.xlsx-content :deep(td) {
  border: 1px solid #e5e7eb;
  padding: 0.4rem 0.6rem;
  white-space: nowrap;
  color: #374151;
}

.xlsx-content :deep(tr:first-child td) {
  background: #eff6ff;
  font-weight: 600;
  color: #1e3a8a;
}

/* docx-preview 渲染内容样式（库元素无 scoped 属性，统一从容器 :deep 命中） */
.docx-content :deep(.docx-preview-content-wrapper) {
  background: #fff;
  padding: 0;
}

.docx-content :deep(section.docx-preview-content) {
  box-shadow: none;
  margin-bottom: 1rem;
}

.docx-content :deep(table) {
  min-width: 32rem;
}

@media (max-width: 640px) {
  .docx-content {
    padding: 1rem;
    font-size: 13px;
  }

  .xlsx-content {
    padding: 1rem;
  }

  .docx-content :deep(.docx) {
    padding: 1rem;
  }

  .docx-content :deep(h1) {
    font-size: 1.25rem;
  }

  .docx-content :deep(h2) {
    font-size: 1.1rem;
  }
}
</style>
