import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises, VueWrapper } from '@vue/test-utils'
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs'
import PdfViewer from '../PdfViewer.vue'

// Mock UIcon component
const UIconMock = {
  template: '<span class="icon"></span>',
  props: ['name'],
}

const { destroyMock, taskDestroyMock, renderMock } = vi.hoisted(() => ({
  destroyMock: vi.fn(),
  taskDestroyMock: vi.fn(),
  renderMock: vi.fn(() => ({ promise: Promise.resolve() })),
}))

// Mock pdfjs-dist legacy build
vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn(() => ({
    promise: Promise.resolve({
      numPages: 120,
      getPage: vi.fn(() =>
        Promise.resolve({
          getViewport: vi.fn(() => ({ width: 800, height: 600 })),
          render: renderMock,
        })
      ),
      destroy: destroyMock,
    }),
    destroy: taskDestroyMock,
  })),
}))

const getDocumentMock = vi.mocked(pdfjsLib.getDocument)

describe('PdfViewer', () => {
  let wrapper: VueWrapper

  beforeEach(() => {
    destroyMock.mockClear()
    taskDestroyMock.mockClear()
    renderMock.mockClear()
    getDocumentMock.mockClear()
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1024,
    })
  })

  const createWrapper = (props = {}) => {
    return mount(PdfViewer, {
      props: {
        url: 'https://example.com/test.pdf',
        ...props,
      },
      global: {
        stubs: {
          UIcon: UIconMock,
        },
      },
    })
  }

  describe('Rendering', () => {
    it('should render component', () => {
      wrapper = createWrapper()
      expect(wrapper.exists()).toBe(true)
    })

    it('should display loading state', () => {
      wrapper = createWrapper()
      expect(wrapper.text()).toContain('文档加载中')
    })
  })

  describe('Responsive Behavior', () => {
    it('should detect mobile viewport', async () => {
      wrapper = createWrapper()
      expect(wrapper.vm.isMobile).toBe(false)

      Object.defineProperty(window, 'innerWidth', { value: 500 })
      await wrapper.vm.checkMobile()
      expect(wrapper.vm.isMobile).toBe(true)
    })
  })

  describe('Navigation Buttons', () => {
    it('should hide prev button on first page', () => {
      wrapper = createWrapper()
      expect(wrapper.vm.currentPage).toBe(1)
    })

    it('should navigate pages', async () => {
      wrapper = createWrapper()
      await flushPromises()
      expect(wrapper.vm.currentPage).toBe(1)
      await wrapper.vm.nextPage()
      expect(wrapper.vm.currentPage).toBe(2)
    })
  })

  describe('Zoom Controls', () => {
    it('should default to fit-width (100%) instead of 1.5x', () => {
      wrapper = createWrapper()
      expect(wrapper.vm.scale).toBe(1)
    })

    it('should zoom in', async () => {
      wrapper = createWrapper()
      await wrapper.vm.zoomIn()
      expect(wrapper.vm.scale).toBe(1.25)
    })

    it('should zoom out', async () => {
      wrapper = createWrapper()
      await wrapper.vm.zoomOut()
      expect(wrapper.vm.scale).toBe(0.75)
    })

    it('should not zoom in beyond max scale of 3', async () => {
      wrapper = createWrapper()
      wrapper.vm.scale = 3
      await wrapper.vm.zoomIn()
      expect(wrapper.vm.scale).toBe(3)
    })

    it('should not zoom out below min scale of 0.5', async () => {
      wrapper = createWrapper()
      wrapper.vm.scale = 0.5
      await wrapper.vm.zoomOut()
      expect(wrapper.vm.scale).toBe(0.5)
    })
  })

  describe('URL Validation', () => {
    it('should show error for empty URL', async () => {
      wrapper = createWrapper({ url: '' })
      await flushPromises()
      expect(wrapper.vm.error).toBe('文档 URL 无效')
      expect(wrapper.vm.loading).toBe(false)
    })

    it('should show error for undefined URL string', async () => {
      wrapper = createWrapper({ url: 'undefined' })
      await flushPromises()
      expect(wrapper.vm.error).toBe('文档 URL 无效')
    })

    it('should show error for null URL string', async () => {
      wrapper = createWrapper({ url: 'null' })
      await flushPromises()
      expect(wrapper.vm.error).toBe('文档 URL 无效')
    })
  })

  describe('Navigation', () => {
    it('should not go to previous page when on first page', async () => {
      wrapper = createWrapper()
      wrapper.vm.currentPage = 1
      await wrapper.vm.prevPage()
      expect(wrapper.vm.currentPage).toBe(1)
    })

    it('should not go to next page when on last page', async () => {
      wrapper = createWrapper()
      await flushPromises()
      wrapper.vm.currentPage = wrapper.vm.totalPages
      const lastPage = wrapper.vm.currentPage
      await wrapper.vm.nextPage()
      expect(wrapper.vm.currentPage).toBe(lastPage)
    })
  })

  describe('Touch Events', () => {
    it('should handle touch start', () => {
      wrapper = createWrapper()
      const touchEvent = new TouchEvent('touchstart', {
        touches: [{ clientX: 100, clientY: 200 }] as any,
      })
      wrapper.vm.onTouchStart(touchEvent)
      expect(wrapper.vm.touchStartX).toBe(100)
      expect(wrapper.vm.touchStartY).toBe(200)
    })

    it('should not flip pages while zoomed', async () => {
      wrapper = createWrapper()
      await wrapper.vm.zoomIn()
      const container = wrapper.find('.relative.overflow-auto')
      await container.trigger('touchstart', { touches: [{ clientX: 200, clientY: 100 }] })
      await container.trigger('touchend', { changedTouches: [{ clientX: 120, clientY: 100 }] })
      expect(wrapper.vm.currentPage).toBe(1)
    })

    it('should defer canvas re-render until the pinch gesture ends', async () => {
      const ctxSpy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as any)
      wrapper = createWrapper()
      await flushPromises()
      renderMock.mockClear()
      const container = wrapper.find('.relative.overflow-auto')

      await container.trigger('touchstart', {
        touches: [
          { clientX: 100, clientY: 100 },
          { clientX: 200, clientY: 100 },
        ],
      })
      await container.trigger('touchmove', {
        touches: [
          { clientX: 50, clientY: 100 },
          { clientX: 250, clientY: 100 },
        ],
      })
      expect(renderMock).not.toHaveBeenCalled()

      await container.trigger('touchend', {
        touches: [{ clientX: 150, clientY: 100 }],
        changedTouches: [{ clientX: 150, clientY: 100 }],
      })
      await flushPromises()
      expect(renderMock).toHaveBeenCalled()
      ctxSpy.mockRestore()
    })
  })

  describe('Keyboard Shortcuts', () => {
    it('should prevent Ctrl+S default behavior', () => {
      wrapper = createWrapper()
      const event = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })
      const preventSpy = vi.spyOn(event, 'preventDefault')
      wrapper.vm.handleKeydown(event)
      expect(preventSpy).toHaveBeenCalled()
    })

    it('should prevent Ctrl+P default behavior', () => {
      wrapper = createWrapper()
      const event = new KeyboardEvent('keydown', { key: 'p', ctrlKey: true, bubbles: true })
      const preventSpy = vi.spyOn(event, 'preventDefault')
      wrapper.vm.handleKeydown(event)
      expect(preventSpy).toHaveBeenCalled()
    })

    it('should prevent F12 default behavior', () => {
      wrapper = createWrapper()
      const event = new KeyboardEvent('keydown', { key: 'F12', bubbles: true })
      const preventSpy = vi.spyOn(event, 'preventDefault')
      wrapper.vm.handleKeydown(event)
      expect(preventSpy).toHaveBeenCalled()
    })

    it('should ignore arrows when another viewer owns keyboard input', async () => {
      wrapper = createWrapper({ active: false })
      await flushPromises()
      await wrapper.vm.handleKeydown({ key: 'ArrowRight' } as KeyboardEvent)
      expect(wrapper.vm.currentPage).toBe(1)
    })
  })

  describe('Mobile-friendly improvements', () => {
    it('should load pages on demand instead of downloading the whole PDF', async () => {
      wrapper = createWrapper()
      await flushPromises()
      expect(getDocumentMock).toHaveBeenCalled()
      expect(getDocumentMock.mock.calls[0][0]).toMatchObject({
        disableAutoFetch: true,
        rangeChunkSize: 65536,
      })
    })

    it('should keep only the arrow controls for page navigation', async () => {
      wrapper = createWrapper()
      await flushPromises()
      expect(wrapper.vm.totalPages).toBe(120)
      expect(wrapper.find('[data-testid="page-dot"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="prev-button"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="next-button"]').exists()).toBe(true)
    })

    it('should destroy pdf document and loading task on unmount', async () => {
      wrapper = createWrapper()
      await flushPromises()
      wrapper.unmount()
      expect(destroyMock).toHaveBeenCalled()
      expect(taskDestroyMock).toHaveBeenCalled()
    })

    it('should compute fit-width base scale from container width', async () => {
      wrapper = createWrapper()
      // 容器宽度测量发生在文档加载之前（onMounted 的 nextTick 之后）
      wrapper.vm.containerWidth = 400
      await flushPromises()
      expect(wrapper.vm.baseScale).toBeCloseTo(0.5)
      expect(wrapper.vm.renderScale).toBeCloseTo(0.5)
    })
  })
})
