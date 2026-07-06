/**
 * @FilePath: /src/tools/obsidian-file-tree/logic.ts
 * @Description: Obsidian 文件树定制器核心逻辑（图标+隐藏+SVG 合并生成）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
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

/** 解析结果 */
export interface ParseResult {
  rules: Rule[]
  svgDefinitions: SvgDefinition[]
}

/** 判断路径是否为文件（有扩展名） */
function isFile(path: string): boolean {
  return /\.[a-zA-Z0-9]+$/.test(path)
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

/** 从输入文本解析所有规则和 SVG 定义 */
export function parseRules(input: string): ParseResult {
  const rules: Rule[] = []
  const svgDefinitions: SvgDefinition[] = []
  const lines = input.split('\n')
  let id = 0
  let svgId = 0
  let i = 0

  while (i < lines.length) {
    const trimmed = lines[i].trim()
    if (!trimmed) { i++; continue }

    // SVG 定义：+ svg:name:<svg...
    if (trimmed.startsWith('+ svg:')) {
      const match = trimmed.match(/^\+\s*svg:([^:]+):(.*)$/)
      if (match) {
        const name = match[1]
        let content = match[2]
        // 收集多行 SVG 内容（直到遇到 + 或 - 开头的新规则）
        i++
        while (i < lines.length) {
          const nextTrimmed = lines[i].trim()
          if (nextTrimmed.startsWith('+') || nextTrimmed.startsWith('-')) break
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
        const path = extractQuoted(pathPart)
        const { path: normalizedPath, mode } = parsePathMode(path)
        rules.push({
          id: `rule-${++id}`,
          type: 'icon',
          iconMode: 'svg',
          svgName,
          svgSize,
          svgColor,
          path: normalizedPath,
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
        const path = extractQuoted(pathPart)
        const { path: normalizedPath, mode } = parsePathMode(path)
        rules.push({
          id: `rule-${++id}`,
          type: 'icon',
          emoji,
          iconMode,
          path: normalizedPath,
          mode,
        })
      }
      i++
      continue
    }

    // 隐藏规则
    if (trimmed.startsWith('-')) {
      const pathPart = trimmed.slice(1).trim()
      const path = extractQuoted(pathPart)
      const { path: normalizedPath, mode } = parsePathMode(path)
      rules.push({
        id: `rule-${++id}`,
        type: 'hide',
        iconMode: 'default',
        path: normalizedPath,
        mode,
      })
      i++
      continue
    }

    i++
  }

  return { rules, svgDefinitions }
}

/** 将规则列表和 SVG 定义转换为文本格式 */
export function rulesToText(rules: Rule[], svgDefinitions: SvgDefinition[] = []): string {
  const lines: string[] = []

  // SVG 定义在前
  svgDefinitions.forEach(def => {
    lines.push(`+ svg:${def.name}:${def.content}`)
  })

  // 规则
  rules.forEach(rule => {
    const prefix = rule.type === 'icon' ? '+' : '-'
    const modePrefix = getModePrefix(rule.mode)
    const modeSuffix = getModeSuffix(rule.mode)
    const path = rule.path.includes(' ') ? `"${rule.path}"` : rule.path
    const fullPath = `${modePrefix}${path}${modeSuffix}`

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

/** 生成文件类型默认图标 CSS */
function generateDefaultIconCSS(): string {
  return `
/** -------- 文件类型默认图标 -------- */
.nav-folder > .nav-folder-title > .nav-folder-title-content::before {
  content: "📂";
}
.is-collapsed > .nav-folder-title > .nav-folder-title-content::before {
  content: "📁";
}
.nav-file > .nav-file-title > .nav-file-title-content::before {
  content: "📄";
}
.nav-file > .nav-file-title[data-path$=".jpg"] > .nav-file-title-content::before,
.nav-file > .nav-file-title[data-path$=".jpeg"] > .nav-file-title-content::before,
.nav-file > .nav-file-title[data-path$=".png"] > .nav-file-title-content::before,
.nav-file > .nav-file-title[data-path$=".gif"] > .nav-file-title-content::before,
.nav-file > .nav-file-title[data-path$=".bmp"] > .nav-file-title-content::before,
.nav-file > .nav-file-title[data-path$=".svg"] > .nav-file-title-content::before,
.nav-file > .nav-file-title[data-path$=".webp"] > .nav-file-title-content::before {
  content: "🖼️";
}
.nav-file > .nav-file-title[data-path$=".css"] > .nav-file-title-content::before {
  content: "🎨";
}
.nav-file > .nav-file-title[data-path$=".js"] > .nav-file-title-content::before {
  content: "⚙️";
}
.nav-file > .nav-file-title[data-path$=".htm"] > .nav-file-title-content::before,
.nav-file > .nav-file-title[data-path$=".html"] > .nav-file-title-content::before {
  content: "🌐";
}
.nav-file > .nav-file-title[data-path$=".canvas"] > .nav-file-title-content::before {
  content: "🧭";
}
.nav-file > .nav-file-title[data-path$=".excalidraw.md"] > .nav-file-title-content::before {
  content: "🖌";
}
`
}

/**
 * 生成完整的文件树定制 CSS Snippet（图标 + SVG + 隐藏规则合并）
 * @param rules 规则列表
 * @param useDefaultIcon 是否启用默认图标
 * @param svgDefinitions SVG 定义列表
 * @param svgDefaults SVG 默认设定（尺寸/颜色）
 */
export function generateSnippet(
  rules: Rule[],
  useDefaultIcon: boolean,
  svgDefinitions: SvgDefinition[] = [],
  svgDefaults: SvgDefaults = { size: '1', color: '' }
): string {
  const iconRules = rules.filter((r) => r.type === 'icon')
  const hideRules = rules.filter((r) => r.type === 'hide')
  const date = new Date().toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).replace(/\//g, '-')

  let code = `/**
 * 文件树定制 CSS Snippet（图标 + 隐藏规则）
 * @author: 稻米鼠
 * @generated: ${date}
 */
`

  if (iconRules.length > 0 || useDefaultIcon) {
    code += `.nav-folder > .nav-folder-title > .nav-folder-title-content::before,
.nav-file > .nav-file-title > .nav-file-title-content::before {
  margin-right: .1rem;
}`

    if (useDefaultIcon) {
      code += generateDefaultIconCSS()
    }

    if (iconRules.length > 0) {
      code += '/** -------- 用户自定义图标 -------- */\n'
      iconRules
        .sort((a, b) => a.path.localeCompare(b.path))
        .forEach((rule) => {
          const { path, mode, iconMode } = rule
          const preMark = getAttrMark(mode)
          const selector = isFile(path)
            ? `.nav-file > .nav-file-title[data-path${preMark}="${path}"] > .nav-file-title-content::before`
            : `.nav-folder > .nav-folder-title[data-path${preMark}="${path}"] > .nav-folder-title-content::before`

          if (iconMode === 'svg') {
            // SVG 模式：使用 mask 实现
            const def = svgDefinitions.find(d => d.name === rule.svgName)
            if (!def) return  // 未找到定义则跳过
            const size = rule.svgSize || svgDefaults.size || '1'
            const color = rule.svgColor || svgDefaults.color || 'currentColor'
            const encodedSvg = encodeSvgForDataUri(def.content)
            code += `
${selector} {
  content: "";
  display: inline-block;
  width: ${size}em;
  height: ${size}em;
  background-color: ${color};
  -webkit-mask-image: url('data:image/svg+xml;utf8,${encodedSvg}');
  mask-image: url('data:image/svg+xml;utf8,${encodedSvg}');
  -webkit-mask-size: contain;
  mask-size: contain;
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-position: center;
  mask-position: center;
}`
          } else {
            // Emoji 模式：使用 content
            const emojiWithVS = rule.emoji || ''
            code += `
${selector} {
  content: "${emojiWithVS}";
}`
          }
        })
    }
  }

  if (hideRules.length > 0) {
    code += '\n/** -------- 隐藏规则 -------- */\n'
    const selectors = hideRules
      .sort((a, b) => a.path.localeCompare(b.path))
      .map(({ path, mode }) => {
        const preMark = getAttrMark(mode)
        return isFile(path)
          ? `.nav-file > .nav-file-title[data-path${preMark}="${path}"]`
          : `.nav-folder > .nav-folder-title[data-path${preMark}="${path}"]`
      })
    code += selectors.join(',\n') + ' {\n  display: none;\n}'
  }

  return code || ''
}
