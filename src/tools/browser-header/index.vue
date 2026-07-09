/**
 * @FilePath: /src/tools/browser-header/index.vue
 * @Description: 浏览器头截图生成器（支持批量处理，为图片添加浏览器窗口头部）
 * @Author: 大橘
 * @Date: 2026-07-08
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-08
 */
<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { ArrowLeft, ArrowRight, RotateCw, Home, Lock, Upload, Download, X, Trash2 } from 'lucide-vue-next'
import BaseLayout from '@/components/common/BaseLayout.vue'
import { useMultiLocalStorage } from '@/composables/useLocalStorage'
import {
  parseUrl,
  getTextColorForBg,
  getAddressBgForTheme,
  getAddressBorderForTheme,
  PRESET_COLORS,
  FORMAT_OPTIONS,
  computeHeaderLayout,
  drawBrowserHeader,
  type DownloadFormat,
} from './logic'

// #region 类型定义
/** 批量图片项 */
interface BatchImage {
  id: string             // 唯一 ID
  dataUrl: string        // DataURL
  fileName: string       // 原文件名
  naturalWidth: number   // 原始宽度
  naturalHeight: number  // 原始高度
}
// #endregion

// #region 状态
/** 批量图片列表（不持久化，DataURL 过大） */
const batchImages = ref<BatchImage[]>([])
/** 当前选中的图片 ID */
const currentImageId = ref<string | null>(null)

/** 工具配置（自动存入 localStorage，打开时自动载入） */
const {
  titleText,
  urlText,
  showProtocol,
  themeColor,
  downloadFormat,
  useUniformWidth,
  uniformWidth,
} = useMultiLocalStorage('browser-header', {
  titleText: { defaultValue: '精彩图片 - 浏览器预览' },
  urlText: { defaultValue: 'https://example.com/photo-viewer' },
  showProtocol: { defaultValue: true },
  themeColor: { defaultValue: '#dee1e6' },
  downloadFormat: { defaultValue: 'jpg' as DownloadFormat },
  useUniformWidth: { defaultValue: false },
  uniformWidth: { defaultValue: 800 },
})

/** 是否正在生成下载 */
const isGenerating = ref(false)
/** 批量下载进度 */
const batchProgress = ref<{ current: number; total: number } | null>(null)

/** 拖拽悬停状态 */
const isDragOver = ref(false)
/** Toast 提示 */
const toastMessage = ref('')
const toastType = ref<'info' | 'success' | 'error'>('info')
let toastTimer: ReturnType<typeof setTimeout> | null = null

/** 文件输入引用 */
const fileInput = ref<HTMLInputElement | null>(null)
// #endregion

// #region 计算属性
/** 解析后的 URL（分段显示） */
const parsedUrl = computed(() => parseUrl(urlText.value))

/** 主题色对应的文字色 */
const textColor = computed(() => getTextColorForBg(themeColor.value))
/** 地址栏背景色 */
const addressBg = computed(() => getAddressBgForTheme(themeColor.value))
/** 地址栏边框色 */
const addressBorder = computed(() => getAddressBorderForTheme(themeColor.value))

/** 当前选中的图片对象 */
const currentImage = computed(() =>
  batchImages.value.find(img => img.id === currentImageId.value) || null,
)

/** 预览固定宽度（不随图片原始宽度变化，保证布局稳定） */
const PREVIEW_WIDTH = 700

/** 预览用的浏览器头宽度（固定值，下载时按实际宽度独立计算） */
const mockupWidthPx = computed(() => {
  // 统一宽度模式下预览也用该宽度（让用户看到实际输出效果），但限制最大 1000 避免过宽
  if (useUniformWidth.value) return Math.min(uniformWidth.value, 1000)
  return PREVIEW_WIDTH
})

/** URL 文字长度（决定地址栏宽度） */
const urlTextLength = computed(() => {
  const proto = showProtocol.value ? parsedUrl.value.protocol : ''
  return (proto + parsedUrl.value.domain + parsedUrl.value.path).length
})

/** 预览布局（与 Canvas 绘制使用同一套比例系统） */
const layout = computed(() =>
  computeHeaderLayout(
    mockupWidthPx.value,
    currentImage.value?.naturalHeight || 500,
    urlTextLength.value,
  ),
)

/** 预览容器的 CSS 变量（所有尺寸基于 --cw 字符宽度） */
const mockupStyle = computed(() => {
  const L = layout.value
  return {
    width: `${L.width}px`,
    '--cw': `${L.charWidth}px`,
    '--titlebar-h': `${L.titlebarHeight}px`,
    '--toolbar-h': `${L.toolbarHeight}px`,
    '--address-h': `${L.addressBarHeight}px`,
    '--address-radius': `${L.addressBarRadius}px`,
    '--address-w': `${L.addressBarWidth}px`,
    '--address-x': `${L.addressBarX}px`,
    '--address-y': `${L.addressBarY}px`,
    '--address-pad': `${L.addressBarPaddingX}px`,
    '--btn-size': `${L.btnSize}px`,
    '--btn-gap': `${L.btnGap}px`,
    '--dot-size': `${L.dotSize}px`,
    '--dot-gap': `${L.dotGap}px`,
    '--dot-start': `${L.dotStartX}px`,
    '--toolbar-pad': `${L.toolbarPaddingX}px`,
    '--mockup-radius': `${L.mockupRadius}px`,
    '--menu-x': `${L.menuBtnX}px`,
    '--icon-back': `${L.iconSizes.back}px`,
    '--icon-forward': `${L.iconSizes.forward}px`,
    '--icon-refresh': `${L.iconSizes.refresh}px`,
    '--icon-home': `${L.iconSizes.home}px`,
    '--icon-lock': `${L.iconSizes.lock}px`,
    '--title-fs': `${L.titleFontSize}px`,
    '--address-fs': `${L.addressFontSize}px`,
    '--menu-fs': `${L.menuFontSize}px`,
  } as Record<string, string>
})

/** 批量下载按钮文字 */
const batchButtonText = computed(() => {
  if (batchProgress.value) {
    return `生成中 ${batchProgress.value.current}/${batchProgress.value.total}`
  }
  return '批量下载全部'
})
// #endregion

// #region Toast 提示
function showToast(message: string, type: 'info' | 'success' | 'error' = 'info') {
  if (toastTimer) clearTimeout(toastTimer)
  toastMessage.value = message
  toastType.value = type
  toastTimer = setTimeout(() => {
    toastMessage.value = ''
  }, 2200)
}
// #endregion

// #region 图片上传（批量）
/** 处理多个图片文件，追加到列表 */
function handleImageFiles(files: FileList | File[]) {
  const imageFiles = Array.from(files).filter(f => f.type.match(/image\//))
  if (imageFiles.length === 0) {
    showToast('请上传有效的图片文件', 'error')
    return
  }

  let loadedCount = 0
  imageFiles.forEach((file, index) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string
      const tempImg = new Image()
      tempImg.onload = () => {
        // 追加到批量列表
        const batchImg: BatchImage = {
          id: `img-${Date.now()}-${index}`,
          dataUrl,
          fileName: file.name,
          naturalWidth: tempImg.naturalWidth,
          naturalHeight: tempImg.naturalHeight,
        }
        batchImages.value.push(batchImg)
        // 自动选中第一张
        if (!currentImageId.value) {
          currentImageId.value = batchImg.id
        }
        loadedCount++
        if (loadedCount === imageFiles.length) {
          showToast(`成功添加 ${imageFiles.length} 张图片`, 'success')
        }
      }
      tempImg.onerror = () => {
        loadedCount++
        showToast(`图片"${file.name}"加载失败`, 'error')
      }
      tempImg.src = dataUrl
    }
    reader.onerror = () => {
      loadedCount++
      showToast(`文件"${file.name}"读取失败`, 'error')
    }
    reader.readAsDataURL(file)
  })
}

/** 文件输入变化（支持多选） */
function onFileChange(e: Event) {
  const target = e.target as HTMLInputElement
  if (target.files && target.files.length > 0) {
    handleImageFiles(target.files)
    // 重置 input 以便重复选择同一文件
    target.value = ''
  }
}

/** 点击上传区域触发文件选择 */
function triggerFileInput() {
  fileInput.value?.click()
}

/** 拖拽相关事件 */
function onDragOver(e: DragEvent) {
  e.preventDefault()
  isDragOver.value = true
}
function onDragLeave(e: DragEvent) {
  e.preventDefault()
  isDragOver.value = false
}
function onDrop(e: DragEvent) {
  e.preventDefault()
  isDragOver.value = false
  if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
    handleImageFiles(e.dataTransfer.files)
  }
}
// #endregion

// #region 缩略图列表操作
/** 选中图片 */
function selectImage(id: string) {
  currentImageId.value = id
}

/** 删除单张图片 */
function removeImage(id: string) {
  const index = batchImages.value.findIndex(img => img.id === id)
  if (index > -1) {
    batchImages.value.splice(index, 1)
    // 删除的是当前选中项时，自动选第一张
    if (currentImageId.value === id) {
      currentImageId.value = batchImages.value[0]?.id || null
    }
  }
}

/** 清空全部图片 */
function clearAllImages() {
  batchImages.value = []
  currentImageId.value = null
  showToast('已清空图片列表', 'info')
}
// #endregion

// #region 主题色与预设
function applyPresetColor(color: string) {
  themeColor.value = color
}
// #endregion

// #region 下载
/** 计算指定图片的输出宽度 */
function getImageWidth(naturalWidth: number): number {
  if (useUniformWidth.value) return uniformWidth.value
  return Math.max(380, Math.min(naturalWidth, 1000))
}

/** 将 canvas 导出为指定格式的 Blob */
async function canvasToBlob(canvas: HTMLCanvasElement, format: DownloadFormat): Promise<{ blob: Blob; ext: string }> {
  if (format === 'png') {
    const blob = await new Promise<Blob>((resolve) => {
      canvas.toBlob((b) => resolve(b!), 'image/png')
    })
    return { blob, ext: 'png' }
  }
  if (format === 'webp') {
    let blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.92)
    })
    // 浏览器不支持 WebP 时回退为 PNG
    if (!blob || blob.type !== 'image/webp') {
      const dataUrl = canvas.toDataURL('image/webp', 0.92)
      if (dataUrl.startsWith('data:image/webp')) {
        const resp = await fetch(dataUrl)
        blob = await resp.blob()
      } else {
        const fallbackBlob = await new Promise<Blob>((resolve) => {
          canvas.toBlob((b) => resolve(b!), 'image/png')
        })
        return { blob: fallbackBlob, ext: 'png' }
      }
    }
    return { blob, ext: 'webp' }
  }
  // JPG 需要先填充白色背景（JPG 不支持透明）
  const jpgCanvas = document.createElement('canvas')
  jpgCanvas.width = canvas.width
  jpgCanvas.height = canvas.height
  const ctx = jpgCanvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, jpgCanvas.width, jpgCanvas.height)
  ctx.drawImage(canvas, 0, 0)
  const blob = await new Promise<Blob>((resolve) => {
    jpgCanvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.9)
  })
  return { blob, ext: 'jpg' }
}

/** 触发文件下载 */
function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/** 生成安全的文件名 */
function safeFileName(text: string): string {
  return (text || 'browser-preview')
    .replace(/[^a-zA-Z0-9\u4e00-\u9fa5\-_]/g, '-')
    .slice(0, 40)
}

/** 下载当前选中图片 */
async function handleDownload() {
  const imgData = currentImage.value
  if (!imgData) {
    showToast('请先上传一张图片', 'error')
    return
  }

  isGenerating.value = true
  try {
    const img = new Image()
    img.src = imgData.dataUrl
    await img.decode()

    const width = getImageWidth(img.naturalWidth)
    const canvas = await drawBrowserHeader({
      image: img,
      width,
      titleText: titleText.value,
      parsedUrl: parsedUrl.value,
      showProtocol: showProtocol.value,
      themeColor: themeColor.value,
      textColor: textColor.value,
      addressBg: addressBg.value,
      addressBorder: addressBorder.value,
    })

    const { blob, ext } = await canvasToBlob(canvas, downloadFormat.value)
    triggerDownload(blob, `${safeFileName(titleText.value)}.${ext}`)
    showToast(`下载成功 (${ext.toUpperCase()})`, 'success')
  } catch (err) {
    console.error('下载失败:', err)
    showToast('生成失败，请重试', 'error')
  } finally {
    isGenerating.value = false
  }
}

/** 批量下载全部图片（逐个触发，间隔 300ms 避免浏览器拦截） */
async function handleBatchDownload() {
  if (batchImages.value.length === 0) {
    showToast('请先上传图片', 'error')
    return
  }

  isGenerating.value = true
  batchProgress.value = { current: 0, total: batchImages.value.length }
  let successCount = 0

  for (let i = 0; i < batchImages.value.length; i++) {
    const imgData = batchImages.value[i]
    batchProgress.value = { current: i + 1, total: batchImages.value.length }

    try {
      const img = new Image()
      img.src = imgData.dataUrl
      await img.decode()

      const width = getImageWidth(img.naturalWidth)
      const canvas = await drawBrowserHeader({
        image: img,
        width,
        titleText: titleText.value,
        parsedUrl: parsedUrl.value,
        showProtocol: showProtocol.value,
        themeColor: themeColor.value,
        textColor: textColor.value,
        addressBg: addressBg.value,
        addressBorder: addressBorder.value,
      })

      const { blob, ext } = await canvasToBlob(canvas, downloadFormat.value)
      // 文件名：标题-序号.ext
      const fileName = `${safeFileName(titleText.value)}-${String(i + 1).padStart(2, '0')}.${ext}`
      triggerDownload(blob, fileName)
      successCount++

      // 间隔避免浏览器拦截（最后一张不需要）
      if (i < batchImages.value.length - 1) {
        await new Promise(r => setTimeout(r, 300))
      }
    } catch (err) {
      console.error(`图片 ${i + 1} 生成失败:`, err)
    }
  }

  batchProgress.value = null
  isGenerating.value = false
  showToast(`批量下载完成 (${successCount}/${batchImages.value.length})`, successCount > 0 ? 'success' : 'error')
}

/** Ctrl+Enter 快捷下载当前 */
function onKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault()
    if (currentImage.value && !isGenerating.value) {
      handleDownload()
    }
  }
}
// #endregion

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
  if (toastTimer) clearTimeout(toastTimer)
})
</script>

<template>
  <BaseLayout
    title="🖼️ 浏览器头截图生成器"
    description="为图片添加逼真的浏览器窗口头部，支持批量处理和自定义标题、网址、主题色调"
  >
    <div class="browser-header-tool">
      <!-- 设置面板 -->
      <div class="settings-panel">
        <h3 class="panel-title">⚙️ 设置面板</h3>

        <!-- 上传图片（支持多选） -->
        <div class="setting-group">
          <label class="setting-label">📷 上传图片（支持多选）</label>
          <div
            class="upload-area"
            :class="{ 'has-image': batchImages.length > 0, 'drag-over': isDragOver }"
            @click="triggerFileInput"
            @dragover="onDragOver"
            @dragleave="onDragLeave"
            @drop="onDrop"
          >
            <input
              ref="fileInput"
              type="file"
              accept="image/*"
              multiple
              class="file-input"
              @change="onFileChange"
            />
            <Upload :size="28" class="upload-icon" />
            <span class="upload-text">
              {{ batchImages.length > 0 ? `已添加 ${batchImages.length} 张，点击继续添加` : '点击上传或拖拽图片' }}
            </span>
            <span class="upload-hint">支持 JPG / PNG / WebP / GIF / SVG，可多选</span>
          </div>
          <button
            v-if="batchImages.length > 0"
            class="btn-clear"
            @click="clearAllImages"
          >
            <Trash2 :size="14" />
            <span>清空列表</span>
          </button>
        </div>

        <!-- 标题 -->
        <div class="setting-group">
          <label class="setting-label">📝 标题栏文字</label>
          <input
            v-model="titleText"
            type="text"
            class="text-input"
            placeholder="输入标题..."
          />
        </div>

        <!-- 网址 -->
        <div class="setting-group">
          <label class="setting-label">🌐 地址栏网址</label>
          <input
            v-model="urlText"
            type="text"
            class="text-input"
            placeholder="输入网址..."
          />
          <label class="checkbox-label">
            <input v-model="showProtocol" type="checkbox" />
            <span>显示协议部分 (https://)</span>
          </label>
        </div>

        <!-- 色调 -->
        <div class="setting-group">
          <label class="setting-label">🎨 浏览器头部色调</label>
          <div class="color-row">
            <input v-model="themeColor" type="color" class="color-picker" />
            <span class="color-hex">{{ themeColor }}</span>
          </div>
          <div class="preset-colors">
            <span
              v-for="preset in PRESET_COLORS"
              :key="preset.color"
              class="preset-dot"
              :class="{ active: themeColor.toLowerCase() === preset.color.toLowerCase() }"
              :style="{ background: preset.color }"
              :title="preset.label"
              @click="applyPresetColor(preset.color)"
            ></span>
          </div>
        </div>

        <!-- 统一宽度选项 -->
        <div class="setting-group">
          <label class="checkbox-label">
            <input v-model="useUniformWidth" type="checkbox" />
            <span>统一输出宽度</span>
          </label>
          <div v-if="useUniformWidth" class="uniform-width-row">
            <input
              v-model.number="uniformWidth"
              type="number"
              min="380"
              max="2000"
              step="20"
              class="width-input"
            />
            <span class="width-unit">px</span>
            <span class="width-hint">所有图片等比缩放到此宽度</span>
          </div>
        </div>

        <!-- 下载格式 -->
        <div class="setting-group">
          <label class="setting-label">💾 下载格式</label>
          <div class="format-selector">
            <button
              v-for="fmt in FORMAT_OPTIONS"
              :key="fmt.value"
              class="format-btn"
              :class="{ active: downloadFormat === fmt.value }"
              @click="downloadFormat = fmt.value"
            >{{ fmt.label }}</button>
          </div>
        </div>

        <!-- 下载按钮组 -->
        <div class="download-buttons">
          <button
            class="btn-download"
            :disabled="!currentImage || isGenerating"
            @click="handleDownload"
          >
            <Download :size="18" />
            <span>下载当前</span>
          </button>
          <button
            class="btn-batch-download"
            :disabled="batchImages.length === 0 || isGenerating"
            @click="handleBatchDownload"
          >
            <Download :size="18" />
            <span>{{ batchButtonText }}</span>
          </button>
        </div>
      </div>

      <!-- 预览区域 -->
      <div class="preview-wrapper">
        <span class="preview-label">📱 实时预览</span>
        <div class="preview-content">
          <!-- 左侧缩略图列表 -->
          <div v-if="batchImages.length > 0" class="thumbnail-list">
            <div class="thumbnail-header">
              <span>图片列表 ({{ batchImages.length }})</span>
            </div>
            <div class="thumbnail-scroll">
              <div
                v-for="img in batchImages"
                :key="img.id"
                class="thumbnail-item"
                :class="{ active: img.id === currentImageId }"
                @click="selectImage(img.id)"
              >
                <img :src="img.dataUrl" :alt="img.fileName" class="thumbnail-img" />
                <span class="thumbnail-name">{{ img.fileName }}</span>
                <span class="thumbnail-size">{{ img.naturalWidth }}×{{ img.naturalHeight }}</span>
                <button class="thumbnail-remove" title="删除" @click.stop="removeImage(img.id)">
                  <X :size="12" />
                </button>
              </div>
            </div>
          </div>

          <!-- 右侧预览 -->
          <div class="preview-scroll">
            <!-- 空状态 -->
            <div v-if="!currentImage" class="placeholder-large">
              <span class="ph-icon">🖼️</span>
              <span class="ph-text">请上传图片</span>
              <span class="ph-hint">支持批量上传，左侧列表可切换预览</span>
            </div>
            <!-- 浏览器模拟容器 -->
            <div v-else class="browser-mockup" :style="mockupStyle">
              <!-- 窗口标题栏 -->
              <div
                class="browser-titlebar"
                :style="{ backgroundColor: themeColor, color: textColor }"
              >
                <div class="window-dots">
                  <span class="window-dot dot-red"></span>
                  <span class="window-dot dot-yellow"></span>
                  <span class="window-dot dot-green"></span>
                </div>
                <span class="titlebar-title">{{ titleText || '未命名图片' }}</span>
                <div class="titlebar-spacer"></div>
              </div>

              <!-- 浏览器工具栏 -->
              <div
                class="browser-toolbar"
                :style="{ backgroundColor: themeColor, color: textColor }"
              >
                <button class="nav-btn" title="后退">
                  <ArrowLeft :size="layout.iconSizes.back" />
                </button>
                <button class="nav-btn forward-btn" title="前进">
                  <ArrowRight :size="layout.iconSizes.forward" />
                </button>
                <button class="nav-btn" title="刷新">
                  <RotateCw :size="layout.iconSizes.refresh" />
                </button>
                <button class="nav-btn" title="主页">
                  <Home :size="layout.iconSizes.home" />
                </button>
                <!-- 地址栏 -->
                <div
                  class="address-bar"
                  :style="{ backgroundColor: addressBg, borderColor: addressBorder }"
                >
                  <Lock :size="layout.iconSizes.lock" class="address-icon" />
                  <span class="address-text-wrapper">
                    <span
                      v-if="showProtocol && parsedUrl.protocol"
                      class="url-dim"
                    >{{ parsedUrl.protocol }}</span><span class="url-domain">{{ parsedUrl.domain }}</span><span
                      v-if="parsedUrl.path"
                      class="url-dim"
                    >{{ parsedUrl.path }}</span>
                  </span>
                </div>
                <!-- 三横线菜单按钮 -->
                <button class="menu-btn" title="设置菜单">
                  <span>☰</span>
                </button>
              </div>

              <!-- 图片内容区 -->
              <div class="browser-content">
                <img :src="currentImage.dataUrl" alt="上传的图片" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Toast 提示 -->
    <Transition name="toast">
      <div v-if="toastMessage" class="toast" :class="toastType">
        {{ toastMessage }}
      </div>
    </Transition>
  </BaseLayout>
</template>

<style scoped>
/* ========== 布局 ========== */
.browser-header-tool {
  display: flex;
  gap: var(--space-6);
  align-items: flex-start;
}

/* ========== 设置面板 ========== */
.settings-panel {
  background: var(--color-bg);
  border-radius: var(--radius-card);
  padding: var(--space-5);
  box-shadow: var(--shadow-md);
  border: 1px solid var(--color-border);
  width: 320px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  position: sticky;
  top: var(--space-5);
}

.panel-title {
  font-size: var(--text-lg);
  font-weight: 700;
  color: var(--color-fg);
}

.setting-group {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.setting-label {
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--color-fg-soft);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.text-input {
  width: 100%;
  padding: 10px 14px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-btn);
  font-size: var(--text-base);
  background: var(--color-bg-soft);
  color: var(--color-fg);
  transition: border-color 0.2s, box-shadow 0.2s;
  font-family: inherit;
}
.text-input:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-primary-soft);
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-sm);
  color: var(--color-fg-soft);
  cursor: pointer;
  margin-top: var(--space-1);
}
.checkbox-label input {
  cursor: pointer;
}

/* 颜色选择 */
.color-row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}
.color-picker {
  -webkit-appearance: none;
  width: 44px;
  height: 44px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-btn);
  cursor: pointer;
  background: transparent;
  padding: 2px;
}
.color-picker::-webkit-color-swatch-wrapper { padding: 0; }
.color-picker::-webkit-color-swatch { border-radius: 6px; border: none; }

.color-hex {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-fg);
  font-family: var(--font-mono);
}

.preset-colors {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
}
.preset-dot {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  cursor: pointer;
  border: 2px solid transparent;
  transition: transform 0.2s, border-color 0.2s;
  box-shadow: var(--shadow-sm);
}
.preset-dot:hover {
  transform: scale(1.15);
  border-color: var(--color-fg);
}
.preset-dot.active {
  border-color: var(--color-fg);
  box-shadow: 0 0 0 3px var(--color-primary-soft);
}

/* 上传区域 */
.upload-area {
  border: 2px dashed var(--color-border);
  border-radius: 12px;
  padding: 20px;
  text-align: center;
  cursor: pointer;
  transition: border-color 0.25s, background 0.25s;
  background: var(--color-bg-soft);
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.upload-area:hover {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}
.upload-area.has-image {
  border-style: solid;
  border-color: #27ae60;
  background: rgba(39, 174, 96, 0.08);
}
.upload-area.drag-over {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}
.file-input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}
.upload-icon {
  color: var(--color-fg-soft);
  margin-bottom: 4px;
}
.upload-text {
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--color-fg-soft);
}
.upload-hint {
  font-size: var(--text-xs);
  color: var(--color-fg-soft);
  opacity: 0.7;
}

/* 清空按钮 */
.btn-clear {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 7px 12px;
  border: 1px solid var(--color-danger);
  border-radius: var(--radius-btn);
  background: transparent;
  color: var(--color-danger);
  font-size: var(--text-xs);
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s;
  font-family: inherit;
  margin-top: var(--space-1);
}
.btn-clear:hover {
  background: var(--color-danger-soft);
}

/* 统一宽度输入 */
.uniform-width-row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-1);
  flex-wrap: wrap;
}
.width-input {
  width: 80px;
  padding: 7px 10px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-btn);
  font-size: var(--text-base);
  background: var(--color-bg-soft);
  color: var(--color-fg);
  font-family: var(--font-mono);
}
.width-input:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-primary-soft);
}
.width-unit {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-fg-soft);
}
.width-hint {
  font-size: var(--text-xs);
  color: var(--color-fg-soft);
  opacity: 0.7;
  width: 100%;
}

/* 格式选择 */
.format-selector {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.format-btn {
  flex: 1;
  min-width: 55px;
  padding: 9px 8px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-btn);
  cursor: pointer;
  font-size: var(--text-xs);
  font-weight: 600;
  background: var(--color-bg);
  color: var(--color-fg);
  transition: all 0.2s;
  font-family: inherit;
}
.format-btn:hover {
  border-color: var(--color-primary);
}
.format-btn.active {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
  color: var(--color-primary);
}

/* 下载按钮组 */
.download-buttons {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
.btn-download {
  width: 100%;
  padding: 13px 20px;
  background: var(--gradient-primary);
  color: var(--color-on-primary);
  border: none;
  border-radius: 11px;
  font-size: var(--text-base);
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.25s, box-shadow 0.25s;
  box-shadow: var(--shadow-primary);
  font-family: inherit;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
}
.btn-download:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: var(--shadow-lg);
}
.btn-download:active:not(:disabled) {
  transform: scale(0.97);
}
.btn-download:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn-batch-download {
  width: 100%;
  padding: 11px 20px;
  background: var(--color-bg);
  color: var(--color-primary);
  border: 2px solid var(--color-primary);
  border-radius: 11px;
  font-size: var(--text-sm);
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.25s, background 0.25s;
  font-family: inherit;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
}
.btn-batch-download:hover:not(:disabled) {
  background: var(--color-primary-soft);
  transform: translateY(-1px);
}
.btn-batch-download:active:not(:disabled) {
  transform: scale(0.97);
}
.btn-batch-download:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* ========== 预览区域 ========== */
.preview-wrapper {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
.preview-label {
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--color-fg-soft);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

/* 预览内容区：缩略图列表 + 预览 */
.preview-content {
  display: flex;
  gap: var(--space-3);
  align-items: stretch;
}

/* 左侧缩略图列表 */
.thumbnail-list {
  width: 160px;
  flex-shrink: 0;
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.thumbnail-header {
  padding: var(--space-2) var(--space-3);
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--color-fg-soft);
  background: var(--color-bg-soft);
  border-bottom: 1px solid var(--color-border);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.thumbnail-scroll {
  max-height: 500px;
  overflow-y: auto;
  padding: var(--space-2);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  scrollbar-width: thin;
}

/* 缩略图项 */
.thumbnail-item {
  position: relative;
  padding: var(--space-1);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-btn);
  cursor: pointer;
  transition: border-color 0.2s, background 0.2s;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.thumbnail-item:hover {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}
.thumbnail-item.active {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
  box-shadow: 0 0 0 3px var(--color-primary-soft);
}
.thumbnail-img {
  width: 100%;
  height: 80px;
  object-fit: cover;
  border-radius: var(--radius-sm);
  background: var(--color-bg-deep);
}
.thumbnail-name {
  font-size: 11px;
  font-weight: 600;
  color: var(--color-fg);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.thumbnail-size {
  font-size: 10px;
  color: var(--color-fg-soft);
  font-family: var(--font-mono);
}
.thumbnail-remove {
  position: absolute;
  top: 5px;
  right: 5px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: none;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.2s, background 0.2s;
}
.thumbnail-item:hover .thumbnail-remove {
  opacity: 1;
}
.thumbnail-remove:hover {
  background: var(--color-danger);
}

/* 右侧预览区（占满剩余空间，内部 mockup 居中） */
.preview-scroll {
  flex: 1;
  min-width: 0;
  overflow: auto;
  padding: var(--space-5);
  background: var(--color-bg-deep);
  border-radius: var(--radius-card);
  border: 1px solid var(--color-border);
  display: flex;
  justify-content: center;
  align-items: flex-start;
  scrollbar-width: thin;
}

/* 空状态占位 */
.placeholder-large {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #c0c4cf;
  gap: var(--space-2);
  padding: 80px 60px;
  text-align: center;
  width: 100%;
  min-height: 300px;
}
.placeholder-large .ph-icon { font-size: 3rem; opacity: 0.6; }
.placeholder-large .ph-text { font-size: 1rem; font-weight: 600; opacity: 0.7; }
.placeholder-large .ph-hint { font-size: var(--text-xs); opacity: 0.5; }

/* ========== 浏览器模拟容器（所有尺寸由 CSS 变量控制，与 Canvas 绘制一致） ========== */
.browser-mockup {
  display: inline-block;
  border-radius: var(--mockup-radius);
  overflow: hidden;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.18), 0 2px 6px rgba(0, 0, 0, 0.08);
  flex-shrink: 0;
  background: #ffffff;
}

/* 窗口标题栏 */
.browser-titlebar {
  display: flex;
  align-items: center;
  padding: 0 calc(var(--dot-start) + var(--dot-size) * 3 + var(--dot-gap) * 2);
  height: var(--titlebar-h);
  user-select: none;
}
.window-dots {
  display: flex;
  gap: var(--dot-gap);
  flex-shrink: 0;
}
.window-dot {
  width: var(--dot-size);
  height: var(--dot-size);
  border-radius: 50%;
  flex-shrink: 0;
}
.dot-red { background: #ff5f57; }
.dot-yellow { background: #febc2e; }
.dot-green { background: #28c840; }
.titlebar-title {
  flex: 1;
  text-align: center;
  font-size: var(--title-fs);
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  letter-spacing: 0.01em;
}
.titlebar-spacer {
  width: calc(var(--dot-size) * 3 + var(--dot-gap) * 2);
  flex-shrink: 0;
}

/* 浏览器工具栏 */
.browser-toolbar {
  display: flex;
  align-items: center;
  padding: 0 var(--toolbar-pad);
  gap: var(--btn-gap);
  height: var(--toolbar-h);
}
.nav-btn {
  width: var(--btn-size);
  height: var(--btn-size);
  border-radius: 50%;
  border: none;
  background: transparent;
  cursor: default;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: inherit;
}
.forward-btn {
  opacity: 0.45;
}

/* 地址栏 */
.address-bar {
  width: var(--address-w);
  height: var(--address-h);
  border-radius: var(--address-radius);
  position: relative;
  padding: 0 var(--address-pad);
  border: 1px solid;
  flex-shrink: 0;
}
.address-icon {
  position: absolute;
  left: var(--address-pad);
  top: 50%;
  transform: translateY(-50%);
  color: #5a5a7a;
}
.address-text-wrapper {
  display: block;
  width: 100%;
  font-size: var(--address-fs);
  color: #3a3a55;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 400;
  letter-spacing: 0.01em;
  text-align: center;
  line-height: var(--address-h);
}
.url-dim { opacity: 0.8; }
.url-domain { font-weight: 500; }

/* 菜单按钮 */
.menu-btn {
  width: var(--btn-size);
  height: var(--btn-size);
  border-radius: 50%;
  border: none;
  background: transparent;
  cursor: default;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: var(--menu-fs);
  font-weight: 700;
  color: inherit;
  line-height: 1;
}

/* 图片内容区 */
.browser-content {
  position: relative;
  line-height: 0;
  background: #f9f9fb;
  display: flex;
}
.browser-content img {
  display: block;
  width: 100%;
  height: auto;
}

/* ========== Toast ========== */
.toast {
  position: fixed;
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  padding: 12px 24px;
  border-radius: 25px;
  font-size: var(--text-sm);
  font-weight: 600;
  z-index: 9999;
  color: #fff;
  background: var(--color-fg);
  box-shadow: var(--shadow-lg);
  letter-spacing: 0.02em;
}
.toast.success { background: #27ae60; }
.toast.error { background: #ef4444; }

.toast-enter-active, .toast-leave-active {
  transition: opacity 0.3s, transform 0.3s;
}
.toast-enter-from, .toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(-10px);
}

/* ========== 响应式 ========== */
@media (max-width: 900px) {
  .browser-header-tool {
    flex-direction: column;
  }
  .settings-panel {
    width: 100%;
    position: static;
  }
  .preview-content {
    flex-direction: column;
  }
  .thumbnail-list {
    width: 100%;
  }
  .thumbnail-scroll {
    max-height: 140px;
    flex-direction: row;
    overflow-x: auto;
  }
  .thumbnail-item {
    width: 120px;
    flex-shrink: 0;
  }
}
</style>
