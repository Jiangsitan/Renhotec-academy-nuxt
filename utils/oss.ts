/**
 * OSS 直链工具。
 *
 * 域名由 runtimeConfig 注入（NUXT_PUBLIC_OSS_BASE_URL），未注入时回退到历史域名，
 * 保证旧数据与本地测试环境都能正常解析图片/文档 URL。
 */
export const DEFAULT_OSS_BASE_URL = 'https://rh-wh.oss-cn-shanghai.aliyuncs.com'

export const getOssBaseUrl = (): string => {
  try {
    // useRuntimeConfig 由 Nuxt 自动注入；在非 Nuxt 环境（vitest）中会抛错，走回退值
    const config = useRuntimeConfig()
    const configured = config?.public?.ossBaseUrl
    return typeof configured === 'string' && configured.trim() !== ''
      ? configured.trim()
      : DEFAULT_OSS_BASE_URL
  } catch {
    return DEFAULT_OSS_BASE_URL
  }
}

/** 将相对路径解析为 OSS 完整 URL；已是 http(s) 绝对地址则原样返回 */
export const resolveOssUrl = (path: string, baseUrl: string = getOssBaseUrl()): string => {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  return `${baseUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}`
}
