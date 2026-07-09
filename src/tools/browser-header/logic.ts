/**
 * @FilePath: /src/tools/browser-header/logic.ts
 * @Description: 浏览器头截图生成器核心逻辑（URL 解析 + 颜色工具 + 预设）
 * @Author: 大橘
 * @Date: 2026-07-08
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-08
 */

// #region URL 解析
/** URL 解析结果（分段显示，域名高亮，其余 80% 透明度） */
export interface ParsedUrl {
  protocol: string   // 协议部分，如 'https://'（不显示时为空）
  domain: string     // 域名部分，如 'example.com'
  path: string       // 路径+查询+锚点，如 '/photo-viewer'
  full: string       // 完整原始 URL
}

/** 解析 URL 为分段结构（协议 / 域名 / 路径） */
export function parseUrl(url: string): ParsedUrl {
  const trimmed = url.trim()
  if (!trimmed) {
    return { protocol: '', domain: '', path: '', full: '' }
  }

  try {
    // 没有://前缀时补充协议以便 URL API 能正常解析
    const urlWithProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    const parsed = new URL(urlWithProto)
    const protocol = `${parsed.protocol}//`
    const domain = parsed.hostname
    // 路径+查询+锚点（保留根路径的 /）
    const path = parsed.pathname + parsed.search + parsed.hash
    return { protocol, domain, path, full: trimmed }
  } catch {
    // URL 解析失败，整体作为域名显示
    return { protocol: '', domain: trimmed, path: '', full: trimmed }
  }
}
// #endregion

// #region 颜色工具
/** 计算 hex 颜色的相对亮度（WCAG 公式） */
export function getLuminance(hex: string): number {
  const h = hex.replace('#', '')
  const r = parseInt(h.slice(0, 2), 16) / 255
  const g = parseInt(h.slice(2, 4), 16) / 255
  const b = parseInt(h.slice(4, 6), 16) / 255
  const rs = r <= 0.03928 ? r / 12.92 : Math.pow((r + 0.055) / 1.055, 2.4)
  const gs = g <= 0.03928 ? g / 12.92 : Math.pow((g + 0.055) / 1.055, 2.4)
  const bs = b <= 0.03928 ? b / 12.92 : Math.pow((b + 0.055) / 1.055, 2.4)
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs
}

/** 根据背景色返回合适的文字颜色（亮背景→深色文字，暗背景→浅色文字） */
export function getTextColorForBg(bgHex: string): string {
  return getLuminance(bgHex) > 0.55 ? '#1a1a2e' : '#f5f5f7'
}

/** 根据主题色返回地址栏背景色（亮主题→白，暗主题→浅灰） */
export function getAddressBgForTheme(bgHex: string): string {
  return getLuminance(bgHex) > 0.55 ? '#ffffff' : '#f0f0f5'
}

/** 根据主题色返回地址栏边框色 */
export function getAddressBorderForTheme(bgHex: string): string {
  return getLuminance(bgHex) > 0.55 ? '#d5d9e0' : '#c5c5d0'
}
// #endregion

// #region 预设颜色
/** 浏览器头部色调预设 */
export interface PresetColor {
  color: string  // hex 色值
  label: string  // 预设名称
}

export const PRESET_COLORS: PresetColor[] = [
  { color: '#dee1e6', label: 'Chrome 默认灰' },
  { color: '#4a6cf7', label: '宝蓝色' },
  { color: '#2d3436', label: '深灰黑' },
  { color: '#e8f4f8', label: '清新蓝白' },
  { color: '#ffeaa7', label: '暖黄色' },
  { color: '#dfe6e9', label: '柔和灰' },
  { color: '#fab1a0', label: '暖粉橘' },
  { color: '#81ecec', label: '薄荷青' },
  { color: '#a29bfe', label: '薰衣草紫' },
  { color: '#55efc4', label: '翡翠绿' },
]
// #endregion

// #region 下载格式
/** 下载格式类型 */
export type DownloadFormat = 'png' | 'jpg' | 'webp'

/** 下载格式选项 */
export const FORMAT_OPTIONS: { value: DownloadFormat; label: string }[] = [
  { value: 'png', label: 'PNG 无损' },
  { value: 'jpg', label: 'JPG 90%' },
  { value: 'webp', label: 'WebP 92%' },
]
// #endregion

// #region Canvas 手动绘制
/**
 * 浏览器头比例常量（所有值都是"字符宽度"的倍数）
 * charWidth = 图片宽度 / 总字符数，所有尺寸 = 比例 × charWidth
 * 这样不管图片多宽，浏览器头各元素比例始终协调
 */
export const HEADER_RATIOS = {
  // 高度
  titlebarHeight: 2.3,       // 标题栏高度
  toolbarHeight: 2.7,        // 工具栏高度
  addressBarHeight: 2.1,     // 地址栏高度
  // 按钮
  btnSize: 2,                // 导航按钮/菜单按钮直径
  btnGap: 0.5,               // 按钮间距
  // 窗口圆点
  dotSize: 0.8,              // 圆点直径
  dotGap: 0.5,               // 圆点间距
  dotStartX: 1,              // 第一个圆点距左边距离
  // 地址栏
  addressBarMinChars: 25,    // 默认地址栏字符数（URL 超长时按实际长度）
  addressBarPaddingX: 0.8,   // 地址栏内边距
  // 工具栏
  toolbarPaddingX: 0.7,      // 工具栏左右内边距
  // 外框
  mockupRadius: 0.7,         // 外框圆角
  // 图标尺寸（相对按钮大小）
  iconBack: 1.1,             // 后退箭头
  iconForward: 1.1,          // 前进箭头
  iconRefresh: 1.15,         // 刷新
  iconHome: 1,               // 主页
  iconLock: 0.8,             // 锁
  // 文字大小
  titleFontSize: 0.85,       // 标题字号
  addressFontSize: 1.0,      // 地址字号（占地址栏高度约 48%）
  menuFontSize: 1.2,         // 菜单字号
  // 其他
  forwardBtnOpacity: 0.45,   // 前进按钮透明度
  scale: 2,                  // 输出分辨率倍数（2倍高清）
}

/** lucide 图标路径数据（viewBox 0 0 24 24，stroke=currentColor） */
const ICON_PATHS = {
  arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  rotateCw: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
}

/** 系统字体栈（与 CSS body 字体保持一致） */
const FONT_STACK = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'

/** 计算后的布局尺寸（所有值已转换为实际像素） */
export interface HeaderLayout {
  charWidth: number           // 1 字符宽度的像素值（基准单位）
  width: number               // 浏览器头总宽度
  totalHeight: number         // 浏览器头总高度（含图片）
  imgHeight: number           // 图片显示高度
  titlebarHeight: number
  toolbarHeight: number
  addressBarHeight: number
  addressBarRadius: number
  addressBarWidth: number
  addressBarX: number
  addressBarY: number
  addressBarPaddingX: number
  btnSize: number
  btnGap: number
  dotSize: number
  dotGap: number
  dotStartX: number
  toolbarPaddingX: number
  mockupRadius: number
  menuBtnX: number
  iconSizes: {
    back: number
    forward: number
    refresh: number
    home: number
    lock: number
  }
  titleFontSize: number
  addressFontSize: number
  menuFontSize: number
}

/**
 * 根据图片宽度和 URL 长度计算浏览器头布局
 * 所有尺寸基于 charWidth（字符宽度）等比缩放
 */
export function computeHeaderLayout(
  imageWidth: number,
  imageNaturalHeight: number,
  urlLength: number,
): HeaderLayout {
  const R = HEADER_RATIOS
  // 地址栏字符数 = max(默认25, 实际URL长度)
  const addressChars = Math.max(R.addressBarMinChars, urlLength)

  // 工具栏总字符数 = 左padding + 4按钮 + 5间距 + 地址栏 + 菜单按钮 + 右padding
  const totalChars =
    R.toolbarPaddingX +           // 左 padding
    R.btnSize * 4 +               // 4 个导航按钮
    R.btnGap * 5 +                // 5 个间距（按钮间3 + 按钮与地址栏1 + 地址栏与菜单1）
    addressChars +                // 地址栏
    R.btnSize +                   // 菜单按钮
    R.toolbarPaddingX             // 右 padding

  // 反推 1 字符的像素宽度
  const cw = imageWidth / totalChars

  // 计算所有尺寸
  const titlebarHeight = R.titlebarHeight * cw
  const toolbarHeight = R.toolbarHeight * cw
  const addressBarHeight = R.addressBarHeight * cw
  const btnSize = R.btnSize * cw
  const btnGap = R.btnGap * cw
  const dotSize = R.dotSize * cw
  const dotGap = R.dotGap * cw
  const dotStartX = R.dotStartX * cw
  const addressBarPaddingX = R.addressBarPaddingX * cw
  const toolbarPaddingX = R.toolbarPaddingX * cw
  const mockupRadius = R.mockupRadius * cw

  // 地址栏位置
  const addressBarX = toolbarPaddingX + btnSize * 4 + btnGap * 4
  const menuBtnX = imageWidth - toolbarPaddingX - btnSize
  const addressBarWidth = addressChars * cw
  const addressBarY = titlebarHeight + (toolbarHeight - addressBarHeight) / 2
  const addressBarRadius = addressBarHeight / 2

  // 图片高度（按比例缩放）
  const imgHeight = imageWidth * (imageNaturalHeight / imageWidth)
  const totalHeight = titlebarHeight + toolbarHeight + imgHeight

  return {
    charWidth: cw,
    width: imageWidth,
    totalHeight,
    imgHeight,
    titlebarHeight,
    toolbarHeight,
    addressBarHeight,
    addressBarRadius,
    addressBarWidth,
    addressBarX,
    addressBarY,
    addressBarPaddingX,
    btnSize,
    btnGap,
    dotSize,
    dotGap,
    dotStartX,
    toolbarPaddingX,
    mockupRadius,
    menuBtnX,
    iconSizes: {
      back: R.iconBack * cw,
      forward: R.iconForward * cw,
      refresh: R.iconRefresh * cw,
      home: R.iconHome * cw,
      lock: R.iconLock * cw,
    },
    titleFontSize: R.titleFontSize * cw,
    addressFontSize: R.addressFontSize * cw,
    menuFontSize: R.menuFontSize * cw,
  }
}

/** 生成带指定颜色的 SVG 图标字符串 */
function makeIconSvg(iconPath: string, size: number, color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconPath}</svg>`
}

/** SVG 字符串转 Image 对象（用于 drawImage 绘制到 canvas） */
function svgToImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('SVG 图标加载失败'))
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  })
}

/** 绘制圆角矩形路径（不执行 fill/stroke，由调用方决定） */
function traceRoundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

/** drawBrowserHeader 的参数 */
export interface DrawHeaderOptions {
  image: HTMLImageElement       // 已加载的图片
  width: number                 // 浏览器头宽度（CSS px）
  titleText: string             // 标题栏文字
  parsedUrl: ParsedUrl          // 解析后的 URL
  showProtocol: boolean         // 是否显示协议部分
  themeColor: string            // 浏览器头部色调
  textColor: string             // 主题色上的文字色
  addressBg: string             // 地址栏背景色
  addressBorder: string         // 地址栏边框色
}

/**
 * 手动绘制浏览器头到 canvas（不依赖 html2canvas，精确控制每个元素位置）
 * 所有尺寸基于 charWidth 等比缩放，保证不同图片宽度下比例协调
 */
export async function drawBrowserHeader(opts: DrawHeaderOptions): Promise<HTMLCanvasElement> {
  const R = HEADER_RATIOS
  const scale = R.scale

  // 计算 URL 文字长度（决定地址栏宽度）
  const protocolText = opts.showProtocol ? opts.parsedUrl.protocol : ''
  const urlText = protocolText + opts.parsedUrl.domain + opts.parsedUrl.path
  const layout = computeHeaderLayout(opts.width, opts.image.naturalHeight, urlText.length)
  const L = layout

  // 创建 canvas（scale 倍分辨率）
  const canvas = document.createElement('canvas')
  canvas.width = L.width * scale
  canvas.height = L.totalHeight * scale
  const ctx = canvas.getContext('2d')!
  ctx.scale(scale, scale)

  // 裁剪为圆角区域
  traceRoundRect(ctx, 0, 0, L.width, L.totalHeight, L.mockupRadius)
  ctx.clip()

  // === 1. 白色背景 ===
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, L.width, L.totalHeight)

  // === 2. 标题栏背景 ===
  ctx.fillStyle = opts.themeColor
  ctx.fillRect(0, 0, L.width, L.titlebarHeight)

  // === 3. 三个窗口圆点 ===
  const dotCenterY = L.titlebarHeight / 2
  const dotR = L.dotSize / 2
  const dotColors = ['#ff5f57', '#febc2e', '#28c840']
  for (let i = 0; i < 3; i++) {
    const cx = L.dotStartX + dotR + i * (L.dotSize + L.dotGap)
    ctx.fillStyle = dotColors[i]
    ctx.beginPath()
    ctx.arc(cx, dotCenterY, dotR, 0, Math.PI * 2)
    ctx.fill()
  }

  // === 4. 标题文字（居中） ===
  ctx.fillStyle = opts.textColor
  ctx.font = `600 ${L.titleFontSize}px ${FONT_STACK}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(opts.titleText || '未命名图片', L.width / 2, dotCenterY)

  // === 5. 工具栏背景 ===
  const toolbarY = L.titlebarHeight
  ctx.fillStyle = opts.themeColor
  ctx.fillRect(0, toolbarY, L.width, L.toolbarHeight)

  // === 6. 加载所有 SVG 图标 ===
  const [backIcon, forwardIcon, refreshIcon, homeIcon, lockIcon] = await Promise.all([
    svgToImage(makeIconSvg(ICON_PATHS.arrowLeft, L.iconSizes.back, opts.textColor)),
    svgToImage(makeIconSvg(ICON_PATHS.arrowRight, L.iconSizes.forward, opts.textColor)),
    svgToImage(makeIconSvg(ICON_PATHS.rotateCw, L.iconSizes.refresh, opts.textColor)),
    svgToImage(makeIconSvg(ICON_PATHS.home, L.iconSizes.home, opts.textColor)),
    svgToImage(makeIconSvg(ICON_PATHS.lock, L.iconSizes.lock, '#5a5a7a')),
  ])

  // === 7. 绘制导航按钮图标 ===
  const btnCenterY = toolbarY + L.toolbarHeight / 2
  const btnStartX = L.toolbarPaddingX
  const drawIcon = (icon: HTMLImageElement, cx: number, cy: number, iconSize: number) => {
    ctx.drawImage(icon, cx - iconSize / 2, cy - iconSize / 2)
  }
  // 后退
  drawIcon(backIcon, btnStartX + L.btnSize / 2, btnCenterY, L.iconSizes.back)
  // 前进（半透明）
  ctx.globalAlpha = R.forwardBtnOpacity
  drawIcon(forwardIcon, btnStartX + L.btnSize + L.btnGap + L.btnSize / 2, btnCenterY, L.iconSizes.forward)
  ctx.globalAlpha = 1
  // 刷新
  drawIcon(refreshIcon, btnStartX + (L.btnSize + L.btnGap) * 2 + L.btnSize / 2, btnCenterY, L.iconSizes.refresh)
  // 主页
  drawIcon(homeIcon, btnStartX + (L.btnSize + L.btnGap) * 3 + L.btnSize / 2, btnCenterY, L.iconSizes.home)

  // === 8. 绘制地址栏 ===
  traceRoundRect(ctx, L.addressBarX, L.addressBarY, L.addressBarWidth, L.addressBarHeight, L.addressBarRadius)
  ctx.fillStyle = opts.addressBg
  ctx.fill()
  ctx.strokeStyle = opts.addressBorder
  ctx.lineWidth = 1
  ctx.stroke()

  // 锁图标（地址栏左侧固定位置）
  const lockX = L.addressBarX + L.addressBarPaddingX
  const lockY = L.addressBarY + (L.addressBarHeight - L.iconSizes.lock) / 2
  ctx.drawImage(lockIcon, lockX, lockY)

  // === 9. 地址栏文字（居中，分段绘制，协议/路径 80% 透明度） ===
  const domain = opts.parsedUrl.domain
  const pathPart = opts.parsedUrl.path

  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const addressCenterX = L.addressBarX + L.addressBarWidth / 2
  const addressCenterY = L.addressBarY + L.addressBarHeight / 2

  // 计算各段宽度
  ctx.font = `400 ${L.addressFontSize}px ${FONT_STACK}`
  const protocolW = ctx.measureText(protocolText).width
  const pathW = ctx.measureText(pathPart).width
  ctx.font = `500 ${L.addressFontSize}px ${FONT_STACK}`
  const domainW = ctx.measureText(domain).width
  const totalTextW = protocolW + domainW + pathW

  // 居中起始 x
  let textX = addressCenterX - totalTextW / 2

  // 协议段（80% 透明度）
  if (protocolText) {
    ctx.globalAlpha = 0.8
    ctx.font = `400 ${L.addressFontSize}px ${FONT_STACK}`
    ctx.fillStyle = '#3a3a55'
    ctx.fillText(protocolText, textX, addressCenterY)
    textX += protocolW
  }
  // 域名段（100% 不透明，加粗）
  ctx.globalAlpha = 1
  ctx.font = `500 ${L.addressFontSize}px ${FONT_STACK}`
  ctx.fillStyle = '#3a3a55'
  ctx.fillText(domain, textX, addressCenterY)
  textX += domainW
  // 路径段（80% 透明度）
  if (pathPart) {
    ctx.globalAlpha = 0.8
    ctx.font = `400 ${L.addressFontSize}px ${FONT_STACK}`
    ctx.fillStyle = '#3a3a55'
    ctx.fillText(pathPart, textX, addressCenterY)
  }
  ctx.globalAlpha = 1

  // === 10. 菜单按钮（☰ 字符） ===
  ctx.fillStyle = opts.textColor
  ctx.font = `700 ${L.menuFontSize}px ${FONT_STACK}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('\u2630', L.menuBtnX + L.btnSize / 2, btnCenterY)

  // === 11. 绘制图片内容 ===
  const contentY = L.titlebarHeight + L.toolbarHeight
  ctx.drawImage(opts.image, 0, contentY, L.width, L.imgHeight)

  return canvas
}
// #endregion
