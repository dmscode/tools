/**
 * @FilePath: /src/tools/obsidian-file-tree/index.vue
 * @Description: Obsidian 文件树定制器（图标+SVG+隐藏+彩虹 合并生成，支持两种输入模式）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-08
 */
<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useClipboard } from '@vueuse/core'
import { Copy, Check, Download, Plus, Trash2 } from 'lucide-vue-next'
import BaseLayout from '@/components/common/BaseLayout.vue'
import { generateSnippet, parseRules, rulesToText, stripVariationSelector, applyVariationSelector, encodeSvgForDataUri, isSpecialPath, resolveColorPool, DEFAULT_ICON_RULES, isDefaultRule, DEFAULT_RAINBOW } from './logic'
import type { Rule, MatchMode, RuleType, IconMode, SvgDefinition, SvgDefaults, ColorPool, RainbowConfig } from './logic'
import { gradients } from '@/data/gradients'
import { useLocalStorage } from '@/composables/useLocalStorage'

// #region 状态与计算属性
/** 下载文件名 */
const DOWNLOAD_FILENAME = 'DMS-filetree-snippet.css'

const { copy, copied } = useClipboard()

const inputMode = ref<'text' | 'form'>('form')

/**
 * 持久化规则文本（自动保存到 localStorage）
 * 使用命名空间 'obsidian-file-tree' 隔离不同工具的数据
 * 版本 '1.0.0'，数据结构变更时升级版本自动清理旧数据
 */
const savedRuleText = useLocalStorage({
  namespace: 'obsidian-file-tree',
  key: 'rules',
  version: '1.0.0',
  defaultValue: '',
})

const ruleText = ref('')

// 初始化时注入默认图标预设规则（如果启用默认图标）
const rules = ref<Rule[]>(
  DEFAULT_ICON_RULES.map(r => ({ ...r }))
)
const svgDefinitions = ref<SvgDefinition[]>([])
const svgDefaults = ref<SvgDefaults>({ size: '1', color: '' })
const useDefaultIcon = ref(true)
// 彩虹模式配置（文件夹/文件各自独立的颜色池）
const rainbow = ref<RainbowConfig>({ ...DEFAULT_RAINBOW })

// 从 localStorage 加载保存的规则（同步执行，避免 watch 干扰）
if (savedRuleText.value.trim()) {
  const { rules: parsedRules, svgDefinitions: parsedDefs, rainbow: parsedRainbow } = parseRules(savedRuleText.value)
  rules.value = parsedRules.length > 0 ? parsedRules : DEFAULT_ICON_RULES.map(r => ({ ...r }))
  svgDefinitions.value = parsedDefs
  rainbow.value = parsedRainbow
  // 同步 useDefaultIcon 状态
  useDefaultIcon.value = rules.value.some(r => isDefaultRule(r.path))
  // 同步 ruleText（供文本模式使用）
  ruleText.value = savedRuleText.value
}

const matchOptions: { label: string; value: MatchMode }[] = [
  { label: '精确匹配', value: 'exact' },
  { label: '开头匹配', value: 'start' },
  { label: '结尾匹配', value: 'end' },
  { label: '包含匹配', value: 'contains' },
]

const iconModeOptions: { label: string; value: IconMode }[] = [
  { label: '默认', value: 'default' },
  { label: 'emoji', value: 'emoji' },
  { label: '字符', value: 'char' },
  { label: 'svg', value: 'svg' },
]

/** SVG 规则数量（用于控制默认设定是否显示） */
const svgRuleCount = computed(() =>
  rules.value.filter(r => r.type === 'icon' && r.iconMode === 'svg').length
)

const output = computed(() => {
  if (inputMode.value === 'text') {
    const { rules: parsedRules, svgDefinitions: parsedDefs, rainbow: parsedRainbow } = parseRules(ruleText.value)
    return generateSnippet(parsedRules, parsedDefs, svgDefaults.value, parsedRainbow)
  }
  return generateSnippet(rules.value, svgDefinitions.value, svgDefaults.value, rainbow.value)
})
// #endregion

// #region 侦听器
// useDefaultIcon 切换时：注入/移除内置预设规则
watch(useDefaultIcon, (enabled) => {
  if (enabled) {
    // 注入缺失的预设规则（按路径判断是否已存在）
    const existingPaths = new Set(rules.value.map(r => r.path))
    const toAdd = DEFAULT_ICON_RULES
      .filter(r => !existingPaths.has(r.path))
      .map(r => ({ ...r }))
    if (toAdd.length > 0) {
      rules.value = [...toAdd, ...rules.value]
    }
  } else {
    // 移除所有内置预设规则（通过路径匹配）
    rules.value = rules.value.filter(r => !isDefaultRule(r.path))
  }
})

watch(ruleText, (text) => {
  if (inputMode.value === 'text') {
    const { rules: parsedRules, svgDefinitions: parsedDefs, rainbow: parsedRainbow } = parseRules(text)
    rules.value = parsedRules
    svgDefinitions.value = parsedDefs
    rainbow.value = parsedRainbow
    // 文本模式下保存到 localStorage
    savedRuleText.value = text
  }
})

watch([rules, svgDefinitions, rainbow], () => {
  if (inputMode.value === 'form') {
    const text = rulesToText(rules.value, svgDefinitions.value, rainbow.value)
    ruleText.value = text
    // 表单模式下保存到 localStorage
    savedRuleText.value = text
  }
}, { deep: true })
// #endregion

// #region 规则管理
function addRule() {
  const newRule: Rule = {
    id: `rule-${Date.now()}`,
    type: 'icon',
    emoji: '📂',
    iconMode: 'default',
    path: '',
    mode: 'exact',
  }
  rules.value.push(newRule)
}

function removeRule(id: string) {
  const index = rules.value.findIndex((r) => r.id === id)
  if (index > -1) {
    rules.value.splice(index, 1)
  }
}

function updateRule(id: string, field: keyof Rule, value: string | RuleType | MatchMode | IconMode) {
  const rule = rules.value.find((r) => r.id === id)
  if (rule) {
    ;(rule as any)[field] = value
    // 切换图标模式时清理无关字段
    if (field === 'iconMode') {
      if (value === 'svg') {
        rule.emoji = undefined
        if (!rule.svgName) rule.svgName = ''
      } else {
        rule.svgName = undefined
        rule.svgSize = undefined
        rule.svgColor = undefined
        if (!rule.emoji) rule.emoji = '📂'
      }
    }
  }
}

function handleEmojiInput(id: string, e: Event) {
  const target = e.target as HTMLInputElement
  const rawValue = target.value
  const stripped = stripVariationSelector(rawValue)
  const rule = rules.value.find((r) => r.id === id)
  if (rule) {
    rule.emoji = stripped
  }
}

function getDisplayEmoji(rule: Rule): string {
  return applyVariationSelector(rule.emoji || '', rule.iconMode)
}

function handleTextInput(e: Event) {
  const target = e.target as HTMLTextAreaElement
  ruleText.value = target.value
}

function switchMode(mode: 'text' | 'form') {
  inputMode.value = mode
  if (mode === 'form' && rules.value.length === 0 && ruleText.value.trim()) {
    const { rules: parsedRules, svgDefinitions: parsedDefs, rainbow: parsedRainbow } = parseRules(ruleText.value)
    rules.value = parsedRules
    svgDefinitions.value = parsedDefs
    rainbow.value = parsedRainbow
  } else if (mode === 'text') {
    ruleText.value = rulesToText(rules.value, svgDefinitions.value, rainbow.value)
  }
}
// #endregion

// #region 输出操作
async function handleCopy() {
  await copy(output.value)
}

/** 下载生成的 CSS 文件 */
function handleDownload() {
  if (!output.value.trim()) return
  const blob = new Blob([output.value], { type: 'text/css;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = DOWNLOAD_FILENAME
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

async function copyVariationSelector(selector: string) {
  await copy(selector)
}

/** 复制特殊路径到剪贴板 */
async function copySpecialPath(path: string) {
  await copy(path)
}
// #endregion

// #region SVG 定义管理
/** SVG 定义管理 */
function addSvgDefinition() {
  svgDefinitions.value.push({
    id: `svg-${Date.now()}`,
    name: '',
    content: '',
  })
}

function removeSvgDefinition(id: string) {
  const index = svgDefinitions.value.findIndex(d => d.id === id)
  if (index > -1) {
    svgDefinitions.value.splice(index, 1)
  }
}

function updateSvgDefinition(id: string, field: keyof SvgDefinition, value: string) {
  const def = svgDefinitions.value.find(d => d.id === id)
  if (def) {
    ;(def as any)[field] = value
  }
}

/** 清除单条规则的 SVG 尺寸/颜色覆盖 */
function clearSvgOverride(id: string) {
  const rule = rules.value.find(r => r.id === id)
  if (rule) {
    rule.svgSize = ''
    rule.svgColor = ''
  }
}
// #endregion

// #region 彩虹配置
/** 从渐变 CSS 字符串中解析颜色列表 */
function parseGradientColors(css: string): string[] {
  const matches = css.match(/#[0-9a-fA-F]{3,8}/g)
  return matches || []
}

/** 获取颜色池最终颜色列表（复用 logic.ts 的 resolveColorPool，处理 null 情况） */
function resolvePoolColors(pool: ColorPool | null): string[] {
  if (!pool || pool.colors.length === 0) return []
  return resolveColorPool(pool)
}

/** 启用/禁用文件夹或文件颜色池 */
function toggleRainbowPool(target: 'folder' | 'file', enabled: boolean) {
  if (enabled) {
    const pool: ColorPool = {
      colors: ['#ff6b6b', '#facc15', '#22c55e', '#3b82f6', '#a855f7'],
      isGradient: false,
      colorMode: 'background',
    }
    if (target === 'folder') rainbow.value.folderPool = pool
    else rainbow.value.filePool = pool
  } else {
    if (target === 'folder') rainbow.value.folderPool = null
    else rainbow.value.filePool = null
  }
}

/** 切换颜色池的前景/背景模式 */
function toggleRainbowColorMode(target: 'folder' | 'file', mode: 'background' | 'text' | 'border') {
  const pool = target === 'folder' ? rainbow.value.folderPool : rainbow.value.filePool
  if (pool) {
    pool.colorMode = mode
    // 切换到边框模式时，如果没有 borderConfig，初始化默认值
    if (mode === 'border' && !pool.borderConfig) {
      pool.borderConfig = { left: 'normal', right: 'normal', topBottom: 'both' }
    }
  }
}

/** 更新彩虹池的透明度 */
function updateRainbowOpacity(target: 'folder' | 'file', opacity: number) {
  const pool = target === 'folder' ? rainbow.value.folderPool : rainbow.value.filePool
  if (pool) {
    pool.opacity = opacity >= 1 ? undefined : Math.max(0, Math.min(1, opacity))
  }
}

/** 切换边框配置（左/右/上下边框的样式） */
function toggleRainbowBorderConfig(
  target: 'folder' | 'file',
  field: 'left' | 'right' | 'topBottom',
  value: 'none' | 'normal' | 'bold' | 'both' | 'bottom',
) {
  const pool = target === 'folder' ? rainbow.value.folderPool : rainbow.value.filePool
  if (pool && pool.borderConfig) {
    ;(pool.borderConfig as any)[field] = value
  }
}

/** 将文件夹配色同步到文件（或反向），使两者共用同一配色方案 */
function syncRainbowPools(from: 'folder' | 'file') {
  const source = from === 'folder' ? rainbow.value.folderPool : rainbow.value.filePool
  if (!source) return
  // 深拷贝所有设定（颜色、模式、透明度、边框配置等）
  const copy: ColorPool = {
    colors: [...source.colors],
    isGradient: source.isGradient,
    extractCount: source.extractCount,
    colorMode: source.colorMode,
    opacity: source.opacity,
    borderConfig: source.borderConfig ? { ...source.borderConfig } : undefined,
  }
  if (from === 'folder') {
    rainbow.value.filePool = copy
  } else {
    rainbow.value.folderPool = copy
  }
}

/** 向颜色池添加颜色 */
function addRainbowColor(target: 'folder' | 'file') {
  const pool = target === 'folder' ? rainbow.value.folderPool : rainbow.value.filePool
  if (pool) {
    pool.colors.push('#888888')
  }
}

/** 从颜色池删除颜色 */
function removeRainbowColor(target: 'folder' | 'file', index: number) {
  const pool = target === 'folder' ? rainbow.value.folderPool : rainbow.value.filePool
  if (pool && pool.colors.length > 1) {
    pool.colors.splice(index, 1)
  }
}

/** 更新颜色池中的颜色 */
function updateRainbowColor(target: 'folder' | 'file', index: number, value: string) {
  const pool = target === 'folder' ? rainbow.value.folderPool : rainbow.value.filePool
  if (pool) {
    pool.colors[index] = value
  }
}

/** 切换颜色来源（自定义/渐变提取） */
function toggleRainbowGradient(target: 'folder' | 'file', isGradient: boolean) {
  const pool = target === 'folder' ? rainbow.value.folderPool : rainbow.value.filePool
  if (pool) {
    pool.isGradient = isGradient
    if (isGradient && !pool.extractCount) {
      pool.extractCount = 5
    }
  }
}

/** 更新渐变提取数量 */
function updateRainbowExtractCount(target: 'folder' | 'file', count: number) {
  const pool = target === 'folder' ? rainbow.value.folderPool : rainbow.value.filePool
  if (pool) {
    pool.extractCount = Math.max(2, Math.min(20, count))
  }
}

/** 选择渐变预设，提取颜色到颜色池 */
function applyGradientPreset(target: 'folder' | 'file', gradientId: string) {
  const gradient = gradients.find(g => g.id === gradientId)
  if (!gradient) return
  const colors = parseGradientColors(gradient.css)
  if (colors.length === 0) return
  const pool = target === 'folder' ? rainbow.value.folderPool : rainbow.value.filePool
  if (pool) {
    pool.colors = colors
    pool.isGradient = true
    if (!pool.extractCount) pool.extractCount = 5
  }
}
// #endregion
</script>

<template>
  <BaseLayout
    title="🗂️ Obsidian 文件树定制器"
    description="为 Obsidian 文件树生成自定义图标和隐藏规则的 CSS Snippet"
  >
    <div class="obsidian-tool">
      <!-- 规则说明 -->
      <div class="rules-info">
        <h2 class="info-title">规则格式说明</h2>
        <div class="info-grid">
          <div class="info-card">
            <h3 class="info-card-title">📝 图标规则</h3>
            <p class="info-card-desc">以 <code>+</code> 开头，空格分隔图标和路径</p>
            <pre class="info-code">+ 📂 900_Resource</pre>
            <pre class="info-code">+ 📋 ^Notes</pre>
            <pre class="info-code">+ 📄 .md$</pre>
          </div>
          <div class="info-card">
            <h3 class="info-card-title">🎨 SVG 规则</h3>
            <p class="info-card-desc">先定义 SVG，再通过名称调用</p>
            <pre class="info-code">+ svg:folder:&lt;svg&gt;...&lt;/svg&gt;</pre>
            <pre class="info-code">+ [svg:folder] path</pre>
            <pre class="info-code">+ [svg:folder:1.2] path</pre>
            <pre class="info-code">+ [svg:folder:1:#f00] path</pre>
          </div>
          <div class="info-card">
            <h3 class="info-card-title">🔒 隐藏规则</h3>
            <p class="info-card-desc">以 <code>-</code> 开头，空格后接路径</p>
            <pre class="info-code">- .obsidian/</pre>
            <pre class="info-code">- ^000_</pre>
            <pre class="info-code">- *temp*</pre>
          </div>
          <div class="info-card">
            <h3 class="info-card-title">📍 路径匹配模式</h3>
            <ul class="match-list">
              <li><code>^abc</code> — 以 abc 开头</li>
              <li><code>abc$</code> — 以 abc 结尾</li>
              <li><code>*abc</code> — 包含 abc</li>
              <li><code>abc</code> — 精确匹配 abc</li>
            </ul>
          </div>
          <div class="info-card">
            <h3 class="info-card-title">💡 其他说明</h3>
            <ul class="match-list">
              <li>路径支持中文/英文引号包裹：<code>"path"</code>、<code>‘path’</code></li>
              <li>反斜杠会自动转换为正斜杠</li>
              <li>图标显示模式通过 <code>U+FE0E</code>/<code>U+FE0F</code> 控制（效果不一定稳定）</li>
              <li>复制控制字符：
                <button class="copy-vs-btn" @click="copyVariationSelector('\u{FE0E}')" title="U+FE0E 强制文本样式">U+FE0E</button>
                <button class="copy-vs-btn" @click="copyVariationSelector('\u{FE0F}')" title="U+FE0F 强制emoji样式">U+FE0F</button>
              </li>
              <li>SVG 定义支持多行（直到下一行以 <code>+</code> 或 <code>-</code> 开头）</li>
              <li>SVG 默认使用 <code>currentColor</code>（继承文字颜色），尺寸单位为 <code>em</code></li>
            </ul>
          </div>
          <div class="info-card">
            <h3 class="info-card-title">🎯 特殊路径</h3>
            <p class="info-card-desc">用于匹配通用文件类型，点击复制路径</p>
            <div class="special-path-list">
              <button class="special-path-btn" @click="copySpecialPath('[[[folder:open]]]')">
                <code>[[[folder:open]]]</code>
                <span>打开的文件夹</span>
              </button>
              <button class="special-path-btn" @click="copySpecialPath('[[[folder:close]]]')">
                <code>[[[folder:close]]]</code>
                <span>关闭的文件夹</span>
              </button>
              <button class="special-path-btn" @click="copySpecialPath('[[[file]]]')">
                <code>[[[file]]]</code>
                <span>所有文件</span>
              </button>
              <button class="special-path-btn" @click="copySpecialPath('[[[file:jpg|png]]]')">
                <code>[[[file:jpg|png]]]</code>
                <span>jpg 和 png 文件</span>
              </button>
              <button class="special-path-btn" @click="copySpecialPath('[[[file:md]]]')">
                <code>[[[file:md]]]</code>
                <span>md 文件</span>
              </button>
            </div>
          </div>
          <div class="info-card">
            <h3 class="info-card-title">🌈 彩虹规则</h3>
            <p class="info-card-desc">以 <code>=</code> 开头，为同级元素循环着色（背景/文字/边框）</p>
            <pre class="info-code">= #aaa|#bbb|#ccc            共用池·背景</pre>
            <pre class="info-code">= :text #aaa|#bbb/5         共用池·文字·提取5色</pre>
            <pre class="info-code">= folder #aaa|#bbb/0.3      文件夹·背景·透明度0.3</pre>
            <pre class="info-code">= file:<=> #ccc|#ddd        文件·边框·四边普通</pre>
            <pre class="info-code">= folder:<<_>> #eee/7       文件夹·边框·左右加粗+下·提取7色</pre>
            <pre class="info-code">参数: /N提取数量 /0.x透明度 顺序任意</pre>
            <pre class="info-code">边框: &lt;左 &lt;&lt;左加粗 &gt;右 &gt;&gt;右加粗 =上下 _仅下</pre>
          </div>
        </div>
      </div>

      <!-- 配置区 -->
      <div class="config-area">
        <label class="config-item">
          <input type="checkbox" v-model="useDefaultIcon" />
          <span>使用默认图标（文件夹 📂/📁，文件 📄）</span>
        </label>
      </div>

      <!-- 彩虹模式配置区 -->
      <div class="rainbow-config">
        <div class="rainbow-header">
          <span class="form-label">🌈 彩虹模式</span>
          <span class="rainbow-hint">为同级文件夹/文件循环着色，与图标不冲突</span>
        </div>

        <!-- 文件夹颜色池 -->
        <div class="rainbow-pool-section">
          <label class="rainbow-toggle">
            <input
              type="checkbox"
              :checked="rainbow.folderPool !== null"
              @change="(e) => toggleRainbowPool('folder', (e.target as HTMLInputElement).checked)"
            />
            <span>📁 文件夹彩虹</span>
          </label>
          <div v-if="rainbow.folderPool" class="rainbow-pool-config">
            <div class="rainbow-source-toggle">
              <button
                class="source-btn"
                :class="{ active: rainbow.folderPool.colorMode === 'background' }"
                @click="toggleRainbowColorMode('folder', 'background')"
              >背景色</button>
              <button
                class="source-btn"
                :class="{ active: rainbow.folderPool.colorMode === 'text' }"
                @click="toggleRainbowColorMode('folder', 'text')"
              >前景色</button>
              <button
                class="source-btn"
                :class="{ active: rainbow.folderPool.colorMode === 'border' }"
                @click="toggleRainbowColorMode('folder', 'border')"
              >边框</button>
              <span class="toggle-divider">|</span>
              <button
                class="source-btn"
                :class="{ active: !rainbow.folderPool.isGradient }"
                @click="toggleRainbowGradient('folder', false)"
              >自定义</button>
              <button
                class="source-btn"
                :class="{ active: rainbow.folderPool.isGradient }"
                @click="toggleRainbowGradient('folder', true)"
              >渐变</button>
              <span class="toggle-divider">|</span>
              <label class="opacity-label">
                透明度
                <input
                  type="number"
                  min="0"
                  max="1"
                  step="0.1"
                  class="opacity-input"
                  :value="rainbow.folderPool.opacity ?? 1"
                  @input="(e) => updateRainbowOpacity('folder', parseFloat((e.target as HTMLInputElement).value) || 1)"
                />
              </label>
              <span class="toggle-divider">|</span>
              <button
                class="copy-pool-btn"
                @click="syncRainbowPools('folder')"
                title="将文件夹配色复制到文件"
              >复制到文件🔻</button>
            </div>
            <!-- 边框配置（仅边框模式） -->
            <div v-if="rainbow.folderPool.colorMode === 'border'" class="border-config-row">
              <span class="border-config-label">左边框:</span>
              <button class="source-btn" :class="{ active: rainbow.folderPool.borderConfig?.left === 'normal' }" @click="toggleRainbowBorderConfig('folder', 'left', 'normal')">普通</button>
              <button class="source-btn" :class="{ active: rainbow.folderPool.borderConfig?.left === 'bold' }" @click="toggleRainbowBorderConfig('folder', 'left', 'bold')">加粗</button>
              <button class="source-btn" :class="{ active: rainbow.folderPool.borderConfig?.left === 'none' }" @click="toggleRainbowBorderConfig('folder', 'left', 'none')">无</button>
              <span class="toggle-divider">|</span>
              <span class="border-config-label">右边框:</span>
              <button class="source-btn" :class="{ active: rainbow.folderPool.borderConfig?.right === 'normal' }" @click="toggleRainbowBorderConfig('folder', 'right', 'normal')">普通</button>
              <button class="source-btn" :class="{ active: rainbow.folderPool.borderConfig?.right === 'bold' }" @click="toggleRainbowBorderConfig('folder', 'right', 'bold')">加粗</button>
              <button class="source-btn" :class="{ active: rainbow.folderPool.borderConfig?.right === 'none' }" @click="toggleRainbowBorderConfig('folder', 'right', 'none')">无</button>
              <span class="toggle-divider">|</span>
              <span class="border-config-label">上下边框:</span>
              <button class="source-btn" :class="{ active: rainbow.folderPool.borderConfig?.topBottom === 'both' }" @click="toggleRainbowBorderConfig('folder', 'topBottom', 'both')">上下</button>
              <button class="source-btn" :class="{ active: rainbow.folderPool.borderConfig?.topBottom === 'bottom' }" @click="toggleRainbowBorderConfig('folder', 'topBottom', 'bottom')">仅下</button>
              <button class="source-btn" :class="{ active: rainbow.folderPool.borderConfig?.topBottom === 'none' }" @click="toggleRainbowBorderConfig('folder', 'topBottom', 'none')">无</button>
            </div>
            <div v-if="!rainbow.folderPool.isGradient" class="custom-colors">
              <div v-for="(color, i) in rainbow.folderPool.colors" :key="i" class="color-item">
                <input
                  type="color"
                  :value="color"
                  @input="(e) => updateRainbowColor('folder', i, (e.target as HTMLInputElement).value)"
                />
                <input
                  type="text"
                  class="color-hex-input"
                  :value="color"
                  @input="(e) => updateRainbowColor('folder', i, (e.target as HTMLInputElement).value)"
                />
                <button
                  v-if="rainbow.folderPool.colors.length > 1"
                  class="color-remove-btn"
                  @click="removeRainbowColor('folder', i)"
                  title="删除颜色"
                ><Trash2 :size="12" /></button>
              </div>
              <button class="color-add-btn" @click="addRainbowColor('folder')">
                <Plus :size="14" />
                <span>添加颜色</span>
              </button>
            </div>
            <div v-else class="gradient-extract">
              <select @change="(e) => applyGradientPreset('folder', (e.target as HTMLSelectElement).value)">
                <option value="">选择预设渐变...</option>
                <option v-for="g in gradients" :key="g.id" :value="g.id">{{ g.id }}</option>
              </select>
              <label class="extract-count">
                提取数量
                <input
                  type="number"
                  min="2"
                  max="20"
                  :value="rainbow.folderPool.extractCount || 5"
                  @input="(e) => updateRainbowExtractCount('folder', parseInt((e.target as HTMLInputElement).value, 10) || 2)"
                />
              </label>
            </div>
            <div class="color-preview-bar">
              <span
                v-for="(color, i) in resolvePoolColors(rainbow.folderPool)"
                :key="i"
                class="preview-color"
                :style="{ backgroundColor: color }"
              ></span>
            </div>
          </div>
        </div>

        <!-- 文件颜色池 -->
        <div class="rainbow-pool-section">
          <label class="rainbow-toggle">
            <input
              type="checkbox"
              :checked="rainbow.filePool !== null"
              @change="(e) => toggleRainbowPool('file', (e.target as HTMLInputElement).checked)"
            />
            <span>📄 文件彩虹</span>
          </label>
          <div v-if="rainbow.filePool" class="rainbow-pool-config">
            <div class="rainbow-source-toggle">
              <button
                class="source-btn"
                :class="{ active: rainbow.filePool.colorMode === 'background' }"
                @click="toggleRainbowColorMode('file', 'background')"
              >背景色</button>
              <button
                class="source-btn"
                :class="{ active: rainbow.filePool.colorMode === 'text' }"
                @click="toggleRainbowColorMode('file', 'text')"
              >前景色</button>
              <button
                class="source-btn"
                :class="{ active: rainbow.filePool.colorMode === 'border' }"
                @click="toggleRainbowColorMode('file', 'border')"
              >边框</button>
              <span class="toggle-divider">|</span>
              <button
                class="source-btn"
                :class="{ active: !rainbow.filePool.isGradient }"
                @click="toggleRainbowGradient('file', false)"
              >自定义</button>
              <button
                class="source-btn"
                :class="{ active: rainbow.filePool.isGradient }"
                @click="toggleRainbowGradient('file', true)"
              >渐变</button>
              <span class="toggle-divider">|</span>
              <label class="opacity-label">
                透明度
                <input
                  type="number"
                  min="0"
                  max="1"
                  step="0.1"
                  class="opacity-input"
                  :value="rainbow.filePool.opacity ?? 1"
                  @input="(e) => updateRainbowOpacity('file', parseFloat((e.target as HTMLInputElement).value) || 1)"
                />
              </label>
              <span class="toggle-divider">|</span>
              <button
                class="copy-pool-btn"
                @click="syncRainbowPools('file')"
                title="将文件配色复制到文件夹"
              >复制到文件夹🔺</button>
            </div>
            <!-- 边框配置（仅边框模式） -->
            <div v-if="rainbow.filePool.colorMode === 'border'" class="border-config-row">
              <span class="border-config-label">左边框:</span>
              <button class="source-btn" :class="{ active: rainbow.filePool.borderConfig?.left === 'normal' }" @click="toggleRainbowBorderConfig('file', 'left', 'normal')">普通</button>
              <button class="source-btn" :class="{ active: rainbow.filePool.borderConfig?.left === 'bold' }" @click="toggleRainbowBorderConfig('file', 'left', 'bold')">加粗</button>
              <button class="source-btn" :class="{ active: rainbow.filePool.borderConfig?.left === 'none' }" @click="toggleRainbowBorderConfig('file', 'left', 'none')">无</button>
              <span class="toggle-divider">|</span>
              <span class="border-config-label">右边框:</span>
              <button class="source-btn" :class="{ active: rainbow.filePool.borderConfig?.right === 'normal' }" @click="toggleRainbowBorderConfig('file', 'right', 'normal')">普通</button>
              <button class="source-btn" :class="{ active: rainbow.filePool.borderConfig?.right === 'bold' }" @click="toggleRainbowBorderConfig('file', 'right', 'bold')">加粗</button>
              <button class="source-btn" :class="{ active: rainbow.filePool.borderConfig?.right === 'none' }" @click="toggleRainbowBorderConfig('file', 'right', 'none')">无</button>
              <span class="toggle-divider">|</span>
              <span class="border-config-label">上下边框:</span>
              <button class="source-btn" :class="{ active: rainbow.filePool.borderConfig?.topBottom === 'both' }" @click="toggleRainbowBorderConfig('file', 'topBottom', 'both')">上下</button>
              <button class="source-btn" :class="{ active: rainbow.filePool.borderConfig?.topBottom === 'bottom' }" @click="toggleRainbowBorderConfig('file', 'topBottom', 'bottom')">仅下</button>
              <button class="source-btn" :class="{ active: rainbow.filePool.borderConfig?.topBottom === 'none' }" @click="toggleRainbowBorderConfig('file', 'topBottom', 'none')">无</button>
            </div>
            <div v-if="!rainbow.filePool.isGradient" class="custom-colors">
              <div v-for="(color, i) in rainbow.filePool.colors" :key="i" class="color-item">
                <input
                  type="color"
                  :value="color"
                  @input="(e) => updateRainbowColor('file', i, (e.target as HTMLInputElement).value)"
                />
                <input
                  type="text"
                  class="color-hex-input"
                  :value="color"
                  @input="(e) => updateRainbowColor('file', i, (e.target as HTMLInputElement).value)"
                />
                <button
                  v-if="rainbow.filePool.colors.length > 1"
                  class="color-remove-btn"
                  @click="removeRainbowColor('file', i)"
                  title="删除颜色"
                ><Trash2 :size="12" /></button>
              </div>
              <button class="color-add-btn" @click="addRainbowColor('file')">
                <Plus :size="14" />
                <span>添加颜色</span>
              </button>
            </div>
            <div v-else class="gradient-extract">
              <select @change="(e) => applyGradientPreset('file', (e.target as HTMLSelectElement).value)">
                <option value="">选择预设渐变...</option>
                <option v-for="g in gradients" :key="g.id" :value="g.id">{{ g.id }}</option>
              </select>
              <label class="extract-count">
                提取数量
                <input
                  type="number"
                  min="2"
                  max="20"
                  :value="rainbow.filePool.extractCount || 5"
                  @input="(e) => updateRainbowExtractCount('file', parseInt((e.target as HTMLInputElement).value, 10) || 2)"
                />
              </label>
            </div>
            <div class="color-preview-bar">
              <span
                v-for="(color, i) in resolvePoolColors(rainbow.filePool)"
                :key="i"
                class="preview-color"
                :style="{ backgroundColor: color }"
              ></span>
            </div>
          </div>
        </div>
      </div>

      <!-- 模式切换 -->
      <div class="mode-switch">
        <button
          class="mode-btn"
          :class="{ active: inputMode === 'text' }"
          @click="switchMode('text')"
        >
          📝 规则文本
        </button>
        <button
          class="mode-btn"
          :class="{ active: inputMode === 'form' }"
          @click="switchMode('form')"
        >
          📋 逐条设定
        </button>
      </div>

      <!-- 文本模式输入 -->
      <div v-if="inputMode === 'text'" class="input-area">
        <label class="input-label">规则输入</label>
        <textarea
          class="rule-input"
          :value="ruleText"
          @input="handleTextInput"
          placeholder="输入规则，每行一条...&#10;&#10;+ svg:folder:&lt;svg viewBox=&quot;0 0 24 24&quot;&gt;&lt;path d=&quot;...&quot;/&gt;&lt;/svg&gt;&#10;+ [svg:folder] 900_Resource&#10;+ 📂 ^Notes&#10;- .obsidian/"
        ></textarea>
      </div>

      <!-- 表单模式输入 -->
      <div v-else class="form-area">
        <!-- SVG 定义区 -->
        <div class="svg-defs-section">
          <div class="form-header">
            <span class="form-label">🎨 SVG 定义</span>
            <button class="add-btn" @click="addSvgDefinition">
              <Plus :size="16" />
              <span>添加 SVG</span>
            </button>
          </div>
          <div v-if="svgDefinitions.length === 0" class="empty-tip small">
            <p>暂无 SVG 定义，点击「添加 SVG」开始创建</p>
          </div>
          <div v-else class="svg-defs-list">
            <div v-for="def in svgDefinitions" :key="def.id" class="svg-def-row">
              <div class="svg-def-header">
                <input
                  type="text"
                  class="svg-name-input"
                  :value="def.name"
                  @input="(e) => updateSvgDefinition(def.id, 'name', (e.target as HTMLInputElement).value)"
                  placeholder="SVG 名称（如 folder）"
                />
                <div class="svg-preview" v-if="def.content.trim()">
                  <div 
                    class="svg-preview-inner"
                    :style="{
                      WebkitMaskImage: `url('data:image/svg+xml;utf8,${encodeSvgForDataUri(def.content)}')`,
                      maskImage: `url('data:image/svg+xml;utf8,${encodeSvgForDataUri(def.content)}')`,
                      backgroundColor: 'var(--color-fg)'
                    }"
                  ></div>
                </div>
                <button class="delete-btn" @click="removeSvgDefinition(def.id)" title="删除">
                  <Trash2 :size="14" />
                </button>
              </div>
              <textarea
                class="svg-content-input"
                :value="def.content"
                @input="(e) => updateSvgDefinition(def.id, 'content', (e.target as HTMLTextAreaElement).value)"
                placeholder="<svg viewBox='0 0 24 24'>...</svg>"
              ></textarea>
            </div>
          </div>
        </div>

        <!-- SVG 默认设定（两条以上 SVG 规则时显示） -->
        <div v-if="svgRuleCount >= 2" class="svg-defaults">
          <span class="svg-defaults-label">SVG 默认设定：</span>
          <div class="svg-preview" v-if="svgDefinitions.some(d => d.content.trim())">
            <div 
              class="svg-preview-inner"
              :style="{
                WebkitMaskImage: `url('data:image/svg+xml;utf8,${encodeSvgForDataUri(svgDefinitions.find(d => d.content.trim())!.content)}')`,
                maskImage: `url('data:image/svg+xml;utf8,${encodeSvgForDataUri(svgDefinitions.find(d => d.content.trim())!.content)}')`,
                width: `${svgDefaults.size || '1'}em`,
                height: `${svgDefaults.size || '1'}em`,
                backgroundColor: svgDefaults.color || 'var(--color-fg)'
              }"
            ></div>
          </div>
          <label class="svg-defaults-item">
            尺寸
            <input
              type="text"
              class="svg-defaults-input"
              v-model="svgDefaults.size"
              placeholder="1"
            />
            em
          </label>
          <label class="svg-defaults-item">
            颜色
            <input
              type="text"
              class="svg-defaults-input"
              v-model="svgDefaults.color"
              placeholder="currentColor"
            />
          </label>
        </div>

        <!-- 规则列表 -->
        <div class="form-header">
          <span class="form-label">规则列表</span>
          <button class="add-btn" @click="addRule">
            <Plus :size="16" />
            <span>添加规则</span>
          </button>
        </div>

        <div class="rules-list">
          <template v-for="rule in rules" :key="rule.id">
            <div class="rule-row">
              <div class="rule-cell type-cell">
                <button
                  class="type-switch"
                  :class="{ hide: rule.type === 'hide' }"
                  @click="updateRule(rule.id, 'type', rule.type === 'icon' ? 'hide' : 'icon')"
                >
                  {{ rule.type === 'icon' ? '📝图标' : '🔒隐藏' }}
                </button>
              </div>

              <div v-if="rule.type === 'icon'" class="rule-cell icon-mode-cell">
                <select
                  class="icon-mode-select"
                  :value="rule.iconMode"
                  @change="(e) => updateRule(rule.id, 'iconMode', (e.target as HTMLSelectElement).value as IconMode)"
                >
                  <option v-for="opt in iconModeOptions" :key="opt.value" :value="opt.value">
                    {{ opt.label }}
                  </option>
                </select>
              </div>

              <div v-if="rule.type === 'icon' && rule.iconMode === 'svg'" class="rule-cell svg-name-cell">
                <input
                  type="text"
                  class="svg-call-name"
                  :value="rule.svgName"
                  @input="(e) => updateRule(rule.id, 'svgName', (e.target as HTMLInputElement).value)"
                  placeholder="SVG 名称"
                  list="svg-names-list"
                />
                <datalist id="svg-names-list">
                  <option v-for="def in svgDefinitions" :key="def.id" :value="def.name" />
                </datalist>
              </div>

              <div v-else-if="rule.type === 'icon'" class="rule-cell icon-group">
                <input
                  type="text"
                  class="emoji-input"
                  :value="getDisplayEmoji(rule)"
                  @input="(e) => handleEmojiInput(rule.id, e)"
                  placeholder="图标"
                />
              </div>

              <div class="rule-cell path-cell">
                <input
                  type="text"
                  class="path-input"
                  :value="rule.path"
                  @input="(e) => updateRule(rule.id, 'path', (e.target as HTMLInputElement).value)"
                  placeholder="路径"
                />
              </div>

              <div class="rule-cell mode-cell">
                <select
                  class="mode-select"
                  :class="{ disabled: isSpecialPath(rule.path) }"
                  :value="rule.mode"
                  :disabled="isSpecialPath(rule.path)"
                  @change="(e) => updateRule(rule.id, 'mode', (e.target as HTMLSelectElement).value as MatchMode)"
                  :title="isSpecialPath(rule.path) ? '特殊路径无需匹配模式' : ''"
                >
                  <option v-for="opt in matchOptions" :key="opt.value" :value="opt.value">
                    {{ opt.label }}
                  </option>
                </select>
              </div>

              <div class="rule-cell action-cell">
                <button class="delete-btn" @click="removeRule(rule.id)" title="删除">
                  <Trash2 :size="14" />
                </button>
              </div>
            </div>

            <!-- SVG 单独设定行 -->
            <div v-if="rule.type === 'icon' && rule.iconMode === 'svg'" class="svg-overrides-row">
              <span class="svg-overrides-label">单独设定：</span>
              <div class="svg-preview" v-if="rule.svgName">
                <div 
                  class="svg-preview-inner"
                  :style="{
                    WebkitMaskImage: `url('data:image/svg+xml;utf8,${encodeSvgForDataUri(svgDefinitions.find(d => d.name === rule.svgName)?.content || '')}')`,
                    maskImage: `url('data:image/svg+xml;utf8,${encodeSvgForDataUri(svgDefinitions.find(d => d.name === rule.svgName)?.content || '')}')`,
                    width: `${rule.svgSize || svgDefaults.size || '1'}em`,
                    height: `${rule.svgSize || svgDefaults.size || '1'}em`,
                    backgroundColor: rule.svgColor || svgDefaults.color || 'var(--color-fg)'
                  }"
                ></div>
              </div>
              <label class="svg-overrides-item">
                尺寸
                <input
                  type="text"
                  class="svg-overrides-input"
                  :value="rule.svgSize"
                  @input="(e) => updateRule(rule.id, 'svgSize', (e.target as HTMLInputElement).value)"
                  placeholder="默认"
                />
                em
              </label>
              <label class="svg-overrides-item">
                颜色
                <input
                  type="text"
                  class="svg-overrides-input"
                  :value="rule.svgColor"
                  @input="(e) => updateRule(rule.id, 'svgColor', (e.target as HTMLInputElement).value)"
                  placeholder="默认"
                />
              </label>
              <button
                v-if="rule.svgSize || rule.svgColor"
                class="clear-overrides-btn"
                @click="clearSvgOverride(rule.id)"
              >
                清除
              </button>
            </div>
          </template>

          <div v-if="rules.length === 0" class="empty-tip">
            <p>暂无规则，点击「添加规则」开始创建</p>
          </div>
        </div>
      </div>

      <!-- 输出区域（终端风格） -->
      <div class="output-area">
        <div class="output-header">
          <div class="terminal-dots">
            <span class="dot dot-red"></span>
            <span class="dot dot-yellow"></span>
            <span class="dot dot-green"></span>
          </div>
          <span class="output-label">DMS-filetree-snippet.css</span>
          <div class="output-actions">
            <button class="copy-btn" @click="handleCopy" :disabled="!output.trim()" :title="'复制'">
              <Check v-if="copied" :size="16" />
              <Copy v-else :size="16" />
              <span class="btn-text">{{ copied ? '已复制' : '复制' }}</span>
            </button>
            <button class="copy-btn" @click="handleDownload" :disabled="!output.trim()" :title="'下载'">
              <Download :size="16" />
              <span class="btn-text">下载</span>
            </button>
          </div>
        </div>
        <pre class="output-code"><code>{{ output || '生成的 CSS 将显示在这里...' }}</code></pre>
      </div>
    </div>
  </BaseLayout>
</template>

<style scoped>
/* #region 工具容器 */
.obsidian-tool {
  max-width: 800px;
  margin: 0 auto;
}
/* #endregion */

/* #region 规则说明区 */
.rules-info {
  margin-bottom: var(--space-6);
  padding: var(--space-4);
  border-radius: var(--radius-btn);
  background-color: var(--color-bg-soft);
}

.info-title {
  font-size: var(--text-xl);
  font-weight: 600;
  color: var(--color-fg);
  margin: 0 0 var(--space-4);
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: var(--space-4);
}

.info-card {
  padding: var(--space-4);
  border-radius: var(--radius-btn);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg);
  box-shadow: var(--shadow-sm);
  border-left: 3px solid var(--color-primary);
  transition: box-shadow 0.2s ease, transform 0.2s ease;
}

.info-card:hover {
  box-shadow: var(--shadow-md);
  transform: translateY(-1px);
}

.info-card:nth-child(2) {
  border-left-color: var(--color-group-obsidian);
}

.info-card:nth-child(3) {
  border-left-color: var(--color-danger);
}

.info-card:nth-child(4) {
  border-left-color: var(--color-group-dev);
}

.info-card:nth-child(5) {
  border-left-color: var(--color-group-text);
}

.info-card:nth-child(6) {
  border-left-color: var(--color-group-calc);
}

.info-card:nth-child(7) {
  border-left-color: var(--color-group-code);
}

.info-card-title {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--color-fg);
  margin: 0 0 var(--space-2);
}

.info-card-desc {
  font-size: var(--text-sm);
  color: var(--color-fg-soft);
  margin: 0 0 var(--space-3);
  line-height: 1.5;
}

.info-code {
  margin: var(--space-1) 0;
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-soft);
  font-size: var(--text-xs);
  font-family: var(--font-mono);
  color: var(--color-fg);
  line-height: 1.4;
  overflow-x: auto;
}

.match-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.match-list li {
  font-size: var(--text-sm);
  color: var(--color-fg);
  line-height: 1.8;
}

.match-list code {
  padding: 2px var(--space-1);
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-soft);
  font-size: var(--text-xs);
  font-family: var(--font-mono);
}

.copy-vs-btn {
  margin: 0 var(--space-1);
  padding: 2px var(--space-2);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg);
  color: var(--color-primary);
  font-size: var(--text-xs);
  font-family: var(--font-mono);
  cursor: pointer;
  transition: all 0.2s ease;
}

.copy-vs-btn:hover {
  border-color: var(--color-primary);
  background-color: var(--color-primary-soft);
}

/* 特殊路径快捷复制按钮 */
.special-path-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-top: var(--space-2);
}

.special-path-btn {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg);
  color: var(--color-fg-soft);
  font-size: var(--text-xs);
  cursor: pointer;
  transition: all 0.2s ease;
  text-align: left;
}

.special-path-btn:hover {
  border-color: var(--color-primary);
  background-color: var(--color-primary-soft);
  color: var(--color-primary);
}

.special-path-btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.special-path-btn code {
  font-family: var(--font-mono);
  color: var(--color-primary);
  flex-shrink: 0;
}

/* 匹配模式选择器禁用状态（特殊路径时） */
.mode-select.disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
/* #endregion */

/* #region 配置区 */
.config-area {
  display: flex;
  gap: var(--space-4);
  margin-bottom: var(--space-4);
  flex-wrap: wrap;
}

.config-item {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-base);
  color: var(--color-fg);
  cursor: pointer;
}

.config-item input[type="checkbox"] {
  width: 16px;
  height: 16px;
}
/* #endregion */

/* #region 彩虹模式配置区 */
.rainbow-config {
  margin-bottom: var(--space-6);
  padding: var(--space-4);
  border-radius: var(--radius-btn);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-soft);
}

.rainbow-header {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin-bottom: var(--space-4);
}

.rainbow-hint {
  font-size: var(--text-sm);
  color: var(--color-fg-soft);
}

.copy-pool-btn {
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg);
  color: var(--color-fg-soft);
  font-size: var(--text-xs);
  cursor: pointer;
  transition: all 0.2s ease;
}

.copy-pool-btn:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.copy-pool-btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

/* 透明度输入 */
.opacity-label {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  font-size: var(--text-xs);
  color: var(--color-fg-soft);
}

.opacity-input {
  width: 48px;
  padding: 2px var(--space-1);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background-color: var(--color-bg);
  color: var(--color-fg);
  font-size: var(--text-xs);
}

.opacity-input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

/* 边框配置行 */
.border-config-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-2);
  padding: var(--space-2);
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-soft);
}

.border-config-label {
  font-size: var(--text-xs);
  color: var(--color-fg-soft);
  white-space: nowrap;
}

.rainbow-pool-section {
  padding: var(--space-3);
  border-radius: var(--radius-sm);
  background-color: var(--color-bg);
  border: 1px solid var(--color-border);
  margin-bottom: var(--space-3);
}

.rainbow-pool-section:last-child {
  margin-bottom: 0;
}

.rainbow-toggle {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--color-fg);
  cursor: pointer;
}

.rainbow-toggle input[type="checkbox"] {
  width: 16px;
  height: 16px;
}

.rainbow-pool-config {
  margin-top: var(--space-3);
}

.rainbow-source-toggle {
  display: flex;
  gap: var(--space-1);
  margin-bottom: var(--space-3);
  align-items: center;
}

.toggle-divider {
  color: var(--color-border);
  font-size: var(--text-xs);
  margin: 0 var(--space-1);
}

.source-btn {
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-soft);
  color: var(--color-fg-soft);
  font-size: var(--text-xs);
  cursor: pointer;
  transition: all 0.2s ease;
}

.source-btn.active {
  border-color: var(--color-primary);
  background-color: var(--color-primary-soft);
  color: var(--color-primary);
}

.source-btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.custom-colors {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  align-items: center;
}

.color-item {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-soft);
}

.color-item input[type="color"] {
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: var(--radius-sm);
  cursor: pointer;
  background: none;
}

.color-item input[type="color"]::-webkit-color-swatch-wrapper {
  padding: 0;
}

.color-item input[type="color"]::-webkit-color-swatch {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
}

.color-hex-input {
  width: 70px;
  padding: 2px var(--space-1);
  border: none;
  background: none;
  color: var(--color-fg);
  font-size: var(--text-xs);
  font-family: var(--font-mono);
  outline: none;
}

.color-remove-btn {
  width: 20px;
  height: 20px;
  border: none;
  background: none;
  color: var(--color-fg-soft);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-sm);
  transition: color 0.2s ease;
}

.color-remove-btn:hover {
  color: var(--color-danger);
}

.color-add-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-sm);
  border: 1px dashed var(--color-border);
  background-color: var(--color-bg);
  color: var(--color-fg-soft);
  font-size: var(--text-xs);
  cursor: pointer;
  transition: all 0.2s ease;
}

.color-add-btn:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.color-add-btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.gradient-extract {
  display: flex;
  gap: var(--space-3);
  align-items: center;
  flex-wrap: wrap;
}

.gradient-extract select {
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg);
  color: var(--color-fg);
  font-size: var(--text-xs);
  cursor: pointer;
}

.gradient-extract select:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.extract-count {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  font-size: var(--text-xs);
  color: var(--color-fg);
}

.extract-count input {
  width: 50px;
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg);
  color: var(--color-fg);
  font-size: var(--text-xs);
  box-sizing: border-box;
}

.extract-count input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.color-preview-bar {
  display: flex;
  height: 12px;
  margin-top: var(--space-3);
  border-radius: var(--radius-sm);
  overflow: hidden;
}

.preview-color {
  flex: 1;
  min-width: 0;
}
/* #endregion */

/* #region 模式切换 */
.mode-switch {
  display: flex;
  gap: var(--space-2);
  margin-bottom: var(--space-4);
}

.mode-btn {
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-btn);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-soft);
  color: var(--color-fg);
  font-size: var(--text-base);
  cursor: pointer;
  transition: all 0.2s ease;
}

.mode-btn:hover {
  border-color: var(--color-primary);
}

.mode-btn.active {
  background-color: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-on-primary);
}

.mode-btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
/* #endregion */

/* #region 文本模式输入 */
.input-area {
  margin-bottom: var(--space-6);
}

.input-label {
  display: block;
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--color-fg);
  margin-bottom: var(--space-2);
}

.rule-input {
  width: 100%;
  min-height: 150px;
  padding: var(--space-3);
  border-radius: var(--radius-btn);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-soft);
  color: var(--color-fg);
  font-size: var(--text-sm);
  font-family: var(--font-mono);
  resize: vertical;
  box-sizing: border-box;
  line-height: 1.5;
}

.rule-input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.rule-input::placeholder {
  color: var(--color-fg-soft);
  opacity: 0.7;
}
/* #endregion */

/* #region 表单模式 */
.form-area {
  margin-bottom: var(--space-6);
}

.svg-defs-section {
  margin-bottom: var(--space-5);
  padding: var(--space-3);
  border-radius: var(--radius-btn);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-soft);
}

.svg-defs-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.svg-def-row {
  padding: var(--space-2);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg);
}

.svg-def-header {
  display: flex;
  gap: var(--space-2);
  margin-bottom: var(--space-2);
  align-items: center;
}

.svg-name-input {
  flex: 1;
  padding: var(--space-2) var(--space-2);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-soft);
  color: var(--color-fg);
  font-size: var(--text-sm);
  box-sizing: border-box;
}

.svg-name-input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.svg-content-input {
  width: 100%;
  min-height: 80px;
  padding: var(--space-2);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-soft);
  color: var(--color-fg);
  font-size: var(--text-xs);
  font-family: var(--font-mono);
  resize: vertical;
  box-sizing: border-box;
  line-height: 1.5;
}

.svg-content-input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

/* SVG 预览（使用 mask 着色） */
.svg-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-deep);
}

.svg-preview-inner {
  display: inline-block;
  -webkit-mask-size: contain;
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-position: center;
  mask-size: contain;
  mask-repeat: no-repeat;
  mask-position: center;
  width: 24px;
  height: 24px;
  background-color: var(--color-fg);
}

.svg-defaults {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  margin-bottom: var(--space-4);
  padding: var(--space-3) var(--space-3);
  border-radius: var(--radius-btn);
  border: 1px dashed var(--color-primary);
  background-color: var(--color-primary-soft);
  flex-wrap: wrap;
}

.svg-defaults-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-primary);
}

.svg-defaults-item {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  font-size: var(--text-xs);
  color: var(--color-fg);
}

.svg-defaults-input {
  width: 70px;
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg);
  color: var(--color-fg);
  font-size: var(--text-xs);
  box-sizing: border-box;
}

.svg-defaults-input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.form-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-3);
}

.form-label {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--color-fg);
}

.add-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-primary);
  background-color: var(--color-primary);
  color: var(--color-on-primary);
  font-size: var(--text-sm);
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.add-btn:hover {
  background-color: var(--color-primary-hover);
}

.add-btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
/* #endregion */

/* #region 规则列表 */
.rules-list {
  border-radius: var(--radius-btn);
  border: 1px solid var(--color-border);
  overflow: hidden;
}

.rule-row {
  display: grid;
  grid-template-columns: 90px 80px auto 1fr 100px 40px;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-3);
  align-items: center;
  background-color: var(--color-bg);
  border-bottom: 1px solid var(--color-border);
}

.rule-row:last-child {
  border-bottom: none;
}

.rule-cell {
  display: flex;
  align-items: center;
}

.type-cell {
  justify-content: center;
}

.type-switch {
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-soft);
  color: var(--color-fg);
  font-size: var(--text-xs);
  cursor: pointer;
  transition: all 0.2s ease;
}

.type-switch:hover {
  border-color: var(--color-primary);
}

.type-switch.hide {
  border-color: var(--color-danger);
  background-color: var(--color-danger-soft);
}

.type-switch:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.icon-mode-cell {
  flex-shrink: 0;
}

.icon-mode-select {
  width: 80px;
  padding: var(--space-2) var(--space-1);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-soft);
  color: var(--color-fg);
  font-size: var(--text-xs);
  cursor: pointer;
  box-sizing: border-box;
}

.icon-mode-select:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.icon-group {
  display: flex;
  gap: var(--space-2);
  flex-shrink: 0;
}

.emoji-input {
  width: 80px;
  padding: var(--space-2) var(--space-2);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-soft);
  color: var(--color-fg);
  font-size: var(--text-base);
  text-align: center;
  box-sizing: border-box;
  flex-shrink: 0;
}

.emoji-input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.svg-name-cell {
  flex-shrink: 0;
}

.svg-call-name {
  width: 100px;
  padding: var(--space-2) var(--space-2);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-soft);
  color: var(--color-fg);
  font-size: var(--text-xs);
  box-sizing: border-box;
}

.svg-call-name:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.path-cell {
  min-width: 0;
}

.path-input {
  width: 100%;
  padding: var(--space-2) var(--space-2);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-soft);
  color: var(--color-fg);
  font-size: var(--text-sm);
  font-family: var(--font-mono);
  box-sizing: border-box;
}

.path-input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.mode-select {
  width: 100%;
  padding: var(--space-2) var(--space-2);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-soft);
  color: var(--color-fg);
  font-size: var(--text-xs);
  cursor: pointer;
  box-sizing: border-box;
}

.mode-select:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.action-cell {
  justify-content: center;
}

.delete-btn {
  width: 24px;
  height: 24px;
  border-radius: var(--radius-sm);
  border: none;
  background-color: transparent;
  color: var(--color-fg-soft);
  font-size: var(--text-base);
  cursor: pointer;
  transition: color 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.delete-btn:hover {
  color: var(--color-danger);
}

.delete-btn:focus-visible {
  outline: 2px solid var(--color-danger);
  outline-offset: 1px;
}

/* SVG 单独设定行（使用 grid 对齐主行） */
.svg-overrides-row {
  display: grid;
  grid-template-columns: 90px 80px auto 1fr 100px 40px;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  background-color: var(--color-bg-soft);
  border-bottom: 1px solid var(--color-border);
  font-size: var(--text-xs);
  align-items: center;
}

.svg-overrides-label {
  grid-column: 2 / 4;
  color: var(--color-fg-soft);
  font-weight: 600;
}

.svg-overrides-item {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  color: var(--color-fg);
}

.svg-overrides-input {
  width: 60px;
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg);
  color: var(--color-fg);
  font-size: var(--text-xs);
  box-sizing: border-box;
}

.svg-overrides-input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.clear-overrides-btn {
  padding: 2px var(--space-2);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg);
  color: var(--color-fg-soft);
  font-size: var(--text-xs);
  cursor: pointer;
  transition: all 0.2s ease;
}

.clear-overrides-btn:hover {
  color: var(--color-danger);
  border-color: var(--color-danger);
}

.clear-overrides-btn:focus-visible {
  outline: 2px solid var(--color-danger);
  outline-offset: 1px;
}

.empty-tip {
  padding: var(--space-8);
  text-align: center;
  background-color: var(--color-bg-soft);
}

.empty-tip.small {
  padding: var(--space-4);
}

.empty-tip p {
  font-size: var(--text-base);
  color: var(--color-fg-soft);
  margin: 0;
}
/* #endregion */

/* #region 输出区（终端风格） */
.output-area {
  background-color: var(--color-bg-deep);
  border-radius: var(--radius-btn);
  border: 1px solid var(--color-border);
  overflow: hidden;
  box-shadow: var(--shadow-md);
}

.output-header {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  background-color: var(--color-bg-dark);
  border-bottom: 1px solid var(--color-border-dark);
}

/* 终端三色圆点 */
.terminal-dots {
  display: inline-flex;
  gap: 6px;
}

.dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  display: inline-block;
}

.dot-red {
  background-color: #ff5f56;
}

.dot-yellow {
  background-color: #ffbd2e;
}

.dot-green {
  background-color: #27c93f;
}

.output-label {
  flex: 1;
  font-size: var(--text-sm);
  font-family: var(--font-mono);
  font-weight: 500;
  color: var(--color-fg-on-dark-soft);
}

/* 操作按钮组 */
.output-actions {
  display: flex;
  gap: var(--space-2);
}

.copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-primary);
  background-color: var(--color-primary);
  color: var(--color-on-primary);
  font-size: var(--text-xs);
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.btn-text {
  line-height: 1;
}

.copy-btn:hover:not(:disabled) {
  background-color: var(--color-primary-hover);
}

.copy-btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.copy-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.output-code {
  margin: 0;
  padding: var(--space-3);
  font-size: var(--text-xs);
  font-family: var(--font-mono);
  color: var(--color-fg);
  line-height: 1.6;
  white-space: pre;
  overflow-x: auto;
  max-height: 400px;
  overflow-y: auto;
}
/* #endregion */

/* #region 响应式 */
/* 平板断点 */
@media (max-width: 900px) {
  .rule-row,
  .svg-overrides-row {
    grid-template-columns: 80px 70px auto 1fr 90px 36px;
    gap: var(--space-1);
    padding: var(--space-2) var(--space-2);
  }

  .emoji-input {
    width: 70px;
  }

  .svg-call-name {
    width: 90px;
  }
}

/* 手机断点 */
@media (max-width: 640px) {
  .rule-row,
  .svg-overrides-row {
    grid-template-columns: 70px 70px auto 1fr 80px 36px;
    gap: var(--space-1);
    padding: var(--space-2) var(--space-2);
  }

  .type-switch {
    font-size: 10px;
    padding: 3px var(--space-1);
  }

  .icon-mode-select {
    width: 70px;
    font-size: 10px;
    padding: var(--space-1) 2px;
  }

  .emoji-input {
    width: 60px;
    font-size: var(--text-xs);
    padding: var(--space-1) var(--space-1);
  }

  .svg-call-name {
    width: 80px;
    font-size: 11px;
    padding: var(--space-1) var(--space-1);
  }

  .path-input {
    font-size: 11px;
    padding: var(--space-1) var(--space-1);
  }

  .mode-select {
    font-size: 10px;
    padding: var(--space-1) var(--space-1);
  }

  .svg-overrides-label {
    grid-column: 2 / 4;
  }
}
/* #endregion */
</style>
