/**
 * @FilePath: /src/tools/md2img/themes.ts
 * @Description: md2img 主题系统（3 套主题变量 + 共用样式 + callout 13 色 + hljs 语法高亮 + 画布合成颜色）
 * @Author: 大橘
 * @Date: 2026-07-16
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-16
 */

// #region 主题类型与列表
/** 主题标识 */
export type ThemeName = 'default' | 'dark' | 'xhs-notion'

/** 主题选项（供下拉选择） */
export const THEME_OPTIONS: { value: ThemeName; label: string }[] = [
  { value: 'xhs-notion', label: '小红书 Notion（推荐）' },
  { value: 'default', label: '暖红纸感' },
  { value: 'dark', label: '暗夜墨蓝' },
]
// #endregion

// #region 画布合成所需颜色（页脚、背景、分割线）
/** 每个主题在 Canvas 合成阶段所需的颜色集 */
export interface ThemeMeta {
  bg: string       // 画布背景色
  text: string     // 页脚普通文字色
  accent: string   // 页脚强调色（"作者"、页码）
  border: string   // 页脚分割线色
}

export const THEME_META: Record<ThemeName, ThemeMeta> = {
  default: {
    bg: '#FFFFFF',
    text: '#999999',
    accent: '#B5341A',
    border: '#E0DDD7',
  },
  dark: {
    bg: '#1E1E2E',
    text: '#6C7086',
    accent: '#89B4FA',
    border: '#313244',
  },
  'xhs-notion': {
    bg: '#FAFAF7',
    text: '#999999',
    accent: '#4A6FA5',
    border: '#E0DCD3',
  },
}
// #endregion

// #region 主题变量定义（每个主题的 :root 变量）
/**
 * 主题变量原始字符串（用于 buildThemeCSS 注入 <style> 标签，供分页测量阶段使用）
 * 注意：html-to-image 序列化 DOM 时，getComputedStyle().cssText 不含 CSS 自定义属性，
 * 因此捕获阶段需通过 applyThemeInlineVars() 将变量作为内联样式应用
 */
const THEME_VARS: Record<ThemeName, string> = {
  default: `
  --accent: #B5341A;
  --accent-soft: #D97456;
  --ink: #2D2D2D;
  --ink-light: #5A5A5A;
  --bg: #FFFFFF;
  --bg-card: #F5F1EC;
  --bg-code: #282C34;
  --border: #E0DDD7;
  --highlight: #FFEB3B;
  `,
  dark: `
  --accent: #89B4FA;
  --accent-soft: #B4BEFE;
  --ink: #D4D4D4;
  --ink-light: #A0A0A0;
  --bg: #1E1E2E;
  --bg-card: #27272A;
  --bg-code: #11111B;
  --border: #313244;
  --highlight: rgba(249, 226, 175, 0.35);
  `,
  'xhs-notion': `
  --accent: #4A6FA5;
  --accent-soft: #7B9BC7;
  --ink: #2C2C2C;
  --ink-light: #5A5A5A;
  --bg: #FAFAF7;
  --bg-card: #F2EFE9;
  --bg-code: #1E1E2E;
  --border: #E0DCD3;
  --highlight: #F5E6CA;
  `,
}

/**
 * 将主题变量字符串解析为键值对（供内联样式使用）
 * 例："\n  --accent: #B5341A;\n  --ink: #2D2D2D;\n  "
 *   → { '--accent': '#B5341A', '--ink': '#2D2D2D' }
 */
function parseThemeVars(varsString: string): Record<string, string> {
  const result: Record<string, string> = {}
  // 匹配 `--name: value;` 格式
  const reg = /(--[\w-]+)\s*:\s*([^;]+)\s*;/g
  let match: RegExpExecArray | null
  while ((match = reg.exec(varsString)) !== null) {
    result[match[1]] = match[2].trim()
  }
  return result
}

/** 解析后的主题变量键值对（供 buildThemeCSS 预解析 var() 使用） */
const THEME_VARS_INLINE: Record<ThemeName, Record<string, string>> = {
  default: parseThemeVars(THEME_VARS.default),
  dark: parseThemeVars(THEME_VARS.dark),
  'xhs-notion': parseThemeVars(THEME_VARS['xhs-notion']),
}
// #endregion

// #region 共用样式（内容根、标题、段落、列表、代码、表格、callout、hljs 等）
/**
 * 内容区域共用样式
 * 使用 .md2img-root 类选择器（而非 body），确保 html-to-image 能正确应用样式
 * 所有字号通过 calc() 从 --font-size 派生，切换每行字数时自动等比缩放
 */
const SHARED_CSS = `
.md2img-root {
  font-family: "Noto Sans SC", "PingFang SC", "Microsoft YaHei",
               "Noto Color Emoji", sans-serif;
  font-size: var(--font-size);
  line-height: 1.9;
  color: var(--ink);
  background: var(--bg);
  margin: 0;
  padding: 0;
}

.md2img-root h1 {
  font-size: calc(var(--font-size) * 1.75);
  font-weight: 800;
  text-align: center;
  margin: 24px 0 32px;
  padding-bottom: 20px;
  border-bottom: 2px solid var(--border);
}
.md2img-root h1::after {
  content: ""; display: block; width: 48px; height: 3px;
  background: var(--accent); border-radius: 2px; margin: 16px auto 0;
}

.md2img-root h2 {
  font-size: calc(var(--font-size) * 1.35);
  font-weight: 700;
  color: var(--accent);
  margin: 40px 0 16px;
  padding-left: 14px;
  border-left: 4px solid var(--accent);
  break-before: var(--break-mode);
  break-after: avoid;
}

.md2img-root h3 {
  font-size: calc(var(--font-size) * 1.12);
  font-weight: 600;
  color: var(--ink-light);
  margin: 24px 0 8px;
  padding-left: 10px;
  border-left: 3px solid var(--accent-soft);
  break-after: avoid;
}

.md2img-root h4, .md2img-root h5, .md2img-root h6 {
  font-size: calc(var(--font-size) * 1.0);
  font-weight: 600;
  color: var(--ink);
  margin: 16px 0 8px;
  break-after: avoid;
}

.md2img-root p { margin: 12px 0; text-align: justify; break-inside: avoid; }

.md2img-root ul, .md2img-root ol { margin: 12px 0; padding-left: 32px; }
.md2img-root li { margin: 8px 0; line-height: 1.8; break-inside: avoid; }

.md2img-root a {
  color: var(--accent);
  text-decoration: none;
  border-bottom: 1px solid currentColor;
}

.md2img-root img { max-width: 100%; height: auto; }

.md2img-root hr {
  border: none;
  border-top: 2px solid var(--border);
  margin: 24px 0;
}

/* 行内代码 */
.md2img-root code {
  font-family: "JetBrains Mono", "Fira Code", ui-monospace, monospace;
  font-size: calc(var(--font-size) * 0.82);
  background: var(--bg-card);
  color: var(--accent);
  padding: 2px 6px;
  border-radius: 4px;
}

/* 代码块容器 */
.md2img-root pre {
  background: var(--bg-code);
  border-radius: 8px;
  padding: 20px 24px;
  margin: 16px 0;
  overflow-x: auto;
  break-inside: avoid;
  line-height: 1.65;
}
.md2img-root pre code {
  background: transparent;
  color: #CDD6F4;
  font-size: calc(var(--font-size) * 0.76);
  padding: 0;
}

/* 表格 */
.md2img-root table {
  width: 100%;
  border-collapse: collapse;
  margin: 16px 0;
  font-size: calc(var(--font-size) * 0.88);
  break-inside: avoid;
}
.md2img-root th, .md2img-root td { border-bottom: 1px solid var(--border); padding: 10px 14px; text-align: left; }
.md2img-root th { background: var(--bg-card); color: var(--accent); font-weight: 700; }

/* 高亮标记 ==文字== */
.md2img-root mark {
  background: linear-gradient(180deg, transparent 55%, var(--highlight) 55%);
  padding: 0 3px;
  font-weight: 600;
  color: inherit;
}

/* 引用块（非 callout） */
.md2img-root blockquote:not(.callout) {
  border-left: 3px solid var(--accent-soft);
  margin: 16px 0;
  padding: 12px 20px;
  background: var(--bg-card);
  color: var(--ink-light);
  border-radius: 0 6px 6px 0;
  font-style: italic;
  break-inside: avoid;
}
.md2img-root blockquote:not(.callout) p { margin: 6px 0; }
`
// #endregion

// #region Callout 13 种类型配色（Obsidian 风格提示框）
/** Callout 类型配色，--callout-color 为 RGB 三元组 */
const CALLOUT_CSS = `
.md2img-root .callout {
  --callout-color: 74, 111, 165;
  margin: 18px 0;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid rgba(var(--callout-color), 0.15);
  background: rgba(var(--callout-color), 0.04);
  break-inside: avoid;
}
.md2img-root .callout-title {
  padding: 10px 16px;
  font-weight: 700;
  color: rgb(var(--callout-color));
  background: rgba(var(--callout-color), 0.08);
  display: flex;
  align-items: center;
  gap: 8px;
}
.md2img-root .callout-title-icon svg {
  width: calc(var(--font-size) * 0.8);
  height: calc(var(--font-size) * 0.8);
}
.md2img-root .callout-title-inner { font-size: calc(var(--font-size) * 1.0); }
.md2img-root .callout-content {
  padding: 10px 16px 14px;
  line-height: 1.8;
}
.md2img-root .callout-content p { margin: 8px 0; }

/* 13 种 callout 类型配色 */
.md2img-root .callout[data-callout="note"]     { --callout-color: 74, 111, 165; }
.md2img-root .callout[data-callout="tip"]       { --callout-color: 106, 153, 114; }
.md2img-root .callout[data-callout="warning"]   { --callout-color: 193, 134, 95; }
.md2img-root .callout[data-callout="danger"]    { --callout-color: 165, 95, 95; }
.md2img-root .callout[data-callout="quote"]     { --callout-color: 138, 138, 138; }
.md2img-root .callout[data-callout="abstract"]  { --callout-color: 123, 155, 199; }
.md2img-root .callout[data-callout="info"]      { --callout-color: 90, 154, 173; }
.md2img-root .callout[data-callout="todo"]      { --callout-color: 74, 111, 165; }
.md2img-root .callout[data-callout="success"]   { --callout-color: 106, 153, 114; }
.md2img-root .callout[data-callout="question"]  { --callout-color: 188, 153, 74; }
.md2img-root .callout[data-callout="failure"]   { --callout-color: 165, 95, 95; }
.md2img-root .callout[data-callout="bug"]       { --callout-color: 165, 95, 95; }
.md2img-root .callout[data-callout="example"]   { --callout-color: 130, 110, 165; }
`
// #endregion

// #region highlight.js 语法高亮配色（Catppuccin Mocha）
const HLJS_CSS = `
.md2img-root .hljs { color: #CDD6F4; background: transparent; }
.md2img-root .hljs-keyword, .md2img-root .hljs-built_in, .md2img-root .hljs-type    { color: #CBA6F7; }   /* 紫色 */
.md2img-root .hljs-string, .md2img-root .hljs-attr                              { color: #A6E3A1; }   /* 绿色 */
.md2img-root .hljs-number, .md2img-root .hljs-literal                           { color: #FAB387; }   /* 橙色 */
.md2img-root .hljs-comment                                 { color: #6C7086; font-style: italic; } /* 灰色 */
.md2img-root .hljs-function .hljs-title, .md2img-root .hljs-title.function_ { color: #89B4FA; } /* 蓝色 */
.md2img-root .hljs-title.class_                             { color: #F9E2AF; }   /* 黄色 */
.md2img-root .hljs-params                                  { color: #CDD6F4; }   /* 浅灰 */
.md2img-root .hljs-operator                                { color: #94E2D5; }   /* 青色 */
.md2img-root .hljs-variable, .md2img-root .hljs-name                    { color: #F38BA8; }   /* 红色 */
.md2img-root .hljs-attr, .md2img-root .hljs-attribute                   { color: #FAB387; }
.md2img-root .hljs-meta                                    { color: #FAB387; }
.md2img-root .hljs-tag                                     { color: #F38BA8; }
`
// #endregion

// #region 主题应用
/**
 * 将 CSS 字符串中的所有 var(--xxx) 引用替换为具体值
 * 解决 html-to-image 克隆节点时 cssText 不含 CSS 自定义属性的问题
 *
 * 处理：
 * - var(--name) → 具体值
 * - var(--name, fallback) → 具体值（优先）或 fallback
 * - 嵌套 calc(var(...) * 1.75) → calc(41.82px * 1.75) 仍可正常计算
 */
function resolveCssVars(css: string, vars: Record<string, string>): string {
  // 匹配 var(--name) 或 var(--name, fallback)
  return css.replace(/var\((--[\w-]+)(?:\s*,\s*([^)]+))?\)/g, (_, varName: string, fallback?: string) => {
    const value = vars[varName]
    if (value !== undefined) return value
    if (fallback !== undefined) return fallback.trim()
    return ''  // 变量未定义且无 fallback，返回空
  })
}

/**
 * 生成完整的主题 CSS 字符串（注入到隐藏渲染容器的 <style> 标签）
 * 所有 var() 引用会被替换为具体值，确保 html-to-image 序列化时不丢失样式信息
 *
 * @param themeName 主题名
 * @param fontSize 字号（px，由 contentWidth / charsPerLine 计算）
 * @param forceBreak 是否强制 H2 分页（page=强制，auto=自动）
 */
export function buildThemeCSS(themeName: ThemeName, fontSize: number, forceBreak: boolean): string {
  const breakMode = forceBreak ? 'page' : 'auto'
  // 运行时变量 + 主题变量
  const allVars: Record<string, string> = {
    '--font-size': `${fontSize}px`,
    '--break-mode': breakMode,
    ...THEME_VARS_INLINE[themeName],
  }
  // 合并所有 CSS 片段
  const rawCSS = `${SHARED_CSS}\n${CALLOUT_CSS}\n${HLJS_CSS}`
  // 替换所有 var() 引用为具体值
  const resolvedCSS = resolveCssVars(rawCSS, allVars)
  // 返回：.md2img-root 变量定义块（供隐藏渲染容器布局使用）+ 已解析的共用样式
  return `
.md2img-root {
  --font-size: ${fontSize}px;
  --break-mode: ${breakMode};
${THEME_VARS[themeName]}
}
${resolvedCSS}
`
}
// #endregion
