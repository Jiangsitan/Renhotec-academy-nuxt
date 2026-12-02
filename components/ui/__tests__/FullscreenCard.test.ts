import { describe, it, expect, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import FullscreenCard from '../FullscreenCard.vue'

const UIconMock = {
  template: '<span class="icon"></span>',
  props: ['name'],
}

describe('FullscreenCard', () => {
  const createWrapper = (props = {}) =>
    mount(FullscreenCard, {
      props: { title: '文档内容', ...props },
      slots: { default: '<p class="slot-content">内容</p>' },
      global: {
        stubs: { UIcon: UIconMock },
      },
    })

  beforeEach(() => {
    document.body.className = ''
    document.body.style.overflow = ''
  })

  it('renders toolbar title and slot content', () => {
    const wrapper = createWrapper()
    expect(wrapper.text()).toContain('文档内容')
    expect(wrapper.find('.slot-content').exists()).toBe(true)
  })

  it('falls back to pseudo fullscreen and locks body scroll', async () => {
    // happy-dom 不实现元素级 requestFullscreen，应降级为伪全屏
    const wrapper = createWrapper()
    await wrapper.get('[data-testid="fullscreen-button"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('.fullscreen-card').classes()).toContain('app-pseudo-fullscreen')
    expect(document.body.classList.contains('app-fullscreen-lock')).toBe(true)

    await wrapper.get('[data-testid="fullscreen-button"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('.fullscreen-card').classes()).not.toContain('app-pseudo-fullscreen')
    expect(document.body.classList.contains('app-fullscreen-lock')).toBe(false)
  })

  it('exits pseudo fullscreen on Escape', async () => {
    const wrapper = createWrapper()
    await wrapper.get('[data-testid="fullscreen-button"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('.fullscreen-card').classes()).toContain('app-pseudo-fullscreen')

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()

    expect(wrapper.find('.fullscreen-card').classes()).not.toContain('app-pseudo-fullscreen')
  })

  it('clears pseudo fullscreen state on unmount', async () => {
    const wrapper = createWrapper()
    await wrapper.get('[data-testid="fullscreen-button"]').trigger('click')
    await flushPromises()

    wrapper.unmount()
    expect(document.body.classList.contains('app-fullscreen-lock')).toBe(false)
  })
})
