/**
 * @FilePath: /src/tools/md2img/logic.ts
 * @Description: md2img 核心逻辑（Markdown 解析 + 分页 + html-to-image 捕获 + Canvas 合成 + 批量下载）
 * @Author: 大橘
 * @Date: 2026-07-16
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-16
 */
import MarkdownIt from 'markdown-it'
import markdownItMark from 'markdown-it-mark'
import markdownItObsidianCallouts from 'markdown-it-obsidian-callouts'
import hljs from 'highlight.js'
import { toPng } from 'html-to-image'
import JSZip from 'jszip'
import { buildThemeCSS, THEME_META, type ThemeName } from './themes'

// #region 画布与内容区域尺寸常量
export const CANVAS_W = 1080        // 画布宽度（小红书 3:4）
export const CANVAS_H = 1440        // 画布高度
export const CONTENT_W = 920         // 内容区域宽度（DOM 渲染宽度）
export const CONTENT_H = 1280        // 内容区域高度（单页内容高度）
export const MARGIN_TOP = 70         // 内容上边距（画布坐标系）
export const MARGIN_LEFT = 80        // 内容左边距
export const MARGIN_RIGHT = 80        // 内容右边距
// 页脚位置（画布坐标系）
export const FOOTER_LINE_Y = 1365    // 分割线 Y 坐标
export const FOOTER_TEXT_Y = 1393    // 文字基线 Y 坐标
export const FOOTER_LEFT_X = 80      // 页脚左边界 X
export const FOOTER_RIGHT_X = 1000   // 页脚右边界 X（CANVAS_W - MARGIN_RIGHT）
// #endregion

// #region 类型定义
/** 图片生成选项 */
export interface GenerateOptions {
  markdown: string          // Markdown 原文
  theme: ThemeName          // 主题
  author: string            // 作者名（页脚）
  charsPerLine: number      // 每行字数（决定字号）
  forceH2Break: boolean     // 是否每个 H2 强制分页
  pixelRatio: 1 | 2         // 输出像素比（1x=1080x1440, 2x=2160x2880）
}

/** 生成结果中的单页数据 */
export interface PageResult {
  blob: Blob           // 合成后的图片 Blob
  dataUrl: string      // 预览用 dataUrl
  pageNum: number       // 页码（从 1 开始）
  totalPages: number   // 总页数
}

/** front matter 提取结果 */
export interface FrontMatter {
  title: string | null     // front matter 中的 title
  author: string | null   // front matter 中的 author
  body: string             // 剥离 front matter 后的正文
}
// #endregion

// #region front matter 提取
/**
 * 从 Markdown 中提取 YAML front matter
 * 支持 title 和 author 字段，剥离 front matter 后返回正文
 */
export function extractFrontMatter(rawMd: string): FrontMatter {
  const fmMatch = rawMd.match(/^---\s*\n(.*?)\n---\s*\n?/s)
  if (!fmMatch) {
    return { title: null, author: null, body: rawMd }
  }
  const yamlBody = fmMatch[1]
  let title: string | null = null
  let author: string | null = null

  // 提取 title
  const titleMatch = yamlBody.match(/^title:\s*(.+?)\s*$/m)
  if (titleMatch) {
    title = titleMatch[1].trim().replace(/^["']|["']$/g, '')
  }
  // 提取 author
  const authorMatch = yamlBody.match(/^author:\s*(.+?)\s*$/m)
  if (authorMatch) {
    author = authorMatch[1].trim().replace(/^["']|["']$/g, '')
  }
  // 剥离 front matter，只保留正文
  const body = rawMd.slice(fmMatch[0].length)
  return { title, author, body }
}
// #endregion

// #region Markdown 解析（markdown-it + 插件链）
/**
 * 创建 markdown-it 实例
 * - html: 允许 HTML 标签
 * - linkify: 自动识别链接
 * - typographer: 排版优化
 * - highlight: highlight.js 语法高亮回调
 */
function createMarkdownRenderer(): MarkdownIt {
  /** 语法高亮回调：指定语言用对应高亮，否则自动检测 */
  function highlightCode(code: string, lang: string): string {
    if (lang && hljs.getLanguage(lang)) {
      try {
        return hljs.highlight(code, { language: lang }).value
      } catch { /* 忽略高亮错误，回退到自动检测 */ }
    }
    return hljs.highlightAuto(code).value
  }

  const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true,
    highlight: highlightCode,
  })
  // 插件链：Obsidian callouts + ==高亮== 语法
  md.use(markdownItObsidianCallouts)
  md.use(markdownItMark)
  return md
}

/** 单例 markdown-it 实例（避免重复创建） */
let mdInstance: MarkdownIt | null = null
function getMarkdownRenderer(): MarkdownIt {
  if (!mdInstance) mdInstance = createMarkdownRenderer()
  return mdInstance
}

/**
 * 将 Markdown 解析为 HTML 字符串
 * 如果 front matter 中有 title，会注入为 H1（放在正文最前面）
 */
export function renderMarkdown(markdown: string, frontTitle: string | null = null): string {
  const md = getMarkdownRenderer()
  const html = md.render(markdown)
  // 如果有 front matter title，注入为 H1
  if (frontTitle) {
    return `<h1>${escapeHtml(frontTitle)}</h1>\n${html}`
  }
  return html
}

/** HTML 转义（用于安全注入 front matter title） */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}
// #endregion

// #region 分页算法（块级 PNG + 像素扫描截断点 + 段分配）
/**
 * 分页架构概述：
 * 1. 每个顶层渲染块独立渲染为 PNG（块级 PNG，避免长图内存问题）
 * 2. 扫描 PNG 像素，找出所有"可截断 Y"（空白行带的中间位置）
 * 3. 把块按截断点切分为多个"段"——相邻截断点之间的图片区域，最小不可再分单元
 * 4. 遍历所有段，能放入当前页剩余空间就放，放不下换页——保证每页高密度
 *
 * 优点：
 * - 通用：任何元素类型都走同一路径，无需针对 ul/table/pre 分别写拆分器
 * - 精确：像素级截断，在任意空白行断开
 * - 保真：整块一次性渲染，无 DOM 拼接样式问题
 * - 内存可控：单块 PNG 通常 < 一页，峰值内存低
 *
 * 已知限制（暂不处理，假设不存在）：
 * - 单个块高度 > 一页高度时，段无法放入空页会被截断（视觉上不完整）
 * - 但实际场景中极少出现（除非代码块/表格超过 1280px 高）
 */

/** 单个段的引用：从源 PNG 中截取 [startY, endY) 区间 */
interface Segment {
  img: HTMLImageElement        // 源块 PNG 的 Image 对象
  startY: number                // 源 PNG 中的起始 Y（含）
  endY: number                  // 源 PNG 中的结束 Y（不含）
  height: number                // 段高度 = endY - startY
}

/** 一页的内容：多个段按顺序拼接 */
interface PageLayout {
  segments: Segment[]
  height: number                // 已用高度
}

/**
 * 扫描 PNG 的可截断 Y 坐标列表
 *
 * 算法：
 * - 逐行检查是否为"空白行"（行内每个像素与右侧相邻像素差异 < 阈值）
 * - 连续 ≥ MIN_BLANK_LINES 行空白 → 视为"空白带"
 * - 截断点 = 空白带的中间 Y（避免切到边界）
 * - 排除块首/块尾的空白带（截断无意义）
 *
 * @param imgData 块 PNG 的像素数据
 * @param width PNG 宽度
 * @param height PNG 高度
 * @returns 可截断 Y 坐标数组（升序）
 */
function scanBreakPoints(imgData: ImageData, width: number, height: number): number[] {
  const MIN_BLANK_LINES = 10         // 连续空白行数阈值
  const COLOR_DIFF_THRESHOLD = 8     // RGB 差异阈值（< 8 视为"无变化"）
  const EXCLUDE_EDGE_RATIO = 0.05    // 排除首尾 5% 区域的空白带

  // 排除首尾区域（块首/块尾空白截断无意义）
  const excludeStart = Math.floor(height * EXCLUDE_EDGE_RATIO)
  const excludeEnd = height - excludeStart

  /**
   * 判断指定行是否为"空白行"
   * 检查行内每个像素与右侧像素的差异，< 阈值 → 平静
   * 行内所有像素都平静 → 空白行
   * （用相邻像素差异代替 8 邻域，性能更优且效果近似；
   *   渐变背景下相邻像素差异极小，仍会被判为空白）
   */
  const isBlankLine = (y: number): boolean => {
    const rowStart = y * width * 4
    for (let x = 0; x < width - 1; x++) {
      const i = rowStart + x * 4
      // 比较 (x,y) 与 (x+1,y) 的 RGB 差异
      const dr = Math.abs(imgData.data[i] - imgData.data[i + 4])
      const dg = Math.abs(imgData.data[i + 1] - imgData.data[i + 5])
      const db = Math.abs(imgData.data[i + 2] - imgData.data[i + 6])
      if (dr > COLOR_DIFF_THRESHOLD || dg > COLOR_DIFF_THRESHOLD || db > COLOR_DIFF_THRESHOLD) {
        return false  // 发现差异显著的像素，不是空白行
      }
    }
    return true
  }

  const breakPoints: number[] = []
  let blankStart = -1  // 当前空白带起始 Y，-1 表示不在空白带中

  for (let y = 0; y < height; y++) {
    const isBlank = isBlankLine(y)

    if (isBlank && blankStart === -1) {
      // 进入空白带
      blankStart = y
    } else if (!isBlank && blankStart !== -1) {
      // 离开空白带
      const blankEnd = y
      const blankHeight = blankEnd - blankStart
      if (blankHeight >= MIN_BLANK_LINES && blankStart >= excludeStart && blankEnd <= excludeEnd) {
        // 合法的空白带，取中间 Y 作为截断点
        breakPoints.push(Math.floor((blankStart + blankEnd) / 2))
      }
      blankStart = -1
    }
  }
  // 处理块尾的空白带（如果存在）
  if (blankStart !== -1) {
    const blankEnd = height
    const blankHeight = blankEnd - blankStart
    if (blankHeight >= MIN_BLANK_LINES && blankStart >= excludeStart && blankEnd <= excludeEnd) {
      breakPoints.push(Math.floor((blankStart + blankEnd) / 2))
    }
  }

  return breakPoints
}

/**
 * 把块 PNG 按截断点切分为多个段
 * 段 = 相邻截断点之间的图片区域，最小不可再分单元
 *
 * @param img 块的 PNG Image 对象
 * @param breakPoints 块内可截断 Y 列表（升序，布局坐标）
 * @param blockHeight 块的布局高度（= img.naturalHeight / pixelRatio）
 * @returns 段数组（顺序与原块一致，坐标均为布局坐标）
 */
function splitIntoSegments(img: HTMLImageElement, breakPoints: number[], blockHeight: number): Segment[] {
  // 截断点 + 首尾边界构成段区间（全部为布局坐标，与 CONTENT_H 单位一致）
  const boundaries = [0, ...breakPoints, blockHeight]
  const segments: Segment[] = []
  for (let i = 0; i < boundaries.length - 1; i++) {
    const startY = boundaries[i]
    const endY = boundaries[i + 1]
    segments.push({
      img,
      startY,
      endY,
      height: endY - startY,
    })
  }
  return segments
}

/**
 * 将所有段分配到多个页面
 *
 * 分配规则：
 * - 段能放入当前页剩余空间 → 直接加入
 * - 段放不下但当前页有内容 → 换页
 * - 空页直接放入段（保证不出现空页，即使段高度超过页高）
 * - forceH2Break + H2 块的首段 + 当前页已有内容 → 强制换页
 *
 * @param blockSegments 所有块的段数组（按块顺序）
 * @param blockIsH2 对应块是否为 H2（用于强制分页）
 * @param forceH2Break 是否开启 H2 强制分页
 * @returns 页面布局数组
 */
function allocatePages(
  blockSegments: Segment[][],
  blockIsH2: boolean[],
  forceH2Break: boolean,
): PageLayout[] {
  const pages: PageLayout[] = []
  let currentPage: PageLayout = { segments: [], height: 0 }

  /** 提交当前页并开新页 */
  const pushPage = () => {
    pages.push(currentPage)
    currentPage = { segments: [], height: 0 }
  }

  for (let blockIdx = 0; blockIdx < blockSegments.length; blockIdx++) {
    const segments = blockSegments[blockIdx]
    const isH2Block = blockIsH2[blockIdx]

    for (let segIdx = 0; segIdx < segments.length; segIdx++) {
      const seg = segments[segIdx]
      const isH2FirstSegment = isH2Block && segIdx === 0

      // H2 强制分页：开启 + H2 首段 + 当前页已有内容
      if (forceH2Break && isH2FirstSegment && currentPage.segments.length > 0) {
        pushPage()
      }

      // 1. 能放入当前页剩余空间
      if (currentPage.height + seg.height <= CONTENT_H) {
        currentPage.segments.push(seg)
        currentPage.height += seg.height
        continue
      }

      // 2. 放不下但当前页有内容 → 换页
      if (currentPage.segments.length > 0) {
        pushPage()
      }

      // 3. 放入（可能超过页高，但避免空页；超长段极少出现）
      currentPage.segments.push(seg)
      currentPage.height += seg.height
    }
  }

  // 提交最后一页（即使为空也保留一页，避免空内容场景返回空数组）
  pages.push(currentPage)
  return pages
}
// #endregion

// #region 字号计算
/**
 * 根据每行字数计算字号
 * fontSize = CONTENT_W / charsPerLine
 */
export function computeFontSize(charsPerLine: number): number {
  return CONTENT_W / charsPerLine
}
// #endregion

// #region 字体等待
/**
 * 等待指定字号的字体加载完成
 * 确保渲染时使用正确字体，避免 fallback
 */
export async function waitForFonts(fontSize: number): Promise<void> {
  try {
    // 显式加载正文字体
    await document.fonts.load(`${fontSize}px "Noto Sans SC"`)
    await document.fonts.load(`bold ${fontSize}px "Noto Sans SC"`)
    // 代码字体
    await document.fonts.load(`${Math.round(fontSize * 0.76)}px "JetBrains Mono"`)
    // 等待所有字体就绪
    await document.fonts.ready
  } catch {
    // 字体加载失败时静默继续（使用 fallback 字体）
  }
}
// #endregion

// #region 样式内联工具
/**
 * 递归遍历元素树，把每个元素的计算样式写入内联 style 属性
 * 解决 html-to-image cloneCSSStyle 在 Chromium 中 cssText 不完整的问题
 *
 * 注意：
 * - 保留原始内联样式（追加而非覆盖）
 * - 跳过 script/style 标签
 * - 用 TreeWalker 高效遍历所有元素节点
 */
function inlineComputedStyles(root: Node): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT)
  let node: Node | null
  while ((node = walker.nextNode()) !== null) {
    const el = node as Element
    // 跳过 script 和 style 标签
    const tag = el.tagName.toLowerCase()
    if (tag === 'script' || tag === 'style') continue

    const cs = window.getComputedStyle(el)
    const cssText = cs.cssText
    if (!cssText) continue

    // 保留原始内联样式，追加计算样式
    const original = (el as HTMLElement).style.cssText
    if (original) {
      ;(el as HTMLElement).style.cssText = original + ';' + cssText
    } else {
      ;(el as HTMLElement).style.cssText = cssText
    }
  }
}
// #endregion

// #region 块级渲染（单个顶层块 → PNG Image）
/**
 * 渲染单个顶层块为 PNG Image 对象
 *
 * 创建临时容器，只放入这一个块元素，调用 toPng 得到完整块的图片
 * 容器宽度固定为 CONTENT_W，高度自适应（根据块内容）
 *
 * 关键点：
 * - themeCSS 已预解析 var()，html-to-image 克隆时可正确保留样式
 * - 容器用 absolute + left:-99999px 移出视口（不能用 opacity/visibility，
 *   会被克隆到 SVG foreignObject 导致渲染异常）
 * - toPng 的 style 选项覆盖 position/left/top，确保 clone 在 foreignObject 中正常布局
 *
 * @param blockEl 顶层块元素（会被克隆到渲染容器）
 * @param themeCSS 主题 CSS（var() 已预解析为具体值）
 * @param pixelRatio 像素比（1 或 2）
 * @returns 加载好的 HTMLImageElement（naturalWidth/naturalHeight 可用）
 */
async function renderBlockToImage(
  blockEl: Element,
  themeCSS: string,
  pixelRatio: 1 | 2,
): Promise<HTMLImageElement> {
  // 创建渲染容器（高度自适应，宽度固定为 CONTENT_W）
  const container = document.createElement('div')
  container.style.width = `${CONTENT_W}px`
  container.style.overflow = 'hidden'
  container.style.position = 'absolute'
  container.style.left = '-99999px'
  container.style.top = '0'
  container.style.pointerEvents = 'none'

  // 注入主题 CSS（html-to-image 会序列化 <style> 标签内容）
  const styleEl = document.createElement('style')
  styleEl.textContent = themeCSS
  container.appendChild(styleEl)

  // 内容包装容器（应用主题样式）
  const contentWrapper = document.createElement('div')
  contentWrapper.className = 'md2img-root'
  contentWrapper.style.width = '100%'
  contentWrapper.style.padding = '0'
  contentWrapper.style.margin = '0'
  // 关键 1：覆盖 .md2img-root 的背景色为透明
  // 原始主题 CSS 中 .md2img-root 有 background: var(--bg)，会让 PNG 有不透明背景。
  // 合成时下一段的 PNG 背景会覆盖上一段内容的最后一行（尤其当 drawY 有浮点取整偏差时）。
  // 透明背景让 PNG 只含块内容本身，合成时由 Canvas 统一填充背景色。
  contentWrapper.style.background = 'transparent'
  // 关键 2：触发 BFC 阻止子元素 margin 穿透
  // 不阻止穿透时，块元素(如 h1/p)的 margin-top/bottom 会穿透到 contentWrapper 外部，
  // 导致 PNG 高度 = 块盒子高度（不含 margin），绘制时元素之间没有间距，
  // 视觉上像"下面元素紧贴/覆盖标题"。overflow:hidden 让 contentWrapper 成为 BFC，
  // margin 被包含在 contentWrapper 内部，PNG 包含 margin（透明区域），段高度也包含 margin。
  contentWrapper.style.overflow = 'hidden'
  // 克隆块元素到内容容器（用 clone 避免污染原 DOM，后续合成时仍需原元素引用）
  contentWrapper.appendChild(blockEl.cloneNode(true))
  container.appendChild(contentWrapper)

  document.body.appendChild(container)

  try {
    // 等待两帧确保布局完成
    await new Promise<void>(r => requestAnimationFrame(() => r()))
    await new Promise<void>(r => requestAnimationFrame(() => r()))

    // 内联计算样式，确保 html-to-image 克隆时样式完整
    inlineComputedStyles(container)

    // 测量实际渲染高度（toPng 需要明确的 width/height）
    const renderHeight = contentWrapper.getBoundingClientRect().height

    const dataUrl = await toPng(container, {
      pixelRatio,
      width: CONTENT_W,
      height: Math.ceil(renderHeight),
      backgroundColor: undefined,  // 透明背景（合成时填充）
      skipFonts: true,             // 跳过字体嵌入（避免跨域样式表 cssRules 读取失败）
      // 覆盖 clone 根节点的"隐藏"样式，确保在 foreignObject 中正常渲染
      style: {
        margin: '0',
        padding: '0',
        position: 'static',
        left: 'auto',
        top: 'auto',
      },
    })

    // 转为 Image 对象（后续 drawImage 截取段区间时需要）
    const img = new Image()
    img.src = dataUrl
    await img.decode()
    return img
  } finally {
    document.body.removeChild(container)
  }
}

/**
 * 从 HTMLImageElement 提取像素数据（用于扫描截断点）
 * 创建临时 Canvas，drawImage 后 getImageData
 */
async function imageToImageData(img: HTMLImageElement): Promise<ImageData> {
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0)
  return ctx.getImageData(0, 0, canvas.width, canvas.height)
}
// #endregion

// #region Canvas 合成（背景 + 内容段拼接 + 页脚）
/**
 * 绘制页脚（分割线 + 作者 + 页码）
 * "作者"用强调色，作者名用文字色；页码用强调色加粗，总页数用文字色
 */
function drawFooter(
  ctx: CanvasRenderingContext2D,
  pageNum: number,
  totalPages: number,
  author: string,
  themeMeta: { bg: string; text: string; accent: string; border: string },
  pixelRatio: number,
  baseFontSize: number,
): void {
  // 页脚字号 = 内容字号 × 0.5（默认 21px）
  const footerFontSize = Math.round(baseFontSize * 0.5 * pixelRatio)
  const lineY = FOOTER_LINE_Y * pixelRatio
  const textY = FOOTER_TEXT_Y * pixelRatio
  const leftX = FOOTER_LEFT_X * pixelRatio
  const rightX = FOOTER_RIGHT_X * pixelRatio
  const fontStack = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif'

  // 分割线
  ctx.strokeStyle = themeMeta.border
  ctx.lineWidth = pixelRatio
  ctx.beginPath()
  ctx.moveTo(leftX, lineY)
  ctx.lineTo(rightX, lineY)
  ctx.stroke()

  // 左侧：作者（"作者"用强调色，"：稻米鼠"用文字色）
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `${footerFontSize}px ${fontStack}`
  ctx.fillStyle = themeMeta.accent
  ctx.fillText('作者', leftX, textY)
  const authorLabelWidth = ctx.measureText('作者').width
  ctx.fillStyle = themeMeta.text
  ctx.fillText(`：${author}`, leftX + authorLabelWidth, textY)

  // 右侧：页码（整体右对齐，"页码"在左用强调色加粗，" / 总数"在右用文字色）
  // 注意：textAlign='right' 时文字右边缘对齐 X，所以要先画右侧部分，再画左侧部分
  const pageNumStr = String(pageNum)

  // 1. 先画 " / 总数"（右对齐到 rightX，不加粗，文字色）
  ctx.textAlign = 'right'
  ctx.font = `${footerFontSize}px ${fontStack}`
  ctx.fillStyle = themeMeta.text
  const slashStr = ` / ${totalPages}`
  ctx.fillText(slashStr, rightX, textY)
  const slashWidth = ctx.measureText(slashStr).width

  // 2. 再画页码数字（右对齐到 rightX - slashWidth，即 " / 总数" 的左侧，加粗，强调色）
  ctx.font = `600 ${footerFontSize}px ${fontStack}`
  ctx.fillStyle = themeMeta.accent
  ctx.fillText(pageNumStr, rightX - slashWidth, textY)
}

/**
 * 合成单页：背景 + 多个段拼接 + 页脚
 *
 * 段拼接逻辑：
 * - 从 MARGIN_TOP 开始作为起始 Y
 * - 遍历所有段，从源 PNG 的 [startY, endY) 区间 drawImage 到 Canvas
 * - 段之间无间距（段定义已包含原块内的空白）
 *
 * @param segments 该页的段数组
 * @param pageNum 页码（1 起）
 * @param totalPages 总页数
 * @param author 作者名
 * @param themeName 主题
 * @param pixelRatio 像素比
 * @param baseFontSize 基础字号（用于页脚字号计算）
 */
async function compositePage(
  segments: Segment[],
  pageNum: number,
  totalPages: number,
  author: string,
  themeName: ThemeName,
  pixelRatio: 1 | 2,
  baseFontSize: number,
): Promise<HTMLCanvasElement> {
  const themeMeta = THEME_META[themeName]
  // 创建画布（pixelRatio 倍分辨率）
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_W * pixelRatio
  canvas.height = CANVAS_H * pixelRatio
  const ctx = canvas.getContext('2d')!
  ctx.scale(pixelRatio, pixelRatio)

  // 1. 填充背景色
  ctx.fillStyle = themeMeta.bg
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)

  // 2. 逐段绘制（从 MARGIN_TOP 开始垂直拼接）
  let drawY = MARGIN_TOP
  for (const seg of segments) {
    const segHeight = seg.endY - seg.startY
    // 从源 PNG 截取 [startY, endY) 区间，画到 Canvas 的 (MARGIN_LEFT, drawY)
    // 注意：源 PNG 是 pixelRatio 倍分辨率，drawImage 会自动缩放
    ctx.drawImage(
      seg.img,
      0, seg.startY * pixelRatio, seg.img.naturalWidth, segHeight * pixelRatio,  // 源
      MARGIN_LEFT, drawY, CONTENT_W, segHeight,                                   // 目标
    )
    drawY += segHeight
  }

  // 3. 绘制页脚（恢复 scale 后用原始坐标绘制）
  ctx.setTransform(1, 0, 0, 1, 0, 0)  // 重置变换，drawFooter 内部乘 pixelRatio
  drawFooter(ctx, pageNum, totalPages, author, themeMeta, pixelRatio, baseFontSize)

  return canvas
}
// #endregion

// #region Canvas 转 Blob（支持 PNG / JPG / WebP）
/** 下载格式类型 */
export type DownloadFormat = 'png' | 'jpg' | 'webp'

/** 下载格式选项 */
export const FORMAT_OPTIONS: { value: DownloadFormat; label: string }[] = [
  { value: 'png', label: 'PNG 无损' },
  { value: 'jpg', label: 'JPG 90%' },
  { value: 'webp', label: 'WebP 92%' },
]

/** 将 Canvas 导出为指定格式的 Blob */
export async function canvasToBlob(canvas: HTMLCanvasElement, format: DownloadFormat): Promise<Blob> {
  if (format === 'png') {
    // toBlob 回调参数 b 在成功时一定有值，用非空断言确保类型为 Blob
    return new Promise<Blob>(resolve => canvas.toBlob(b => resolve(b!), 'image/png'))
  }
  if (format === 'webp') {
    let blob = await new Promise<Blob | null>(resolve => canvas.toBlob(b => resolve(b), 'image/webp', 0.92))
    // 浏览器不支持 WebP 时回退为 PNG
    if (!blob || blob.type !== 'image/webp') {
      const dataUrl = canvas.toDataURL('image/webp', 0.92)
      if (dataUrl.startsWith('data:image/webp')) {
        const resp = await fetch(dataUrl)
        blob = await resp.blob()
      } else {
        return new Promise<Blob>(resolve => canvas.toBlob(b => resolve(b!), 'image/png'))
      }
    }
    return blob
  }
  // JPG 需要先填充白色背景（JPG 不支持透明）
  const jpgCanvas = document.createElement('canvas')
  jpgCanvas.width = canvas.width
  jpgCanvas.height = canvas.height
  const ctx = jpgCanvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, jpgCanvas.width, jpgCanvas.height)
  ctx.drawImage(canvas, 0, 0)
  return new Promise<Blob>(resolve => jpgCanvas.toBlob(b => resolve(b!), 'image/jpeg', 0.9))
}
// #endregion

// #region 主流程：生成所有页面图片
/**
 * 完整的图片生成流程（块级 PNG + 像素扫描截断 + 段分配 + 流式输出）
 *
 * 流程：
 * 1. Markdown → HTML → 顶层块列表
 * 2. 每个块独立渲染为 PNG Image
 * 3. 扫描 PNG 像素得到截断点 → 切分为段
 * 4. 段分配到页面（能放就放，放不下换页）—— 此时确定总页数
 * 5. 逐页 Canvas 合成，合成完一页立即通过 onPageReady 回调输出（流式显示）
 *
 * 流式设计：分页在前（快，不渲染），合成在后（慢，逐页输出）。
 * 合成完一页就调用 onPageReady，让 UI 立即显示缩略图，避免长时间空白等待。
 * 每页之间用 requestAnimationFrame 让出主线程，确保浏览器有机会渲染 UI。
 *
 * @param options 生成选项
 * @param onProgress 进度回调（current=当前页/块，total=总页数/块数，phase=阶段标识）
 * @param onPageReady 单页就绪回调（合成完一页立即调用，用于流式显示）
 * @returns 所有页面的结果数组
 */
export async function generateImages(
  options: GenerateOptions,
  onProgress?: (current: number, total: number, phase: 'rendering' | 'compositing') => void,
  onPageReady?: (page: PageResult) => void,
): Promise<PageResult[]> {
  const { markdown, theme, author, charsPerLine, forceH2Break, pixelRatio } = options

  // 1. 提取 front matter（获取 title 和 author）
  const fm = extractFrontMatter(markdown)
  // 作者优先级：front matter > 参数 > 默认值
  const finalAuthor = fm.author || author || '稻米鼠'

  // 2. 解析 Markdown 为 HTML（注入 front matter title 为 H1）
  const html = renderMarkdown(fm.body, fm.title)

  // 3. 计算字号
  const fontSize = computeFontSize(charsPerLine)

  // 4. 构建主题 CSS（var() 已预解析为具体值，避免 html-to-image 丢失变量）
  const themeCSS = buildThemeCSS(theme, fontSize, forceH2Break)

  // 5. 等待字体加载
  await waitForFonts(fontSize)

  // 6. 创建隐藏的 HTML 渲染容器（用于提取顶层块）
  const renderContainer = document.createElement('div')
  renderContainer.style.width = `${CONTENT_W}px`
  renderContainer.style.position = 'absolute'
  renderContainer.style.left = '-9999px'
  renderContainer.style.top = '0'
  renderContainer.style.visibility = 'hidden'
  // 注入主题 CSS
  const styleEl = document.createElement('style')
  styleEl.textContent = themeCSS
  renderContainer.appendChild(styleEl)
  // 内容容器（应用主题样式）
  const contentEl = document.createElement('div')
  contentEl.className = 'md2img-root'
  contentEl.style.width = '100%'
  contentEl.innerHTML = html
  renderContainer.appendChild(contentEl)
  document.body.appendChild(renderContainer)

  try {
    // 7. 等待 DOM 布局完成
    await new Promise<void>(r => requestAnimationFrame(() => r()))
    await new Promise<void>(r => requestAnimationFrame(() => r()))

    // 8. 提取顶层块列表 + 标记 H2
    const blockEls = Array.from(contentEl.children)
    const blockIsH2 = blockEls.map(el => el.tagName === 'H2')

    // 9. 逐块渲染为 PNG Image，扫描截断点，切分为段
    const allBlockSegments: Segment[][] = []
    const totalBlocks = blockEls.length
    for (let i = 0; i < totalBlocks; i++) {
      // 报告块渲染进度（阶段 1：渲染内容块）
      onProgress?.(i + 1, totalBlocks, 'rendering')
      // 关键：在渲染前让出主线程，给 Vue 机会把进度条更新 paint 到 DOM
      // renderBlockToImage 是同步阻塞操作（200-300ms），若不让出则进度条更新
      // 会在队列里堆积，直到全部渲染完才一次性 paint——视觉上就是进度条不动
      await new Promise<void>(r => requestAnimationFrame(() => r()))
      // 渲染单个块为 PNG Image
      const blockImg = await renderBlockToImage(blockEls[i], themeCSS, pixelRatio)
      // 提取像素数据
      const imgData = await imageToImageData(blockImg)
      // 扫描截断点（注意：像素坐标是 pixelRatio 倍，需转换回布局坐标）
      const breakPointsRaw = scanBreakPoints(imgData, blockImg.naturalWidth, blockImg.naturalHeight)
      // 转换为布局坐标（除以 pixelRatio），与 CONTENT_H 单位一致
      const breakPoints = breakPointsRaw.map(y => y / pixelRatio)
      // 块的布局高度（像素高 / pixelRatio），作为段的最终边界
      const blockLayoutHeight = blockImg.naturalHeight / pixelRatio
      // 按截断点切分为段
      const segments = splitIntoSegments(blockImg, breakPoints, blockLayoutHeight)
      allBlockSegments.push(segments)
    }

    // 10. 段分配到页面（此时确定总页数，无需渲染）
    const pageLayouts = allocatePages(allBlockSegments, blockIsH2, forceH2Break)
    const totalPages = pageLayouts.length

    // 11. 逐页 Canvas 合成（流式：合成完一页立即回调，让 UI 显示缩略图）
    const results: PageResult[] = []
    for (let i = 0; i < totalPages; i++) {
      // 报告合成进度（阶段 2：合成页面）
      onProgress?.(i + 1, totalPages, 'compositing')
      // 让出主线程，给 Vue 机会 paint 进度条更新（同渲染阶段）
      await new Promise<void>(r => requestAnimationFrame(() => r()))
      const canvas = await compositePage(
        pageLayouts[i].segments,
        i + 1,
        totalPages,
        finalAuthor,
        theme,
        pixelRatio,
        fontSize,
      )
      // 转为 Blob 和预览 dataUrl
      const blob = await canvasToBlob(canvas, 'png')
      const previewDataUrl = canvas.toDataURL('image/png')
      const pageResult: PageResult = { blob, dataUrl: previewDataUrl, pageNum: i + 1, totalPages }
      results.push(pageResult)
      // 流式回调：合成完一页立即通知 UI 显示
      onPageReady?.(pageResult)
      // 让出主线程，确保缩略图有机会 paint
      await new Promise<void>(r => requestAnimationFrame(() => r()))
    }
    return results
  } finally {
    // 清理渲染容器
    document.body.removeChild(renderContainer)
  }
}
// #endregion

// #region 下载工具
/** 触发文件下载 */
export function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/** 生成安全的文件名（去除非法字符） */
export function safeFileName(text: string): string {
  return (text || 'md2img')
    .replace(/[^a-zA-Z0-9\u4e00-\u9fa5\-_]/g, '-')
    .slice(0, 40)
}

/**
 * 批量下载所有页面为 ZIP
 * @param pages 页面结果数组
 * @param baseName 基础文件名（ZIP 文件名）
 * @param format 下载格式
 */
export async function downloadAllAsZip(
  pages: PageResult[],
  baseName: string,
  format: DownloadFormat,
): Promise<void> {
  const zip = new JSZip()
  const folder = zip.folder(baseName)!
  const ext = format
  for (let i = 0; i < pages.length; i++) {
    const fileName = `page-${String(i + 1).padStart(2, '0')}.${ext}`
    folder.file(fileName, pages[i].blob)
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' })
  triggerDownload(zipBlob, `${baseName}.zip`)
}
// #endregion

// #region 预设 Markdown 示例
/** 默认 Markdown 示例文本（首次打开时填充） */
export const DEFAULT_MARKDOWN = `# 欢迎使用 md2img

这是一个将 Markdown 转换为小红书图片的工具。

## 功能特性

- 支持 ==高亮标记== 语法
- 支持 Obsidian 风格提示框
- 支持代码块语法高亮
- 自动分页与页脚

## 代码示例

\`\`\`python
def hello(name: str) -> str:
    return f"Hello, {name}!"

print(hello("大橘"))
\`\`\`

## 提示框示例

> [!tip] 小贴士
> 点击"生成图片"按钮，即可将 Markdown 转换为小红书图片。

> [!warning] 注意
> 每行字数越多，字号越小；字数越少，字号越大。

## 表格示例

| 功能 | 支持 |
|------|------|
| Markdown 语法 | ✅ |
| Obsidian 扩展 | ✅ |
| 语法高亮 | ✅ |
`
// #endregion
