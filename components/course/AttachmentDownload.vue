<template>
  <div class="bg-white rounded-xl border border-gray-200 p-4">
    <div class="flex items-center gap-3 mb-3">
      <div class="w-10 h-10 bg-primary-50 rounded-lg flex items-center justify-center text-xl">
        👁️
      </div>
      <div class="flex-1 min-w-0">
        <div class="text-sm font-medium truncate">{{ attachment.file_name }}</div>
        <div class="text-xs text-gray-400">{{ formatSize(attachment.file_size) }}</div>
      </div>
    </div>

    <!-- 课件仅支持在线预览，不提供下载 -->
    <button
      @click="handlePreview"
      class="w-full py-2.5 bg-white border border-primary-600 text-primary-600 text-sm font-medium rounded-lg hover:bg-primary-50 transition-colors"
    >
      在线预览
    </button>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  attachment: any
}>()

// 从父组件注入预览方法
const openAttachmentPreview = inject<(att: any) => void>('openAttachmentPreview')

const formatSize = (bytes: number) => {
  if (!bytes) return ''
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

const handlePreview = () => {
  if (openAttachmentPreview) {
    openAttachmentPreview(props.attachment)
  }
}
</script>
