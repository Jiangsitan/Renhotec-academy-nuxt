# 前端 UI 规范

本项目的 UI 以 **Nuxt UI 2** 为设计系统基线，所有自定义界面必须遵循以下约定。

## 1. 基础 token

颜色、间距、状态文案统一定义在 `utils/ui.ts`：

- `UI_CLASSES.surface`：统一卡片表面 `bg-white rounded-xl border border-gray-200`
- `UI_CLASSES.title`：统一页面标题
- `UI_CLASSES.state` / `stateIcon` / `stateAction`：统一状态区
- `UI_TEXT`：加载 / 空 / 错误 / 重试文案
- `UI_BREAKPOINT`：响应式断点（mobile 768、tablet 1024）

**禁止**在业务模板中散落重复的卡片/状态 class 字符串或状态中文文案。

## 2. 共享组件

| 组件 | 用途 |
|---|---|
| `StateView` | 加载 / 空态 / 错误态，统一图标、文案、重试按钮 |
| `SurfaceCard` | 统一卡片容器，支持 header/actions/footer 插槽 |
| `PageHeading` | 统一页面标题、描述、面包屑和右侧操作区 |

新增页面应先复用上述组件，再考虑写局部样式。

## 3. 响应式与移动端

- 断点：< 768px 手机、768–1024px 平板、>= 1024px 桌面
- 高度使用 `dvh`（如 `calc(100dvh - 220px)`），不用 `vh`
- 所有可点击元素命中区 >= 44×44px
- 弹窗移动端近全屏：`w-full sm:max-w-4xl`、`max-h-[92dvh]`
- 触摸手势统一 `touch-action: pan-y`（未放大）/ `pan-x pan-y`（放大后）

## 4. 状态与交互

- 加载、空、错误三态必须覆盖；错误态提供重试
- 缩放/手势逻辑集中在 viewer 组件内部，页面不重复实现
- 弹窗与正文同时存在查看器时，通过 `active` prop 保证只有一个响应键盘

## 5. 代码组织

- 纯展示、无业务状态的组件放 `components/ui/`
- 业务组件放 `components/course/`、`components/exam/` 等领域目录
- 文案常量放 `utils/ui.ts`，领域常量放对应 `utils/*.ts`，不写裸字符串
