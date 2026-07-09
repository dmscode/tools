/**
 * @FilePath: /src/tools/obsidian-file-tree/logic.ts
 * @Description: Obsidian 文件树定制器核心逻辑（图标+隐藏+SVG+彩虹 合并生成）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-08
 */

/** 路径匹配模式 */
export type MatchMode = 'start' | 'end' | 'contains' | 'exact'

/** 规则类型 */
export type RuleType = 'icon' | 'hide'

/** 图标显示模式（default/emoji/char 通过 Unicode 变体选择器控制，svg 使用 mask） */
export type IconMode = 'default' | 'emoji' | 'char' | 'svg'

/** Unicode 变体选择器 */
const VS15 = '\u{FE0E}'
const VS16 = '\u{FE0F}'

/** 规则接口（统一格式，同时支持图标和隐藏规则） */
export interface Rule {
  id: string
  type: RuleType
  iconMode: IconMode
  emoji?: string
  svgName?: string
  svgSize?: string   // 单独尺寸覆盖（空值表示使用默认）
  svgColor?: string  // 单独颜色覆盖（空值表示使用默认）
  path: string
  mode: MatchMode
}

/** SVG 定义 */
export interface SvgDefinition {
  id: string
  name: string
  content: string
}

/** SVG 默认设定（全局，用于多条 SVG 规则时统一设置） */
export interface SvgDefaults {
  size: string   // 默认 '1'（em）
  color: string  // 默认 '' 表示 currentColor
}

/** 边框配置（边框模式下各方向的边框样式） */
export interface BorderConfig {
  left: 'none' | 'normal' | 'bold'    // 左边框：无/普通(2px)/加粗(4px)
  right: 'none' | 'normal' | 'bold'   // 右边框
  topBottom: 'both' | 'bottom' | 'none'  // 上下边框：上下都有/仅下/无
}

/** 颜色池（彩虹模式的颜色配置） */
export interface ColorPool {
  colors: string[]           // 原始颜色列表（hex 格式，如 ['#ff6b6b', '#facc15']）
  isGradient: boolean        // 是否从渐变提取（true 时按 extractCount 等距插值）
  extractCount?: number      // 渐变提取数量（isGradient=true 时有效）
  colorMode: 'background' | 'text' | 'border'  // 颜色应用方式
  opacity?: number           // 透明度（0~1，默认 1 不透明）
  borderConfig?: BorderConfig  // 边框配置（colorMode='border' 时有效）
}

/** 彩虹模式配置（文件夹和文件各自独立的颜色池） */
export interface RainbowConfig {
  folderPool: ColorPool | null   // 文件夹颜色池（null = 不着色）
  filePool: ColorPool | null     // 文件颜色池（null = 不着色）
}

/** 解析结果 */
export interface ParseResult {
  rules: Rule[]
  svgDefinitions: SvgDefinition[]
  rainbow: RainbowConfig
}

// #region 默认预设规则
/** 默认图标预设规则（用户勾选「使用默认图标」时注入，可自由编辑/删除） */
export const DEFAULT_ICON_RULES: Rule[] = [
  { id: 'default-folder-open', type: 'icon', iconMode: 'default', emoji: '📂', path: '[[[folder:open]]]', mode: 'exact' },
  { id: 'default-folder-close', type: 'icon', iconMode: 'default', emoji: '📁', path: '[[[folder:close]]]', mode: 'exact' },
  { id: 'default-file', type: 'icon', iconMode: 'default', emoji: '📄', path: '[[[file]]]', mode: 'exact' },
  { id: 'default-img', type: 'icon', iconMode: 'default', emoji: '🖼️', path: '[[[file:jpg|jpeg|png|gif|bmp|svg|webp]]]', mode: 'exact' },
  { id: 'default-css', type: 'icon', iconMode: 'default', emoji: '🎨', path: '[[[file:css]]]', mode: 'exact' },
  { id: 'default-js', type: 'icon', iconMode: 'default', emoji: '⚙️', path: '[[[file:js]]]', mode: 'exact' },
  { id: 'default-html', type: 'icon', iconMode: 'default', emoji: '🌐', path: '[[[file:htm|html]]]', mode: 'exact' },
  { id: 'default-canvas', type: 'icon', iconMode: 'default', emoji: '🧭', path: '[[[file:canvas]]]', mode: 'exact' },
  { id: 'default-excalidraw', type: 'icon', iconMode: 'default', emoji: '🖌', path: '[[[file:excalidraw.md]]]', mode: 'exact' },
]

/** 默认规则路径集合（用于判断规则是否属于内置预设） */
const DEFAULT_PATHS = new Set(DEFAULT_ICON_RULES.map(r => r.path))

/** 判断规则是否属于内置预设（通过路径匹配） */
export function isDefaultRule(path: string): boolean {
  return DEFAULT_PATHS.has(path)
}
// #endregion

// #region 特殊路径处理
/** 特殊路径类型（用于通用匹配文件夹/文件，无需具体路径） */
interface SpecialPath {
  kind: 'folder-open' | 'folder-close' | 'file-all' | 'file-ext'
  exts?: string[]  // 仅 file-ext 使用，存储后缀列表（无点号）
}

/** 判断路径是否为文件（有扩展名） */
function isFile(path: string): boolean {
  return /\.[a-zA-Z0-9]+$/.test(path)
}

/** 判断路径是否为特殊路径语法 [[[...]]] */
export function isSpecialPath(path: string): boolean {
  return /^\[\[\[.+?\]\]\]$/.test(path.trim())
}

/** 解析特殊路径语法 [[[...]]]，返回结构化类型 */
function parseSpecialPath(path: string): SpecialPath | null {
  const match = path.trim().match(/^\[\[\[(.+?)\]\]\]$/)
  if (!match) return null
  const inner = match[1]

  if (inner === 'folder:open') return { kind: 'folder-open' }
  if (inner === 'folder:close') return { kind: 'folder-close' }
  if (inner === 'file') return { kind: 'file-all' }

  // [[[file:jpg|png]]] — 多后缀匹配
  const fileMatch = inner.match(/^file:(.+)$/)
  if (fileMatch) {
    // 按竖线分割后缀，去掉开头的点号（用户可能写 .jpg 或 jpg）
    const exts = fileMatch[1].split('|').map(e => e.replace(/^\./, '').trim()).filter(Boolean)
    if (exts.length > 0) return { kind: 'file-ext', exts }
  }

  return null
}
// #endregion

// #region 路径解析
/** 解析路径部分（支持特殊路径语法，统一返回 path + mode） */
function parsePathPart(pathPart: string): { path: string; mode: MatchMode } {
  const trimmed = pathPart.trim()

  // 特殊路径：直接保留原始语法，mode 固定为 exact（特殊路径无需匹配模式）
  if (isSpecialPath(trimmed)) {
    return { path: trimmed, mode: 'exact' }
  }

  // 普通路径：提取引号内容 + 解析匹配模式
  const { path, mode } = parsePathMode(extractQuoted(trimmed))
  return { path, mode }
}

/** 规范化路径（反斜杠转正斜杠） */
function normalizePath(path: string): string {
  return path.replace(/\\/g, '/')
}

/** 从字符串中提取被引号包裹的内容（支持中文引号 """" 和英文引号 ''） */
function extractQuoted(text: string): string {
  const match = text.match(/["“”'‘’](.+?)["“”'‘’]/)
  return match ? match[1] : text
}

/** 解析路径中的匹配模式 */
function parsePathMode(rawPath: string): { path: string; mode: MatchMode } {
  let path = rawPath.trim()
  let mode: MatchMode = 'exact'

  if (path.startsWith('^')) {
    mode = 'start'
    path = path.slice(1)
  } else if (path.endsWith('$')) {
    mode = 'end'
    path = path.slice(0, -1)
  } else if (path.startsWith('*')) {
    mode = 'contains'
    path = path.slice(1)
  }

  return { path: normalizePath(path), mode }
}

/** 生成模式前缀 */
function getModePrefix(mode: MatchMode): string {
  switch (mode) {
    case 'start': return '^'
    case 'end': return ''
    case 'contains': return '*'
    case 'exact': return ''
  }
}

/** 生成模式后缀 */
function getModeSuffix(mode: MatchMode): string {
  switch (mode) {
    case 'end': return '$'
    default: return ''
  }
}

/** 获取 CSS 属性选择器标记 */
function getAttrMark(mode: MatchMode): string {
  switch (mode) {
    case 'start': return '^'
    case 'end': return '$'
    case 'contains': return '*'
    case 'exact': return ''
  }
}
// #endregion

// #region 选择器生成
/** 生成图标规则的选择器列表（::before 伪元素，支持多选择器展开） */
function generateIconSelectors(rule: Rule): string[] {
  const special = parseSpecialPath(rule.path)
  const fileBefore = '> .nav-file-title-content::before'
  const folderBefore = '> .nav-folder-title-content::before'

  // 普通路径：单选择器
  if (!special) {
    const preMark = getAttrMark(rule.mode)
    return [isFile(rule.path)
      ? `.nav-file > .nav-file-title[data-path${preMark}="${rule.path}"] ${fileBefore}`
      : `.nav-folder > .nav-folder-title[data-path${preMark}="${rule.path}"] ${folderBefore}`]
  }

  // 特殊路径
  switch (special.kind) {
    case 'folder-open':
      return [`.nav-folder:not(.is-collapsed) > .nav-folder-title ${folderBefore}`]
    case 'folder-close':
      return [`.nav-folder.is-collapsed > .nav-folder-title ${folderBefore}`]
    case 'file-all':
      return [`.nav-file > .nav-file-title ${fileBefore}`]
    case 'file-ext':
      // 多后缀展开为多个选择器
      return special.exts!.map(ext =>
        `.nav-file > .nav-file-title[data-path$=".${ext}"] ${fileBefore}`
      )
  }
}

/** 生成隐藏规则的选择器列表（不带 ::before，支持多选择器展开） */
function generateHideSelectors(rule: Rule): string[] {
  const special = parseSpecialPath(rule.path)

  // 普通路径
  if (!special) {
    const preMark = getAttrMark(rule.mode)
    return [isFile(rule.path)
      ? `.nav-file > .nav-file-title[data-path${preMark}="${rule.path}"]`
      : `.nav-folder > .nav-folder-title[data-path${preMark}="${rule.path}"]`]
  }

  // 特殊路径
  switch (special.kind) {
    case 'folder-open':
      return [`.nav-folder:not(.is-collapsed) > .nav-folder-title`]
    case 'folder-close':
      return [`.nav-folder.is-collapsed > .nav-folder-title`]
    case 'file-all':
      return [`.nav-file > .nav-file-title`]
    case 'file-ext':
      return special.exts!.map(ext =>
        `.nav-file > .nav-file-title[data-path$=".${ext}"]`
      )
  }
}

/** 获取规则优先级（数值越小越靠前生成，确保具体规则能覆盖通用规则） */
function getRulePriority(rule: Rule): number {
  const special = parseSpecialPath(rule.path)
  if (!special) return 3  // 具体路径 — 最高优先级
  switch (special.kind) {
    case 'folder-open':
    case 'folder-close': return 0  // 文件夹状态 — 最先生成
    case 'file-all': return 1      // 所有文件
    case 'file-ext': return 2      // 后缀匹配
  }
}
// #endregion

// #region 变体选择器
/** 移除 emoji 中的变体选择器 */
export function stripVariationSelector(emoji: string): string {
  return emoji.replace(/[\u{FE0E}\u{FE0F}]/gu, '')
}

/** 根据模式添加变体选择器 */
export function applyVariationSelector(emoji: string, mode: IconMode): string {
  const stripped = stripVariationSelector(emoji)
  switch (mode) {
    case 'emoji':
      return stripped + VS16
    case 'char':
      return stripped + VS15
    default:
      return stripped
  }
}

/** 从 emoji 字符串检测图标显示模式 */
function detectIconMode(emoji: string): IconMode {
  if (emoji.endsWith(VS15)) return 'char'
  if (emoji.endsWith(VS16)) return 'emoji'
  return 'default'
}
// #endregion

// #region SVG 编码
/** 将 SVG 内容编码为 data URI 适用的格式 */
export function encodeSvgForDataUri(svg: string): string {
  return svg
    .replace(/#/g, '%23')           // # 编码（颜色值中的 #）
    .replace(/"/g, "'")              // 双引号转单引号
    .replace(/'/g, '%27')            // 单引号编码（避免与 url() 的引号冲突）
    .replace(/\s+/g, ' ')           // 压缩空白
    .replace(/>\s+</g, '><')        // 移除标签间空白
    .trim()
}
// #endregion

// #region 颜色工具与解析
/** hex 颜色转 RGB 元组 */
function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ]
}

/** RGB 元组转 hex 颜色 */
function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.round(n).toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

/** 在两个 hex 颜色之间线性插值（t: 0~1） */
function interpolateColor(c1: string, c2: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(c1)
  const [r2, g2, b2] = hexToRgb(c2)
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t)
}

/** 从颜色列表中等距提取指定数量的颜色（用于渐变模式） */
function extractColors(colors: string[], count: number): string[] {
  if (colors.length === 0) return []
  if (colors.length === 1) return Array(count).fill(colors[0])
  if (count <= 1) return [colors[0]]
  const result: string[] = []
  for (let i = 0; i < count; i++) {
    // 将 [0, count-1] 映射到 [0, colors.length-1]
    const pos = (i / (count - 1)) * (colors.length - 1)
    const idx = Math.floor(pos)
    const frac = pos - idx
    if (idx >= colors.length - 1) {
      result.push(colors[colors.length - 1])
    } else {
      result.push(interpolateColor(colors[idx], colors[idx + 1], frac))
    }
  }
  return result
}

/** 解析颜色池最终颜色列表（渐变模式则插值提取，直接模式则原样返回） */
export function resolveColorPool(pool: ColorPool): string[] {
  if (!pool.isGradient || !pool.extractCount || pool.extractCount <= 1) {
    return pool.colors
  }
  return extractColors(pool.colors, pool.extractCount)
}

/** 解析颜色池文本（如 #aaa|#bbb/5/0.3）为 ColorPool 结构
 * /N（整数≥2）= 渐变提取数量，/0.x（小数）= 透明度，可同时存在顺序任意
 */
function parseColorPoolText(
  text: string,
  colorMode: 'background' | 'text' | 'border' = 'background',
  borderConfig?: BorderConfig,
): ColorPool {
  // 用 / 分割，第一部分是颜色列表，后续部分是参数
  const parts = text.split('/')
  const colors = parts[0].split('|').map(c => c.trim()).filter(Boolean)

  let isGradient = false
  let extractCount: number | undefined
  let opacity: number | undefined

  for (let i = 1; i < parts.length; i++) {
    const n = parseFloat(parts[i].trim())
    if (isNaN(n)) continue
    if (Number.isInteger(n) && n >= 2) {
      // 整数 ≥ 2 → 提取数量
      isGradient = true
      extractCount = Math.min(20, n)
    } else if (n > 0 && n < 1) {
      // 小数 → 透明度
      opacity = n
    }
    // n === 1 → 不透明，忽略
  }

  return { colors, isGradient, extractCount, colorMode, opacity, borderConfig }
}

/** 解析边框符号（如 <=>, <<, <<_>>）为 BorderConfig */
function parseBorderConfig(symbols: string): BorderConfig {
  const leftCount = (symbols.match(/</g) || []).length
  const rightCount = (symbols.match(/>/g) || []).length
  const hasEquals = symbols.includes('=')
  const hasUnderscore = symbols.includes('_')
  return {
    left: leftCount >= 2 ? 'bold' : leftCount === 1 ? 'normal' : 'none',
    right: rightCount >= 2 ? 'bold' : rightCount === 1 ? 'normal' : 'none',
    topBottom: hasUnderscore ? 'bottom' : (hasEquals ? 'both' : 'none'),
  }
}

/** 将 BorderConfig 序列化为边框符号文本 */
function borderConfigToText(config: BorderConfig): string {
  let s = ''
  s += config.left === 'bold' ? '<<' : config.left === 'normal' ? '<' : ''
  s += config.topBottom === 'both' ? '=' : config.topBottom === 'bottom' ? '_' : ''
  s += config.right === 'bold' ? '>>' : config.right === 'normal' ? '>' : ''
  return s
}

/** 将 ColorPool 序列化为颜色文本（如 #aaa|#bbb/5/0.3，不含 colorMode 前缀） */
function colorPoolToText(pool: ColorPool): string {
  const parts: string[] = [pool.colors.join('|')]
  if (pool.isGradient && pool.extractCount) {
    parts.push(String(pool.extractCount))
  }
  if (pool.opacity && pool.opacity < 1) {
    parts.push(String(pool.opacity))
  }
  return parts.join('/')
}

/** 获取颜色池的模式前缀（如 :text, :<=>, 空字符串） */
function getModePrefixForPool(pool: ColorPool): string {
  if (pool.colorMode === 'text') return ':text'
  if (pool.colorMode === 'border' && pool.borderConfig) {
    return ':' + borderConfigToText(pool.borderConfig)
  }
  return ''
}
// #endregion

// #region 彩虹 CSS 生成
/** 默认彩虹配置（空配置，不着色） */
export const DEFAULT_RAINBOW: RainbowConfig = {
  folderPool: null,
  filePool: null,
}

/**
 * 生成彩虹文件夹/文件的 CSS
 * 原则：先通用属性（变量默认值 + 基础样式），再特定选择器（彩虹颜色变量）
 * 三种模式：背景色（::after 伪元素）、文字色（color 继承）、边框（border-color）
 * 颜色统一使用 --nav-rainbow-color 变量，透明度通过 opacity 属性统一设置
 * :nth-child(an+b of S) 仅用于颜色变量分配，共用样式用简单选择器
 */
function generateRainbowCSS(config: RainbowConfig): string {
  // 收集需要处理的目标
  const targets: { pool: ColorPool; el: string; label: string }[] = []
  if (config.folderPool) targets.push({ pool: config.folderPool, el: 'nav-folder', label: '文件夹' })
  if (config.filePool) targets.push({ pool: config.filePool, el: 'nav-file', label: '文件' })
  if (targets.length === 0) return ''

  let code = ''

  // 检查所有 targets 的透明度是否一致（一致则在通用属性中统一设置）
  const opacities = targets.map(t => t.pool.opacity)
  const allSameOpacity = opacities.every(o => o === opacities[0])
  const sharedOpacity = allSameOpacity ? opacities[0] : undefined

  // 1. 通用属性（变量默认值 + 基础样式，不含 nth-child，覆盖所有元素）
  code += '\n/** -------- 彩虹通用属性 -------- */\n'
  const allTitleSelectors = targets.map(t => `.${t.el} > .${t.el}-title`).join(',\n')
  code += `${allTitleSelectors} {\n`
  code += '  --nav-item-border-width: 0px;\n'
  code += '  --nav-item-border-left-width: 0px;\n'
  code += '  --nav-item-border-right-width: 0px;\n'
  code += '  --nav-left-padding: var(--size-4-1);\n'
  code += '  --nav-rainbow-color: transparent;\n'
  code += '  padding-top: 0;\n'
  code += '  padding-bottom: 0;\n'
  code += '  padding-right: var(--size-4-1);\n'
  // 透明度统一设置为元素 opacity（不加在颜色上）
  if (sharedOpacity !== undefined && sharedOpacity < 1) {
    code += `  opacity: ${sharedOpacity};\n`
  }
  code += '}\n'

  const allContentSelectors = targets.map(t => `.${t.el} > .${t.el}-title > .${t.el}-title-content`).join(',\n')
  code += `${allContentSelectors} {\n`
  code += '  flex-grow: 1;\n'
  code += '  position: relative;\n'
  code += '  padding: var(--nav-item-padding);\n'
  code += '  padding-left: calc(var(--nav-left-padding) + var(--nav-item-border-left-width));\n'
  code += '}\n'

  // 2. 按目标+模式生成特定规则
  for (const { pool, el, label } of targets) {
    const colors = resolveColorPool(pool)
    if (colors.length === 0) continue

    const mode = pool.colorMode
    const modeLabel = mode === 'text' ? '前景色' : mode === 'border' ? '边框' : '背景色'
    code += `\n/** -------- 彩虹${label}（${modeLabel}） -------- */\n`

    // 如果透明度不一致，在当前 target 单独设置
    if (!allSameOpacity && pool.opacity !== undefined && pool.opacity < 1) {
      code += `.${el} > .${el}-title {\n`
      code += `  opacity: ${pool.opacity};\n`
      code += '}\n'
    }

    if (mode === 'background') {
      // 背景模式：::after 伪元素（共用样式，不含 nth-child）
      code += `.${el} > .${el}-title > .${el}-title-content::after {\n`
      code += '  content: "";\n'
      code += '  position: absolute;\n'
      code += '  inset: 0;\n'
      code += '  border-radius: var(--radius-s);\n'
      code += '  z-index: -1;\n'
      code += '  background-color: var(--nav-rainbow-color);\n'
      code += '}\n'

      // 颜色变量（nth-child 逐个分配）
      colors.forEach((color, i) => {
        code += `.${el}:nth-child(${colors.length}n+${i + 1} of .${el}) > .${el}-title {\n`
        code += `  --nav-rainbow-color: ${color};\n`
        code += '}\n'
      })

    } else if (mode === 'text') {
      // 文字模式：color + --filetree-icon-color（共用属性，不含 nth-child）
      code += `.${el} > .${el}-title {\n`
      code += '  color: var(--nav-rainbow-color);\n'
      code += '  --filetree-icon-color: var(--nav-rainbow-color);\n'
      code += '}\n'

      // 颜色变量（nth-child 逐个分配）
      colors.forEach((color, i) => {
        code += `.${el}:nth-child(${colors.length}n+${i + 1} of .${el}) > .${el}-title {\n`
        code += `  --nav-rainbow-color: ${color};\n`
        code += '}\n'
      })

    } else if (mode === 'border') {
      // 边框模式：::after 伪元素设置边框（共用样式，不含 nth-child）
      const bc = pool.borderConfig || { left: 'normal', right: 'normal', topBottom: 'both' }
      const normalW = '2px'
      const boldW = '4px'
      const leftW = bc.left === 'bold' ? boldW : bc.left === 'normal' ? normalW : '0px'
      const rightW = bc.right === 'bold' ? boldW : bc.right === 'normal' ? normalW : '0px'
      const topW = bc.topBottom === 'both' ? normalW : '0px'
      const bottomW = bc.topBottom !== 'none' ? normalW : '0px'

      code += `.${el} > .${el}-title > .${el}-title-content::after {\n`
      code += '  content: "";\n'
      code += '  position: absolute;\n'
      code += '  inset: 0;\n'
      code += '  border-radius: var(--radius-s);\n'
      code += '  z-index: -1;\n'
      code += `  border-top-width: ${topW};\n`
      code += `  border-bottom-width: ${bottomW};\n`
      code += `  border-left-width: ${leftW};\n`
      code += `  border-right-width: ${rightW};\n`
      code += '  border-style: solid;\n'
      code += '  border-color: var(--nav-rainbow-color);\n'
      code += '}\n'

      // 颜色变量（nth-child 逐个分配）
      colors.forEach((color, i) => {
        code += `.${el}:nth-child(${colors.length}n+${i + 1} of .${el}) > .${el}-title {\n`
        code += `  --nav-rainbow-color: ${color};\n`
        code += '}\n'
      })
    }
  }

  return code
}
// #endregion

// #region 规则解析器
/** 从输入文本解析所有规则和 SVG 定义 */
export function parseRules(input: string): ParseResult {
  const rules: Rule[] = []
  const svgDefinitions: SvgDefinition[] = []
  const rainbow: RainbowConfig = { folderPool: null, filePool: null }
  const lines = input.split('\n')
  let id = 0
  let svgId = 0
  let i = 0

  while (i < lines.length) {
    const trimmed = lines[i].trim()
    if (!trimmed) { i++; continue }

    // 彩虹规则：= [folder:|file:][text|border_symbols] #aaa|#bbb|... [/N] [/opacity]
    if (trimmed.startsWith('=')) {
      const rest = trimmed.slice(1).trim()
      let scope: 'folder' | 'file' | 'shared' = 'shared'
      let colorMode: 'background' | 'text' | 'border' = 'background'
      let borderConfig: BorderConfig | undefined
      let poolText = rest

      // 1. 检查 folder: / file: 前缀（可能带 mode，如 folder:text / folder:<<=>>）
      if (rest.startsWith('folder:')) {
        scope = 'folder'
        poolText = rest.slice(7).trim()
      } else if (rest.startsWith('file:')) {
        scope = 'file'
        poolText = rest.slice(5).trim()
      } else if (rest.startsWith('folder ')) {
        scope = 'folder'
        poolText = rest.slice(7).trim()
      } else if (rest.startsWith('file ')) {
        scope = 'file'
        poolText = rest.slice(5).trim()
      }

      // 2. 检查模式前缀（在剩余文本中）
      if (poolText.startsWith('text ')) {
        colorMode = 'text'
        poolText = poolText.slice(5).trim()
      } else {
        // 边框符号开头（< > = _ 的组合）
        const borderMatch = poolText.match(/^([<>=_]+)\s+(.+)$/)
        if (borderMatch) {
          colorMode = 'border'
          borderConfig = parseBorderConfig(borderMatch[1])
          poolText = borderMatch[2]
        }
      }

      const pool = parseColorPoolText(poolText, colorMode, borderConfig)
      if (pool.colors.length > 0) {
        if (scope === 'folder' || scope === 'shared') rainbow.folderPool = pool
        if (scope === 'file' || scope === 'shared') rainbow.filePool = pool
      }
      i++
      continue
    }

    // SVG 定义：+ svg:name:<svg...
    if (trimmed.startsWith('+ svg:')) {
      const match = trimmed.match(/^\+\s*svg:([^:]+):(.*)$/)
      if (match) {
        const name = match[1]
        let content = match[2]
        // 收集多行 SVG 内容（直到遇到 + / - / = 开头的新规则）
        i++
        while (i < lines.length) {
          const nextTrimmed = lines[i].trim()
          if (nextTrimmed.startsWith('+') || nextTrimmed.startsWith('-') || nextTrimmed.startsWith('=')) break
          if (nextTrimmed) content += '\n' + lines[i]
          i++
        }
        svgDefinitions.push({
          id: `svg-${++svgId}`,
          name,
          content: content.trim(),
        })
        continue
      }
    }

    // 图标规则（含 SVG 调用）
    if (trimmed.startsWith('+')) {
      const rest = trimmed.slice(1).trim()

      // SVG 调用：[svg:name] 或 [svg:name:size] 或 [svg:name:size:color]
      const svgCallMatch = rest.match(/^\[svg:([^:\]]+)(?::([^:\]]*))?(?::([^:\]]*))?\]/)
      if (svgCallMatch) {
        const svgName = svgCallMatch[1]
        const svgSize = svgCallMatch[2] || ''
        const svgColor = svgCallMatch[3] || ''
        const pathPart = rest.slice(svgCallMatch[0].length).trim()
        const { path, mode } = parsePathPart(pathPart)
        rules.push({
          id: `rule-${++id}`,
          type: 'icon',
          iconMode: 'svg',
          svgName,
          svgSize,
          svgColor,
          path,
          mode,
        })
        i++
        continue
      }

      // Emoji 图标
      const emojiMatch = rest.match(/^[\p{Emoji}\u{1F000}-\u{1FBFF}][\u{FE0E}\u{FE0F}]?/u)
      if (emojiMatch) {
        const emoji = emojiMatch[0]
        const iconMode = detectIconMode(emoji)
        const pathPart = rest.slice(emoji.length).trim()
        const { path, mode } = parsePathPart(pathPart)
        rules.push({
          id: `rule-${++id}`,
          type: 'icon',
          emoji,
          iconMode,
          path,
          mode,
        })
      }
      i++
      continue
    }

    // 隐藏规则
    if (trimmed.startsWith('-')) {
      const pathPart = trimmed.slice(1).trim()
      const { path, mode } = parsePathPart(pathPart)
      rules.push({
        id: `rule-${++id}`,
        type: 'hide',
        iconMode: 'default',
        path,
        mode,
      })
      i++
      continue
    }

    i++
  }

  return { rules, svgDefinitions, rainbow }
}
// #endregion

// #region 规则序列化
/** 将规则列表和 SVG 定义转换为文本格式 */
export function rulesToText(
  rules: Rule[],
  svgDefinitions: SvgDefinition[] = [],
  rainbow: RainbowConfig = DEFAULT_RAINBOW,
): string {
  const lines: string[] = []

  // 彩虹规则在最前
  if (rainbow.folderPool && rainbow.filePool &&
      JSON.stringify(rainbow.folderPool) === JSON.stringify(rainbow.filePool)) {
    // 共用池（含 colorMode/borderConfig 一致）
    const modePrefix = getModePrefixForPool(rainbow.folderPool)
    lines.push(`= ${modePrefix ? modePrefix + ' ' : ''}${colorPoolToText(rainbow.folderPool)}`)
  } else {
    if (rainbow.folderPool) {
      const modeSuffix = getModePrefixForPool(rainbow.folderPool)
      lines.push(`= folder${modeSuffix} ${colorPoolToText(rainbow.folderPool)}`)
    }
    if (rainbow.filePool) {
      const modeSuffix = getModePrefixForPool(rainbow.filePool)
      lines.push(`= file${modeSuffix} ${colorPoolToText(rainbow.filePool)}`)
    }
  }

  // SVG 定义
  svgDefinitions.forEach(def => {
    lines.push(`+ svg:${def.name}:${def.content}`)
  })

  // 规则
  rules.forEach(rule => {
    const prefix = rule.type === 'icon' ? '+' : '-'

    // 特殊路径直接输出，不加 mode 前缀后缀
    let fullPath: string
    if (isSpecialPath(rule.path)) {
      fullPath = rule.path
    } else {
      const modePrefix = getModePrefix(rule.mode)
      const modeSuffix = getModeSuffix(rule.mode)
      const path = rule.path.includes(' ') ? `"${rule.path}"` : rule.path
      fullPath = `${modePrefix}${path}${modeSuffix}`
    }

    if (rule.type === 'icon') {
      if (rule.iconMode === 'svg') {
        // SVG 调用格式：[svg:name:size:color]
        let svgCall = `[svg:${rule.svgName || ''}`
        if (rule.svgSize) {
          svgCall += `:${rule.svgSize}`
          if (rule.svgColor) {
            svgCall += `:${rule.svgColor}`
          }
        }
        svgCall += ']'
        lines.push(`${prefix} ${svgCall} ${fullPath}`.trim())
      } else {
        const emojiWithVS = applyVariationSelector(rule.emoji || '', rule.iconMode)
        lines.push(`${prefix} ${emojiWithVS} ${fullPath}`.trim())
      }
    } else {
      lines.push(`${prefix} ${fullPath}`)
    }
  })

  return lines.join('\n')
}

/**
 * 生成完整的文件树定制 CSS Snippet（彩虹 + 图标 + SVG + 隐藏规则合并）
 * 默认图标规则已融入 rules 列表（通过 DEFAULT_ICON_RULES 注入），统一走 Rule 系统
 * @param rules 规则列表（含默认预设规则）
 * @param svgDefinitions SVG 定义列表
 * @param svgDefaults SVG 默认设定（尺寸/颜色）
 * @param rainbow 彩虹模式配置（null 则不生成彩虹 CSS）
 */
export function generateSnippet(
  rules: Rule[],
  svgDefinitions: SvgDefinition[] = [],
  svgDefaults: SvgDefaults = { size: '1', color: '' },
  rainbow: RainbowConfig | null = null,
): string {
  const iconRules = rules.filter((r) => r.type === 'icon')
  const hideRules = rules.filter((r) => r.type === 'hide')
  const date = new Date().toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).replace(/\//g, '-')

  let code = `/**
 * 文件树定制 CSS Snippet（彩虹 + 图标 + 隐藏规则）
 * @author: 稻米鼠
 * @generated: ${date}
 */
`

  // 彩虹 CSS 在最前面（优先级低于图标规则，确保用户自定义图标能覆盖彩虹颜色）
  if (rainbow && (rainbow.folderPool || rainbow.filePool)) {
    code += generateRainbowCSS(rainbow)
  }

  if (iconRules.length > 0) {
    code += '\n/** -------- 图标前置元素通用样式 -------- */\n'
    code += `.nav-folder > .nav-folder-title > .nav-folder-title-content::before,
.nav-file > .nav-file-title > .nav-file-title-content::before {
  margin-right: .1rem;
}`

    // 按优先级排序：通用 → 后缀 → 具体路径（确保具体规则覆盖通用规则）
    const sortedIconRules = [...iconRules].sort((a, b) => getRulePriority(a) - getRulePriority(b))
    const emojiRules = sortedIconRules.filter(r => r.iconMode !== 'svg')
    const svgRules = sortedIconRules.filter(r => r.iconMode === 'svg')

    // Emoji 图标：每条规则独立输出 content
    if (emojiRules.length > 0) {
      code += '\n/** -------- Emoji 图标规则 -------- */\n'
      emojiRules.forEach((rule) => {
        const selectors = generateIconSelectors(rule)
        const emojiWithVS = rule.emoji || ''
        code += `\n${selectors.join(',\n')} {\n  content: "${emojiWithVS}";\n}\n`
      })
    }

    // SVG 图标：共用属性集中定义 + 差异属性单独定义
    // 过滤掉未找到定义的规则
    const validSvgRules = svgRules
      .map(rule => ({ rule, def: svgDefinitions.find(d => d.name === rule.svgName) }))
      .filter((item): item is { rule: Rule; def: SvgDefinition } => !!item.def)

    if (validSvgRules.length > 0) {
      // 展开所有选择器（特殊路径可能生成多个选择器）
      const allSelectors = validSvgRules.flatMap(({ rule }) => generateIconSelectors(rule))
      // 父元素选择器（去掉 ::before 后缀），用于设置相对定位和左侧 padding
      const parentSelectors = allSelectors.map(s => s.replace(/::before$/, ''))
      const defaultSize = svgDefaults.size || '1'
      const defaultColor = svgDefaults.color || 'currentColor'

      // 父元素样式：相对定位（约束 ::before 的绝对定位）+ 左侧 padding 预留图标空间
      // 彩虹模式存在时，padding-left 需额外包含 --nav-left-padding 和 --nav-item-border-left-width
      const hasRainbow = rainbow && (rainbow.folderPool || rainbow.filePool)
      const svgPaddingLeft = hasRainbow
        ? 'calc(var(--line-height-tight) * 1em + var(--nav-left-padding) + var(--nav-item-border-left-width))'
        : 'calc(var(--line-height-tight) * 1em)'
      const svgBeforeLeft = hasRainbow
        ? 'calc(var(--nav-left-padding) + var(--nav-item-border-left-width))'
        : '0'

      code += '\n/** -------- SVG 图标父元素样式 -------- */\n'
      code += parentSelectors.join(',\n') + ' {\n'
      code += '  position: relative;\n'
      code += `  padding-left: ${svgPaddingLeft};\n`
      code += '}\n'

      // 共用属性：绝对定位至左侧垂直居中，元素宽高跟随行高，mask 尺寸/颜色通过 CSS 变量带默认值
      // --filetree-icon-size / --filetree-icon-color 可在单个规则中覆盖，未覆盖则使用此默认值
      code += '\n/** -------- SVG 图标共用属性 -------- */\n'
      code += allSelectors.join(',\n') + ' {\n'
      code += '  content: "";\n'
      code += '  position: absolute;\n'
      code += `  left: ${svgBeforeLeft};\n`
      code += '  top: 50%;\n'
      code += '  transform: translateY(-50%);\n'
      code += '  width: calc(var(--line-height-tight) * 1em);\n'
      code += '  height: calc(var(--line-height-tight) * 1em);\n'
      code += `  background-color: var(--filetree-icon-color, ${defaultColor});\n`
      code += '  -webkit-mask-image: var(--filetree-icon-svg);\n'
      code += '  mask-image: var(--filetree-icon-svg);\n'
      code += `  -webkit-mask-size: var(--filetree-icon-size, ${defaultSize}em);\n`
      code += `  mask-size: var(--filetree-icon-size, ${defaultSize}em);\n`
      code += '  -webkit-mask-repeat: no-repeat;\n'
      code += '  mask-repeat: no-repeat;\n'
      code += '  -webkit-mask-position: center;\n'
      code += '  mask-position: center;\n'
      code += '}\n'

      // 单独定义：每条规则必须定义 --filetree-icon-svg，仅在有覆盖值时输出 --filetree-icon-size / --filetree-icon-color
      code += '\n/** -------- SVG 图标单独定义 -------- */\n'
      validSvgRules.forEach(({ rule, def }) => {
        const selectors = generateIconSelectors(rule)
        const encodedSvg = encodeSvgForDataUri(def.content)
        code += `\n${selectors.join(',\n')} {\n`
        code += `  --filetree-icon-svg: url('data:image/svg+xml;utf8,${encodedSvg}');\n`
        // 仅在单个规则自定义了尺寸时输出
        if (rule.svgSize) {
          code += `  --filetree-icon-size: ${rule.svgSize}em;\n`
        }
        // 仅在单个规则自定义了颜色时输出
        if (rule.svgColor) {
          code += `  --filetree-icon-color: ${rule.svgColor};\n`
        }
        code += '}\n'
      })
    }
  }

  if (hideRules.length > 0) {
    code += '\n/** -------- 隐藏规则 -------- */\n'
    // 按优先级排序
    const sortedHideRules = [...hideRules].sort((a, b) => getRulePriority(a) - getRulePriority(b))
    const selectors = sortedHideRules.flatMap(rule => generateHideSelectors(rule))
    code += selectors.join(',\n') + ' {\n  display: none;\n}'
  }

  return code || ''
}
// #endregion
