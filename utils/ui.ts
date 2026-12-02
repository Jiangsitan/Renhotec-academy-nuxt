/**
 * 全局 UI 规范常量。
 *
 * 颜色/间距采用 Tailwind token，不在业务模板中散落魔法值；
 * 状态文案统一在这里维护，避免各页面各写一份。
 */
export const UI_TEXT = {
  loading: '加载中...',
  empty: '暂无数据',
  error: '加载失败，请稍后重试',
  retry: '刷新重试',
  documentLoading: '文档加载中...',
  pageLoading: '页面加载中...',
  pageRendering: '页面渲染中...',
  loadFailed: '加载失败，请联系管理员',
} as const

export const UI_CLASSES = {
  /** 统一的白底卡片表面 */
  surface: 'bg-white rounded-xl border border-gray-200',
  /** 统一的页面标题 */
  title: 'text-xl sm:text-2xl font-bold text-gray-900',
  /** 状态区（加载/空/错误） */
  state: 'flex flex-col items-center justify-center py-12 text-center text-sm text-gray-400',
  /** 状态区图标 */
  stateIcon: 'w-8 h-8 mb-2',
  /** 状态区操作按钮 */
  stateAction: 'min-h-[44px] px-4 py-2 rounded-lg transition-colors',
} as const

export const UI_BREAKPOINT = {
  mobile: 768,
  tablet: 1024,
} as const
