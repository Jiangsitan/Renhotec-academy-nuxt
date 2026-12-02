import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

export interface UseFullscreenOptions {
  /** 部分移动端（iOS Safari）只能对 video 调用原生全屏 */
  video?: Ref<HTMLVideoElement | null | undefined>
}

const getDoc = (): any => (typeof document === 'undefined' ? null : (document as any))

/**
 * 通用的全屏控制。
 *
 * 优先使用浏览器原生 Fullscreen API（桌面端、Android Chrome 等）；
 * 当元素级全屏不可用或调用失败时（iOS Safari / 微信内置浏览器等），
 * 降级为“伪全屏”：给目标元素加 app-pseudo-fullscreen，固定覆盖视口并锁定页面滚动。
 */
export const useFullscreen = (
  target: Ref<HTMLElement | null | undefined>,
  options: UseFullscreenOptions = {},
) => {
  const isFullscreen = ref(false)
  const isPseudo = ref(false)
  const doc = getDoc()
  let savedOverflow = ''
  let savedPaddingRight = ''

  const getEl = (): any => target.value || null

  const getNativeElement = () => {
    if (!doc) return null
    return doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement || null
  }

  const isNativeTarget = () => {
    const fs = getNativeElement()
    const el = getEl()
    return !!fs && !!el && (fs === el || (typeof el.contains === 'function' && el.contains(fs)))
  }

  const lockBody = () => {
    if (!doc?.body) return
    savedOverflow = doc.body.style.overflow
    savedPaddingRight = doc.body.style.paddingRight
    const gap = typeof window !== 'undefined'
      ? window.innerWidth - doc.documentElement.clientWidth
      : 0
    doc.body.style.overflow = 'hidden'
    if (gap > 0) doc.body.style.paddingRight = `${gap}px`
    doc.body.classList.add('app-fullscreen-lock')
  }

  const unlockBody = () => {
    if (!doc?.body) return
    doc.body.style.overflow = savedOverflow
    doc.body.style.paddingRight = savedPaddingRight
    doc.body.classList.remove('app-fullscreen-lock')
  }

  const startPseudo = () => {
    if (isPseudo.value) return
    isPseudo.value = true
    isFullscreen.value = true
    lockBody()
  }

  const stopPseudo = () => {
    isPseudo.value = false
    isFullscreen.value = false
    unlockBody()
  }

  const enter = async () => {
    const el = getEl()
    if (!el || isNativeTarget()) return

    for (const name of ['requestFullscreen', 'webkitRequestFullscreen', 'msRequestFullscreen']) {
      if (typeof el[name] === 'function') {
        try {
          await el[name]()
          return
        } catch {
          // 当前浏览器不支持该元素全屏，继续尝试降级方案
        }
      }
    }

    // iOS Safari：仅 video 元素支持原生全屏
    const video = options.video?.value as any
    if (video && typeof video.webkitEnterFullscreen === 'function') {
      try {
        video.webkitEnterFullscreen()
        return
      } catch {
        // fallthrough
      }
    }

    startPseudo()
  }

  const exit = async () => {
    if (isNativeTarget()) {
      for (const name of ['exitFullscreen', 'webkitExitFullscreen', 'msExitFullscreen']) {
        if (typeof doc?.[name] === 'function') {
          try {
            await doc[name]()
            return
          } catch {
            // 忽略退出失败，继续兜底
          }
        }
      }
    }
    if (isPseudo.value) stopPseudo()
  }

  const toggle = () => (isFullscreen.value ? exit() : enter())

  const onFullscreenChange = () => {
    if (isNativeTarget()) {
      if (isPseudo.value) {
        isPseudo.value = false
        unlockBody()
      }
      isFullscreen.value = true
      return
    }
    if (!isPseudo.value) isFullscreen.value = false
  }

  const onKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && isPseudo.value) {
      e.preventDefault()
      stopPseudo()
    }
  }

  onMounted(() => {
    doc?.addEventListener('fullscreenchange', onFullscreenChange)
    doc?.addEventListener('webkitfullscreenchange', onFullscreenChange)
    doc?.addEventListener('MSFullscreenChange', onFullscreenChange)
    window.addEventListener('keydown', onKeydown)
  })

  onBeforeUnmount(() => {
    doc?.removeEventListener('fullscreenchange', onFullscreenChange)
    doc?.removeEventListener('webkitfullscreenchange', onFullscreenChange)
    doc?.removeEventListener('MSFullscreenChange', onFullscreenChange)
    window.removeEventListener('keydown', onKeydown)
    if (isPseudo.value) {
      isPseudo.value = false
      isFullscreen.value = false
      unlockBody()
    }
  })

  return { isFullscreen, isPseudo, toggle, enter, exit }
}
