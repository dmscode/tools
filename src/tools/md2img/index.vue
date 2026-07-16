/**
 * @FilePath: /src/tools/md2img/index.vue
 * @Description: Markdown 转小红书图片工具（将 Markdown 转换为 3:4 比例图片，支持多主题、分页、Obsidian 语法）
 * @Author: 大橘
 * @Date: 2026-07-16
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-16
 */
<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { Download, Sparkles, Package } from 'lucide-vue-next'
import BaseLayout from '@/components/common/BaseLayout.vue'
import { useMultiLocalStorage } from '@/composables/useLocalStorage'
import {
  generateImages,
  downloadAllAsZip,
  triggerDownload,
  canvasToBlob,
  safeFileName,
  DEFAULT_MARKDOWN,
  FORMAT_OPTIONS,
  type PageResult,
  type DownloadFormat,
} from './logic'
import { THEME_OPTIONS, type ThemeName } from './themes'

// #region 类型定义
/** 像素比类型 */
type PixelRatio = 1 | 2
// #endregion

// #region 状态
/** Markdown 文本（不持久化，可能过大） */
const markdownText = ref(DEFAULT_MARKDOWN)

/** 工具配置（自动存入 localStorage，打开时自动载入） */
const {
  theme,
  author,
  charsPerLine,
  forceH2Break,
  pixelRatio,
  downloadFormat,
} = useMultiLocalStorage('md2img', {
  theme: { defaultValue: 'xhs-notion' as ThemeName },
  author: { defaultValue: '稻米鼠' },
  charsPerLine: { defaultValue: 22 },
  forceH2Break: { defaultValue: false },
  pixelRatio: { defaultValue: 2 as PixelRatio },
  downloadFormat: { defaultValue: 'png' as DownloadFormat },
})

/** 生成的页面结果列表 */
const pages = ref<PageResult[]>([])
/** 当前选中的页面索引 */
const currentPageIndex = ref(0)

/** 是否正在生成 */
const isGenerating = ref(false)
/** 生成进度（含阶段：渲染内容块 / 合成页面） */
const generateProgress = ref<{ current: number; total: number; phase: 'rendering' | 'compositing' } | null>(null)
/** 是否正在下载 */
const isDownloading = ref(false)

/** Toast 提示 */
const toastMessage = ref('')
const toastType = ref<'info' | 'success' | 'error'>('info')
let toastTimer: ReturnType<typeof setTimeout> | null = null

/** 字体是否已加载 */
let fontsLoaded = false
// #endregion

// #region 计算属性
/** 当前选中的页面 */
const currentPage = computed(() => pages.value[currentPageIndex.value] || null)

/** 生成按钮文字（根据阶段显示不同提示） */
const generateButtonText = computed(() => {
  if (isGenerating.value && generateProgress.value) {
    const { current, total, phase } = generateProgress.value
    const label = phase === 'rendering' ? '渲染内容' : '合成页面'
    return `${label} ${current}/${total}`
  }
  return '生成图片'
})

/** 每行字数范围提示 */
const charsHint = computed(() => {
  if (charsPerLine.value <= 20) return '宽松（大字号）'
  if (charsPerLine.value >= 26) return '紧凑（小字号）'
  return '标准'
})
// #endregion

// #region 字体加载
/** 动态加载 Google Fonts（Noto Sans SC + JetBrains Mono） */
function loadFonts() {
  if (fontsLoaded) return
  // 检查是否已存在 link 标签
  const existing = document.getElementById('md2img-fonts')
  if (existing) {
    fontsLoaded = true
    return
  }
  const link = document.createElement('link')
  link.id = 'md2img-fonts'
  link.rel = 'stylesheet'
  link.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;700;800&family=JetBrains+Mono:wght@400;500&display=swap'
  document.head.appendChild(link)
  fontsLoaded = true
}
// #endregion

// #region Toast 提示
function showToast(message: string, type: 'info' | 'success' | 'error' = 'info') {
  if (toastTimer) clearTimeout(toastTimer)
  toastMessage.value = message
  toastType.value = type
  toastTimer = setTimeout(() => {
    toastMessage.value = ''
  }, 2500)
}
// #endregion

// #region 生成图片
/** 生成所有页面图片 */
async function handleGenerate() {
  if (!markdownText.value.trim()) {
    showToast('请输入 Markdown 文本', 'error')
    return
  }

  isGenerating.value = true
  generateProgress.value = { current: 0, total: 0, phase: 'rendering' }
  pages.value = []
  currentPageIndex.value = 0

  try {
    const results = await generateImages(
      {
        markdown: markdownText.value,
        theme: theme.value,
        author: author.value,
        charsPerLine: charsPerLine.value,
        forceH2Break: forceH2Break.value,
        pixelRatio: pixelRatio.value,
      },
      (current, total, phase) => {
        generateProgress.value = { current, total, phase }
      },
      // 流式渲染：每页合成完立即加入数组，缩略图实时显示，避免长时间空白等待
      (page) => {
        pages.value.push(page)
      },
    )
    showToast(`生成完成，共 ${results.length} 页`, 'success')
  } catch (err) {
    console.error('生成失败:', err)
    showToast('生成失败，请重试', 'error')
  } finally {
    isGenerating.value = false
    generateProgress.value = null
  }
}
// #endregion

// #region 下载
/** dataUrl 转 Canvas（用于格式转换） */
async function dataUrlToCanvas(dataUrl: string): Promise<HTMLCanvasElement> {
  const img = new Image()
  img.src = dataUrl
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0)
  return canvas
}

/** 下载当前选中页面 */
async function handleDownloadCurrent() {
  const page = currentPage.value
  if (!page) {
    showToast('请先生成图片', 'error')
    return
  }

  isDownloading.value = true
  try {
    const ext = downloadFormat.value
    if (ext === 'png') {
      // PNG 直接下载 blob
      triggerDownload(page.blob, `${safeFileName(author.value)}-${String(page.pageNum).padStart(2, '0')}.png`)
    } else {
      // JPG / WebP 需要从 dataUrl 重建 canvas 并转换格式
      const canvas = await dataUrlToCanvas(page.dataUrl)
      const blob = await canvasToBlob(canvas, downloadFormat.value)
      triggerDownload(blob, `${safeFileName(author.value)}-${String(page.pageNum).padStart(2, '0')}.${ext}`)
    }
    showToast(`下载成功 (${ext.toUpperCase()})`, 'success')
  } catch (err) {
    console.error('下载失败:', err)
    showToast('下载失败，请重试', 'error')
  } finally {
    isDownloading.value = false
  }
}

/** 批量下载全部页面（ZIP） */
async function handleDownloadAll() {
  if (pages.value.length === 0) {
    showToast('请先生成图片', 'error')
    return
  }

  isDownloading.value = true
  try {
    // ZIP 内统一使用 PNG 格式（避免逐个转换格式耗时）
    await downloadAllAsZip(pages.value, safeFileName(author.value), 'png')
    showToast(`已下载 ${pages.value.length} 张图片 (ZIP)`, 'success')
  } catch (err) {
    console.error('批量下载失败:', err)
    showToast('批量下载失败，请重试', 'error')
  } finally {
    isDownloading.value = false
  }
}

/** Ctrl+Enter 快捷生成 */
function onKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault()
    if (!isGenerating.value) handleGenerate()
  }
}
// #endregion

// #region 缩略图操作
/** 选中页面 */
function selectPage(index: number) {
  currentPageIndex.value = index
}
// #endregion

onMounted(() => {
  loadFonts()
  document.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
  if (toastTimer) clearTimeout(toastTimer)
})
</script>

<template>
  <BaseLayout
    title="📄 Markdown 转小红书图片"
    description="将 Markdown 转换为小红书 3:4 比例图片，支持多主题、分页、Obsidian 扩展语法"
  >
    <div class="md2img-tool">
      <!-- 设置面板 -->
      <div class="settings-panel">
        <h3 class="panel-title">⚙️ 设置面板</h3>

        <!-- Markdown 输入 -->
        <div class="setting-group">
          <label class="setting-label">📝 Markdown 文本</label>
          <textarea
            v-model="markdownText"
            class="md-textarea"
            placeholder="在此输入 Markdown 文本..."
            spellcheck="false"
          ></textarea>
          <span class="char-count">{{ markdownText.length }} 字符</span>
        </div>

        <!-- 主题选择 -->
        <div class="setting-group">
          <label class="setting-label">🎨 主题</label>
          <select v-model="theme" class="select-input">
            <option
              v-for="opt in THEME_OPTIONS"
              :key="opt.value"
              :value="opt.value"
            >{{ opt.label }}</option>
          </select>
        </div>

        <!-- 作者名 -->
        <div class="setting-group">
          <label class="setting-label">✍️ 作者名（页脚）</label>
          <input
            v-model="author"
            type="text"
            class="text-input"
            placeholder="输入作者名..."
          />
        </div>

        <!-- 每行字数 -->
        <div class="setting-group">
          <label class="setting-label">
            📏 每行字数（{{ charsPerLine }}）- {{ charsHint }}
          </label>
          <input
            v-model.number="charsPerLine"
            type="range"
            min="18"
            max="30"
            step="1"
            class="range-input"
          />
          <div class="range-marks">
            <span>18（大）</span>
            <span>24</span>
            <span>30（小）</span>
          </div>
        </div>

        <!-- 强制 H2 分页 -->
        <div class="setting-group">
          <label class="checkbox-label">
            <input v-model="forceH2Break" type="checkbox" />
            <span>每个 H2 强制分页</span>
          </label>
        </div>

        <!-- 像素比 -->
        <div class="setting-group">
          <label class="setting-label">🔍 输出分辨率</label>
          <div class="format-selector">
            <button
              class="format-btn"
              :class="{ active: pixelRatio === 1 }"
              @click="pixelRatio = 1"
            >1x · 1080×1440</button>
            <button
              class="format-btn"
              :class="{ active: pixelRatio === 2 }"
              @click="pixelRatio = 2"
            >2x · 2160×2880</button>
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

        <!-- 生成与下载按钮 -->
        <div class="download-buttons">
          <button
            class="btn-generate"
            :disabled="isGenerating || !markdownText.trim()"
            @click="handleGenerate"
          >
            <Sparkles :size="18" />
            <span>{{ generateButtonText }}</span>
          </button>
          <button
            class="btn-batch-download"
            :disabled="pages.length === 0 || isDownloading"
            @click="handleDownloadAll"
          >
            <Package :size="18" />
            <span>下载全部 (ZIP)</span>
          </button>
        </div>
      </div>

      <!-- 预览区域 -->
      <div class="preview-wrapper">
        <span class="preview-label">📱 预览（3:4 小红书比例）</span>
        <div class="preview-content">
          <!-- 左侧缩略图列表 -->
          <div v-if="pages.length > 0" class="thumbnail-list">
            <div class="thumbnail-header">
              <span>页面 ({{ pages.length }})</span>
            </div>
            <div class="thumbnail-scroll">
              <div
                v-for="(page, index) in pages"
                :key="page.pageNum"
                class="thumbnail-item"
                :class="{ active: index === currentPageIndex }"
                @click="selectPage(index)"
              >
                <img :src="page.dataUrl" :alt="`第 ${page.pageNum} 页`" class="thumbnail-img" />
                <span class="thumbnail-name">第 {{ page.pageNum }} 页</span>
              </div>
            </div>
          </div>

          <!-- 右侧大图预览 -->
          <div class="preview-scroll">
            <!-- 空状态 -->
            <div v-if="pages.length === 0" class="placeholder-large">
              <span class="ph-icon">📄</span>
              <span class="ph-text">{{ isGenerating ? '正在生成...' : '点击"生成图片"开始' }}</span>
              <span class="ph-hint">Markdown 将被转换为小红书 3:4 比例图片</span>
            </div>
            <!-- 大图预览 -->
            <div v-else class="preview-image-wrapper">
              <img
                v-if="currentPage"
                :src="currentPage.dataUrl"
                :alt="`第 ${currentPage.pageNum} 页`"
                class="preview-image"
              />
              <div class="preview-actions">
                <span class="page-info">
                  第 {{ currentPage?.pageNum }} / {{ currentPage?.totalPages }} 页
                </span>
                <button
                  class="btn-download-current"
                  :disabled="isDownloading"
                  @click="handleDownloadCurrent"
                >
                  <Download :size="16" />
                  <span>下载当前</span>
                </button>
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
.md2img-tool {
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
  width: 340px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  position: sticky;
  top: var(--space-5);
  max-height: calc(100vh - var(--space-8) * 2);
  overflow-y: auto;
  scrollbar-width: thin;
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

/* Markdown 文本框 */
.md-textarea {
  width: 100%;
  height: 220px;
  padding: 10px 14px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-btn);
  font-size: var(--text-sm);
  background: var(--color-bg-soft);
  color: var(--color-fg);
  transition: border-color 0.2s, box-shadow 0.2s;
  font-family: var(--font-mono);
  resize: vertical;
  line-height: 1.6;
}
.md-textarea:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-primary-soft);
}

.char-count {
  font-size: var(--text-xs);
  color: var(--color-fg-soft);
  text-align: right;
  opacity: 0.7;
}

/* 文本输入框 */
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

/* 下拉选择框 */
.select-input {
  width: 100%;
  padding: 10px 14px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-btn);
  font-size: var(--text-base);
  background: var(--color-bg-soft);
  color: var(--color-fg);
  transition: border-color 0.2s, box-shadow 0.2s;
  font-family: inherit;
  cursor: pointer;
  appearance: none;
  background-image: url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2371717a' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 12px center;
  background-size: 14px;
  padding-right: 36px;
}
.select-input:focus {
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

/* 滑动条 */
.range-input {
  width: 100%;
  height: 6px;
  -webkit-appearance: none;
  appearance: none;
  background: var(--color-bg-deep);
  border-radius: 3px;
  outline: none;
  cursor: pointer;
}
.range-input::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--color-primary);
  cursor: pointer;
  border: 2px solid var(--color-bg);
  box-shadow: var(--shadow-sm);
  transition: transform 0.2s;
}
.range-input::-webkit-slider-thumb:hover {
  transform: scale(1.2);
}
.range-input::-moz-range-thumb {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--color-primary);
  cursor: pointer;
  border: 2px solid var(--color-bg);
  box-shadow: var(--shadow-sm);
}
.range-input:focus-visible {
  box-shadow: 0 0 0 3px var(--color-primary-soft);
}

.range-marks {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: var(--color-fg-soft);
  opacity: 0.7;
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
.format-btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* 按钮 */
.download-buttons {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
.btn-generate {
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
.btn-generate:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: var(--shadow-lg);
}
.btn-generate:active:not(:disabled) {
  transform: scale(0.97);
}
.btn-generate:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn-generate:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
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
.btn-batch-download:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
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

.preview-content {
  display: flex;
  gap: var(--space-3);
  align-items: stretch;
}

/* 左侧缩略图列表 */
.thumbnail-list {
  width: 140px;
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
  max-height: 600px;
  overflow-y: auto;
  padding: var(--space-2);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  scrollbar-width: thin;
}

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
  aspect-ratio: 3 / 4;
  object-fit: cover;
  border-radius: var(--radius-sm);
  background: var(--color-bg-deep);
}
.thumbnail-name {
  font-size: 11px;
  font-weight: 600;
  color: var(--color-fg);
  text-align: center;
}

/* 右侧预览区 */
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
  min-height: 400px;
}
.placeholder-large .ph-icon { font-size: 3rem; opacity: 0.6; }
.placeholder-large .ph-text { font-size: 1rem; font-weight: 600; opacity: 0.7; }
.placeholder-large .ph-hint { font-size: var(--text-xs); opacity: 0.5; }

/* 大图预览包装 */
.preview-image-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
}
.preview-image {
  max-height: 70vh;
  width: auto;
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-lg);
  object-fit: contain;
}
.preview-actions {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}
.page-info {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-fg-soft);
  font-family: var(--font-mono);
}
.btn-download-current {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  background: var(--color-primary);
  color: var(--color-on-primary);
  border: none;
  border-radius: var(--radius-btn);
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.2s, background 0.2s;
  font-family: inherit;
}
.btn-download-current:hover:not(:disabled) {
  background: var(--color-primary-hover);
  transform: translateY(-1px);
}
.btn-download-current:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn-download-current:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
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
  .md2img-tool {
    flex-direction: column;
  }
  .settings-panel {
    width: 100%;
    position: static;
    max-height: none;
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
    width: 80px;
    flex-shrink: 0;
  }
}
</style>
