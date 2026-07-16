# 大橘工具站 · 开发文档

> 静态网页工具站，聚合各类实用小工具。

## 一、技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| Vite | ^8.1.1 | 构建工具 |
| Vue 3 | ^3.5.39 | UI 框架（`<script setup>` + Composition API） |
| TypeScript | ~6.0.2 | 类型安全 |
| Vue Router 4 | ^4.6.4 | 路由（根据工具注册自动生成） |
| VueUse | ^14.3.0 | 组合式工具库（`useColorMode`、`useClipboard` 等） |
| Tailwind CSS v3 | ^3.4.19 | 原子化 CSS（主题色映射到 CSS 变量） |
| lucide-vue-next | ^0.577.0 | 图标库（Vue 3 组件，统一图标风格） |
| markdown-it | ^14.3.0 | Markdown 解析（md2img 用，含 mark / obsidian-callouts 插件） |
| highlight.js | ^11.11.1 | 代码语法高亮（md2img 用） |
| html-to-image | ^1.11.13 | DOM 转 PNG（md2img / browser-header 用） |
| JSZip | ^3.10.1 | 批量打包下载 ZIP（md2img 用） |

## 二、项目结构

```
src/
├── components/
│   └── common/                 # 通用组件
│       ├── AppHeader.vue       # 统一页头（导航栏 + 标题 + 描述，支持 props/slots 扩展）
│       ├── BaseLayout.vue      # 基础布局（透传 props 和 slots 给 AppHeader）
│       ├── ThemeToggle.vue     # 明暗主题切换（lucide Sun/Moon 图标）
│       └── ToolCard.vue        # 工具卡片（lucide ArrowRight 图标）
├── composables/
│   └── useLocalStorage.ts      # 通用存储 composable（useLocalStorage / useMultiLocalStorage）
├── data/
│   ├── tools.ts                # 工具注册表（路由据此自动生成）
│   ├── gradients.ts            # 渐变预设（31 种精选 + randomGradient()）
│   └── catQuotes.ts            # 猫猫语录（200 条 + randomCatQuote()）
├── router/
│   └── index.ts                # 路由配置
├── styles/
│   ├── main.css                # 全局入口
│   └── theme.css               # 主题变量（亮色 + 暗色）
├── tools/                      # 工具实现（每个工具一个目录）
│   ├── browser-header/         # 浏览器头截图生成器
│   │   ├── index.vue           # UI 组件
│   │   └── logic.ts            # 核心逻辑（DOM 渲染 + html-to-image 捕获 + 批量处理）
│   ├── md2img/                 # Markdown 转小红书图片
│   │   ├── index.vue           # UI 组件（设置面板 + 缩略图预览 + 流式渲染）
│   │   ├── logic.ts            # 核心逻辑（块级 PNG + 像素扫描分页 + Canvas 合成）
│   │   └── themes.ts           # 主题系统（3 套主题变量 + 共用样式 + callout + hljs）
│   └── obsidian-file-tree/     # Obsidian 文件树定制器
│       ├── index.vue           # UI 组件（表单/文本双模式）
│       └── logic.ts            # 核心逻辑（规则解析、CSS 生成、彩虹功能）
├── types/
│   └── tool.ts                 # 工具元数据类型
├── utils/
│   └── storage.ts              # StorageManager 底层工具类
├── views/
│   ├── Home.vue                # 入口页（分组展示工具卡片）
│   └── ToolNotFound.vue        # 404 页
├── App.vue
└── main.ts
```

## 三、设计规范

所有设计 token 定义在 [src/styles/theme.css](file:///f:/WorkSpace/ForAI/静态工具站/src/styles/theme.css)，使用 CSS 变量实现明暗主题切换。

### 3.1 色彩系统

#### 基础色

| 变量 | 亮色 | 暗色 | 用途 |
|------|------|------|------|
| `--color-bg` | `#ffffff` | `#18181b` | 主背景 |
| `--color-bg-soft` | `#fafaf9` | `#27272a` | 卡片/输入框背景 |
| `--color-bg-deep` | `#f4f4f5` | `#18181b` | 代码块/输出区深背景 |
| `--color-bg-dark` | `#18181b` | `#0a0a0b` | 深色锚点（导航栏） |
| `--color-fg` | `#18181b` | `#fafafa` | 主文字 |
| `--color-fg-soft` | `#71717a` | `#a1a1aa` | 次文字/占位符 |
| `--color-fg-on-dark` | `#fafafa` | `#fafafa` | 深色背景上的文字 |
| `--color-fg-on-dark-soft` | `#a1a1aa` | `#71717a` | 深色背景上的次文字 |
| `--color-border` | `#e4e4e7` | `#3f3f46` | 边框 |
| `--color-border-dark` | `#3f3f46` | `#27272a` | 深色背景上的边框 |

#### 主色与功能色

| 变量 | 亮色 | 暗色 | 用途 |
|------|------|------|------|
| `--color-primary` | `#f97316` | `#fb923c` | 主色（橘） |
| `--color-primary-soft` | `#fed7aa` | `rgba(251,146,60,0.15)` | 主色浅背景 |
| `--color-primary-hover` | `#ea580c` | `#fdba74` | 主色 hover |
| `--color-on-primary` | `#ffffff` | `#18181b` | 主色按钮上的文字色 |
| `--gradient-primary` | `linear-gradient(135deg, #f97316, #ea580c)` | `linear-gradient(135deg, #fb923c, #f97316)` | 主色渐变 |
| `--color-danger` | `#ef4444` | `#f87171` | 危险色（删除/隐藏） |
| `--color-danger-soft` | `rgba(239,68,68,0.1)` | `rgba(248,113,113,0.15)` | 危险色浅背景 |

#### 分组强调色

每个分组对应一组强调色（主色 + 浅背景），定义在 [src/types/tool.ts](file:///f:/WorkSpace/ForAI/静态工具站/src/types/tool.ts) 的 `groupColorMap`。

| 分组 | 变量名 | 亮色 | 暗色 |
|------|--------|------|------|
| 文本处理 | `--color-group-text` | `#3b82f6` 蓝 | `#60a5fa` |
| 格式转换 | `--color-group-convert` | `#10b981` 绿 | `#34d399` |
| 编码解码 | `--color-group-code` | `#8b5cf6` 紫 | `#a78bfa` |
| 计算工具 | `--color-group-calc` | `#f59e0b` 琥珀 | `#fbbf24` |
| 开发者 | `--color-group-dev` | `#06b6d4` 青 | `#22d3ee` |
| Obsidian | `--color-group-obsidian` | `#a855f7` 紫罗兰 | `#c084fc` |

新增分组时需要在 `groupColorMap` 中添加配色映射，并在 `theme.css` 中定义对应的 CSS 变量。

### 3.2 间距系统（4px 基准）

| 变量 | 值 | 典型用途 |
|------|----|----------|
| `--space-1` | 4px | 紧凑间距（图标与文字） |
| `--space-2` | 8px | 输入框内边距、小元素间距 |
| `--space-3` | 12px | 卡片内边距、列表项间距 |
| `--space-4` | 16px | 区块内边距、表单字段间距 |
| `--space-5` | 20px | 中等区块间距 |
| `--space-6` | 24px | 区块间统一间距 |
| `--space-8` | 32px | 页面级间距、大区块分隔 |

### 3.3 圆角系统

| 变量 | 值 | 用途 |
|------|----|------|
| `--radius-card` | 16px | 卡片（ToolCard） |
| `--radius-btn` | 8px | 按钮、输入区、外层容器 |
| `--radius-sm` | 4px | 内部小元素（输入框、代码块） |

### 3.4 字号系统

| 变量 | 值 | 用途 |
|------|----|------|
| `--text-xs` | 12px | 代码、小字 |
| `--text-sm` | 13px | 次正文 |
| `--text-base` | 14px | 正文（body 默认） |
| `--text-lg` | 16px | 描述、子标题 |
| `--text-xl` | 18px | 区块标题 |
| `--text-2xl` | 28px | 工具页标题 |
| `--text-3xl` | 36px | 首页标题 |

### 3.5 阴影系统

| 变量 | 亮色 | 暗色 | 用途 |
|------|------|------|------|
| `--shadow-sm` | `0 1px 2px 0 rgba(0,0,0,0.05)` | `0 1px 2px 0 rgba(0,0,0,0.3)` | 卡片默认阴影 |
| `--shadow-md` | `0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1)` | `0 4px 6px -1px rgba(0,0,0,0.4), 0 2px 4px -2px rgba(0,0,0,0.4)` | 卡片 hover、输出区 |
| `--shadow-lg` | `0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -4px rgba(0,0,0,0.1)` | `0 10px 15px -3px rgba(0,0,0,0.5), 0 4px 6px -4px rgba(0,0,0,0.5)` | 卡片 hover 强调 |
| `--shadow-primary` | `0 8px 24px -8px rgba(249,115,22,0.3)` | `0 8px 24px -8px rgba(251,146,60,0.4)` | 主色元素阴影（banner） |

### 3.6 字体

- 正文字体：`system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`
- 代码字体变量：`--font-mono: ui-monospace, 'SF Mono', Consolas, 'Cascadia Code', monospace`

### 3.7 装饰元素

| 变量 | 用途 |
|------|------|
| `--grid-pattern` | 网格背景纹理（Hero 区、banner 装饰） |
| `--grid-size` | 网格尺寸（24px） |

### 3.8 极客风格细节

- **终端提示符 `>`**：导航栏标题前，等宽字体，主色
- **注释符 `//`**：副标题前，等宽字体，主色
- **等宽字体统计**：首页 Hero 区显示 `N tools · N groups · v1.0`
- **终端三色圆点**：所有代码/输出区顶部（红黄绿）
- **彩色状态点**：分组标题前的竖条，使用分组色
- **网格背景纹理**：Hero 区、工具页 banner 内部

## 四、新增工具指南

### 4.1 创建工具组件

在 `src/tools/` 下新建目录，至少包含 `index.vue`：

```
src/tools/my-tool/
├── index.vue      # 工具 UI 组件
└── logic.ts       # （可选）核心逻辑，便于测试和复用
```

### 4.2 工具组件模板

```vue
<script setup lang="ts">
import BaseLayout from '@/components/common/BaseLayout.vue'
</script>

<template>
  <BaseLayout>
    <div class="my-tool">
      <h1 class="tool-title">🛠️ 我的工具</h1>
      <p class="tool-desc">一句话描述</p>
      <!-- 工具内容 -->
    </div>
  </BaseLayout>
</template>

<style scoped>
.my-tool {
  max-width: 800px;  /* 根据工具复杂度调整：640px（简单）/ 800px（复杂） */
}

.tool-title {
  font-size: var(--text-2xl);
  font-weight: 700;
  color: var(--color-fg);
  margin: 0 0 var(--space-3);
}

.tool-desc {
  font-size: var(--text-lg);
  color: var(--color-fg-soft);
  margin: 0 0 var(--space-6);
}
</style>
```

### 4.3 注册工具

在 [src/data/tools.ts](file:///f:/WorkSpace/ForAI/静态工具站/src/data/tools.ts) 添加一条记录：

```typescript
{
  id: 'my-tool',                    // 唯一标识，同时作为路由路径
  name: '我的工具',
  description: '一句话介绍',
  icon: '🛠️',                       // emoji 图标
  group: '文本处理',                 // 分组（见 ToolGroup 类型）
  keywords: ['关键词1', '关键词2'],   // 搜索用
  entry: () => import('@/tools/my-tool/index.vue'),
},
```

路由会自动生成，访问路径为 `/my-tool`。

### 4.4 新增分组

如需新增分组，编辑 [src/types/tool.ts](file:///f:/WorkSpace/ForAI/静态工具站/src/types/tool.ts) 的 `ToolGroup` 联合类型：

```typescript
export type ToolGroup = '文本处理' | '格式转换' | '编码解码' | '计算工具' | '开发者' | '新分组'
```

## 五、组件规范

### 5.1 BaseLayout

所有页面必须使用 `BaseLayout` 包裹，它透传 `title`/`description` props 和 `hero`/`hero-extra` slots 给 `AppHeader` 组件，提供统一的页头（导航栏 + 标题 + 描述）和内容容器。

```vue
<BaseLayout title="🛠️ 工具标题" description="一句话描述">
  <template #hero-extra>
    <!-- 可选：标题区额外内容（如统计条） -->
  </template>
  <!-- 主体内容 -->
</BaseLayout>
```

- 内容区 `max-width: 1200px`，工具页可内部收窄到 640~800px
- `AppHeader` 组件整合了顶部导航栏、页面标题、描述，支持随机渐变背景和猫猫语录 hover 效果

### 5.2 样式规范

- **必须使用 CSS 变量**，禁止硬编码颜色/间距/圆角/字号
- **圆角层级**：外层容器 `--radius-btn`，内部小元素 `--radius-sm`
- **背景层级**：主背景 `--color-bg` → 卡片 `--color-bg-soft` → 代码区 `--color-bg-deep`
- **交互元素必须添加 `focus-visible` 样式**，保证键盘可访问性
- **过渡统一**：`transition: all 0.2s ease` 或具体属性

### 5.3 文件头规范

每个 `.ts`/`.vue` 文件头部必须包含标准化注释：

```typescript
/**
 * @FilePath: /src/路径/文件名
 * @Description: 简要描述
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
```

## 六、主题系统

### 6.1 实现方式

- 使用 CSS 变量定义所有色彩/间距/圆角等 token
- VueUse `useColorMode` 在 `<html>` 上切换 `.dark` 类
- Tailwind 主题色映射到 CSS 变量，Tailwind 类名无需随主题改变

### 6.2 切换逻辑

- `ThemeToggle` 组件调用 `useColorMode()`，自动持久化到 `localStorage`
- 支持三种模式：`light` / `dark` / `auto`（跟随系统）

### 6.3 暗色模式适配要点

- 所有颜色必须使用 CSS 变量，禁止硬编码
- `--color-on-primary` 在暗色模式下自动反转为深色文字

## 七、路由机制

路由在 [src/router/index.ts](file:///f:/WorkSpace/ForAI/静态工具站/src/router/index.ts) 中根据 `tools.ts` 自动生成：

```typescript
// 入口页
{ path: '/', component: () => import('@/views/Home.vue') }

// 工具页（自动生成）
...tools.map(tool => ({
  path: `/${tool.id}`,
  component: tool.entry,
  meta: { tool },
}))

// 404 兜底
{ path: '/:pathMatch(.*)*', component: () => import('@/views/ToolNotFound.vue') }
```

## 八、构建命令

```bash
npm run dev      # 启动开发服务器（http://localhost:5173）
npm run build    # 类型检查 + 构建（tsc && vite build）
npm run preview  # 预览构建产物
```

## 九、GitHub Pages 自动部署

### 9.1 工作流配置

项目已配置 GitHub Actions 自动部署，推送到 `main` 分支时触发：

- 工作流文件：[.github/workflows/deploy.yml](file:///f:/WorkSpace/ForAI/静态工具站/.github/workflows/deploy.yml)
- 使用 `peaceiris/actions-gh-pages@v4` 将 `dist` 目录部署到 `gh-pages` 分支
- 自定义域名：`tools.zji.me`（通过 CNAME 文件配置）

### 9.2 环境变量

| 变量 | 默认值 | 用途 |
|------|--------|------|
| `VITE_BASE_URL` | `/` | 应用基础路径，用于 Vite 和 Vue Router |

### 9.3 首次部署步骤

1. 在 GitHub 仓库设置中，启用 **GitHub Pages**，选择 `gh-pages` 分支
2. 在仓库设置 → **Pages** → **Custom domain** 中设置 `tools.zji.me`
3. 推送代码到 `main` 分支，自动触发部署

### 9.4 本地构建测试

如需测试生产环境构建：

```bash
VITE_BASE_URL=/ npm run build
npm run preview
```

## 十、Obsidian 文件树定制器

Obsidian 文件树定制器是一个 CSS Snippet 生成工具，支持自定义图标、隐藏规则、SVG 图标和彩虹着色。核心逻辑在 [src/tools/obsidian-file-tree/logic.ts](file:///f:/WorkSpace/ForAI/静态工具站/src/tools/obsidian-file-tree/logic.ts)，UI 在 [index.vue](file:///f:/WorkSpace/ForAI/静态工具站/src/tools/obsidian-file-tree/index.vue)。

### 10.1 规则类型

| 类型 | 前缀 | 用途 |
|------|------|------|
| 图标规则 | `+` | 为文件夹/文件设置 emoji 或 SVG 图标 |
| 隐藏规则 | `-` | 隐藏指定路径的文件夹/文件 |
| 彩虹规则 | `=` | 为同级元素循环着色（背景/文字/边框） |

### 10.2 特殊路径语法

使用 `[[[...]]]` 三重方括号匹配通用类型，无需具体路径：

| 语法 | 含义 |
|------|------|
| `[[[folder:open]]]` | 打开的文件夹 |
| `[[[folder:close]]]` | 关闭的文件夹 |
| `[[[file]]]` | 所有文件 |
| `[[[file:jpg\|png]]]` | 指定后缀的文件（竖线分隔） |

### 10.3 SVG 图标

SVG 图标使用 CSS `mask` 技术着色，支持全局默认设定和单条规则覆盖：

- 共用属性集中定义一次（绝对定位、宽高、mask 属性）
- 单条规则只输出差异属性（`--filetree-icon-svg` 必需，`--filetree-icon-size`/`--filetree-icon-color` 可选）
- CSS 变量使用 `--filetree-icon-*` 前缀避免冲突
- SVG data URI 编码：`#`→`%23`，双引号→单引号→`%27`，压缩空白

### 10.4 彩虹模式

为同级文件夹/文件循环着色，支持三种颜色模式和四种范围。

**颜色模式：**

| 模式 | 实现方式 |
|------|----------|
| 背景色（默认） | `::after` 伪元素 + `inset: 0` + `z-index: -1` |
| 文字色 | 设置 `color` 和 `--filetree-icon-color` |
| 边框 | `::after` 伪元素设置 `border-color`，支持各方向独立配置 |

**文本规则格式：**

```
= [folder:|file:][text|border_symbols] colors[/N][/opacity]
```

- `folder:` / `file:` — 指定范围（省略则共用池）
- `text` — 文字模式；`<` `>` `=` `_` 组合 — 边框模式（省略则背景模式）
- `colors` — 竖线分隔的 hex 颜色列表
- `/N` — 从渐变等距提取 N 个颜色（整数 ≥ 2）
- `/0.x` — 透明度（小数 0~1），与 `/N` 顺序任意

**边框符号：**

| 符号 | 含义 |
|------|------|
| `<` | 左边框普通(2px) |
| `<<` | 左边框加粗(4px) |
| `>` | 右边框普通 |
| `>>` | 右边框加粗 |
| `=` | 上下边框都有 |
| `_` | 仅下边框 |

**CSS 生成原则：**

- 先通用属性（变量默认值 + 基础样式），再特定选择器（彩虹颜色变量）
- 颜色统一使用 `--nav-rainbow-color` 变量
- 使用 `:nth-child(an+b of S)` 选择器（CSS Level 4，Obsidian 1.4+ 支持）
- 文件夹和文件独立循环

### 10.5 下载文件名

生成的 CSS 文件统一命名为 `DMS-filetree-snippet.css`。

## 十一、路径别名

- `@` → `src/`（在 vite.config.ts 和 tsconfig.json 中同步配置）
- 使用 `@/components/...`、`@/tools/...` 等绝对路径导入

## 十二、通用存储框架

项目提供两层通用存储框架，支持多工具复用：底层工具类 `StorageManager` 和 Vue composable `useLocalStorage`。

### 12.1 目录结构

```
src/
├── utils/
│   └── storage.ts          # StorageManager 底层工具类
└── composables/
    └── useLocalStorage.ts  # Vue composable，自动存储响应式数据
```

### 12.2 StorageManager（底层工具类）

[src/utils/storage.ts](file:///f:/WorkSpace/ForAI/静态工具站/src/utils/storage.ts) 提供基础存储能力：

| 特性 | 说明 |
|------|------|
| 命名空间 | 不同工具使用不同命名空间，数据互不干扰 |
| 过期时间 | 支持 `expiresIn` 设置过期毫秒数，自动清理 |
| 版本控制 | `version` 属性，新版本不兼容旧版本时自动丢弃旧数据 |
| 数据校验 | `validator` 函数，加载时校验数据有效性 |
| 安全降级 | localStorage 不可用时自动降级到默认值 |

**使用示例：**

```typescript
import { createStorage } from '@/utils/storage'

const storage = createStorage({
  namespace: 'my-tool',
  key: 'settings',
  version: '1.0.0',
  defaultValue: { theme: 'dark' },
  validator: (data) => typeof data.theme === 'string',
})

storage.set({ theme: 'light' })
const settings = storage.get()
storage.remove()
```

### 12.3 useLocalStorage（Vue Composable）

[src/composables/useLocalStorage.ts](file:///f:/WorkSpace/ForAI/静态工具站/src/composables/useLocalStorage.ts) 为 Vue 组件提供响应式存储能力：

- **自动加载**：组件挂载时从 localStorage 加载数据
- **自动保存**：响应式数据变化时自动保存到 localStorage
- **深监听**：支持对象/数组的深度监听

**使用示例（单数据）：**

```typescript
import { useLocalStorage } from '@/composables/useLocalStorage'

const config = useLocalStorage({
  namespace: 'my-tool',
  key: 'config',
  version: '1.0.0',
  defaultValue: { enabled: true },
})

// config 是响应式 ref，直接操作即可自动保存
config.value.enabled = false
```

**使用示例（多数据）：**

```typescript
import { useMultiLocalStorage } from '@/composables/useLocalStorage'

const { settings, history, favorites } = useMultiLocalStorage(
  'my-tool',
  {
    settings: { defaultValue: { theme: 'dark' }, version: '1.0.0' },
    history: { defaultValue: [], expiresIn: 7 * 24 * 60 * 60 * 1000 },
    favorites: { defaultValue: [], validator: (data) => Array.isArray(data) },
  }
)
```

### 12.4 数据清理

| 函数 | 用途 |
|------|------|
| `cleanupNamespace(namespace)` | 清理指定命名空间的所有过期数据 |
| `cleanupAllExpired()` | 清理所有命名空间的过期数据（建议应用启动时调用） |

### 12.5 在 Obsidian 文件树定制器中的应用

文本规则自动保存到 localStorage，键名为 `obsidian-file-tree:rules`，包含所有规则（图标、SVG、隐藏、彩虹）的完整文本，刷新页面后自动恢复。

## 十三、代码规范

- **TypeScript 优先**：所有逻辑文件使用 `.ts`，组件使用 `<script setup lang="ts">`
- **类型导入**：使用 `import type { ... }` 导入类型
- **响应式**：使用 `ref`/`computed`/`watch`，避免手动触发更新
- **注释**：中文注释，复杂逻辑需逐行说明
- **文件组织**：长文件使用 `#region`/`#endregion` 划分功能区域
