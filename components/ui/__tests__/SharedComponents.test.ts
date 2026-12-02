import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import StateView from '../StateView.vue'
import SurfaceCard from '../SurfaceCard.vue'
import PageHeading from '../PageHeading.vue'

const UIconMock = { template: '<span class="icon" />', props: ['name'] }
const globalStubs = { stubs: { UIcon: UIconMock } }

describe('shared UI components', () => {
  it('renders loading state with default text', () => {
    const wrapper = mount(StateView, {
      props: { state: 'loading' },
      global: globalStubs,
    })
    expect(wrapper.text()).toContain('加载中...')
    expect(wrapper.find('[data-testid="state-view"]').exists()).toBe(true)
  })

  it('renders empty state with custom title and slot content', () => {
    const wrapper = mount(StateView, {
      props: { state: 'empty', title: '暂无考试' },
      slots: { default: '<span class="slot-content">去学习</span>' },
      global: globalStubs,
    })
    expect(wrapper.text()).toContain('暂无考试')
    expect(wrapper.find('.slot-content').exists()).toBe(true)
  })

  it('emits retry from error state', async () => {
    const wrapper = mount(StateView, {
      props: { state: 'error' },
      global: globalStubs,
    })
    await wrapper.find('[data-testid="state-retry"]').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
  })

  it('renders SurfaceCard header and body with unified surface class', () => {
    const wrapper = mount(SurfaceCard, {
      props: { title: '标题', description: '说明' },
      slots: { default: '<p class="body">内容</p>' },
      global: globalStubs,
    })
    expect(wrapper.text()).toContain('标题')
    expect(wrapper.text()).toContain('说明')
    expect(wrapper.find('.body').exists()).toBe(true)
    expect(wrapper.find('[data-testid="surface-card"]').classes()).toContain('bg-white')
  })

  it('renders PageHeading title with actions slot', () => {
    const wrapper = mount(PageHeading, {
      props: { title: '考试中心', description: '参加考试' },
      slots: { actions: '<button class="action">新增</button>' },
      global: globalStubs,
    })
    expect(wrapper.text()).toContain('考试中心')
    expect(wrapper.find('.action').exists()).toBe(true)
  })
})
