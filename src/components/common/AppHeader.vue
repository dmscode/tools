/**
 * @FilePath: /src/components/common/AppHeader.vue
 * @Description: 通用页头组件（导航条 + 标题区 + 随机渐变背景 + 网格纹理）
 *               支持通过 props/slot 配置标题区内容，便于各页面复用
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import {
  Cat, Fish, Mouse, Eye, EyeClosed, Snail, Carrot, PawPrint,
  type LucideIcon,
} from 'lucide-vue-next'
import ThemeToggle from './ThemeToggle.vue'
import { randomGradient } from '@/data/gradients'
import { randomCatQuote } from '@/data/catQuotes'

interface Props {
  /** 主标题（不传则不渲染标题区） */
  title?: string
  /** 描述文字（自动在前面加 // 注释符） */
  description?: string
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  description: '',
})

const router = useRouter()

// 随机渐变背景（每次挂载时随机一次）
const gradient = ref(randomGradient())

// 随机图标候选列表
const iconList: LucideIcon[] = [Cat, Fish, Mouse, Eye, EyeClosed, Snail, Carrot, PawPrint]
const currentIcon = ref<LucideIcon>(Cat)

// 鼠标悬停时显示的猫猫语录
const quote = ref('')
const showQuote = ref(false)

// 是否渲染标题区（有 title 或 description，或提供了 hero slot）
const hasHero = computed(() => !!(props.title || props.description))

// 鼠标进入图标区时：随机切换图标 + 随机语录
function onIconHover() {
  // 随机选一个不同于当前的图标
  let next = currentIcon.value
  while (next === currentIcon.value && iconList.length > 1) {
    next = iconList[Math.floor(Math.random() * iconList.length)]
  }
  currentIcon.value = next
  // 随机语录
  quote.value = randomCatQuote()
  showQuote.value = true
}

function onIconLeave() {
  showQuote.value = false
}

// 返回入口页
function goHome() {
  router.push('/')
}
</script>

<template>
  <header class="app-header" :style="{ background: gradient.css }">
    <!-- 网格纹理叠加层（增加质感） -->
    <div class="header-grid"></div>

    <!-- 导航条 -->
    <nav class="header-nav">
      <div class="nav-inner">
        <button class="nav-home" @click="goHome">
          <span class="nav-prompt">&gt;</span>
          <span class="nav-title">大橘工具站</span>
        </button>
        <div class="nav-right">
          <!-- 随机图标 + hover 显示猫猫语录 -->
          <div
            class="nav-icon-wrap"
            @mouseenter="onIconHover"
            @mouseleave="onIconLeave"
          >
            <component :is="currentIcon" class="nav-icon" :size="20" />
            <!-- 语录气泡 -->
            <transition name="quote-fade">
              <div v-if="showQuote" class="quote-bubble">
                <span class="quote-prefix">大橘说：</span>{{ quote }}
              </div>
            </transition>
          </div>
          <ThemeToggle />
        </div>
      </div>
    </nav>

    <!-- 标题区（有 title/description 或 hero slot 时渲染） -->
    <div v-if="hasHero || $slots.hero" class="header-hero">
      <!-- hero slot：完全自定义标题区（优先级最高） -->
      <slot v-if="$slots.hero" name="hero" />
      <!-- 默认标题区渲染 -->
      <template v-else>
        <div class="hero-inner">
          <h1 v-if="title" class="hero-title">{{ title }}</h1>
          <p v-if="description" class="hero-desc">
            <span class="comment-mark">//</span>{{ description }}
          </p>
          <!-- 标题区底部额外内容（首页统计条等） -->
          <slot name="hero-extra" />
        </div>
      </template>
    </div>

    <!-- 底部装饰线（半透明白色） -->
    <div class="header-accent-line"></div>
  </header>
</template>

<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: 10;
  color: #ffffff;
}

/* 网格纹理叠加层 */
.header-grid {
  position: absolute;
  inset: 0;
  background-image: var(--grid-pattern);
  background-size: var(--grid-size) var(--grid-size);
  opacity: 0.4;
  pointer-events: none;
}

/* #region 导航条 */
.header-nav {
  position: relative;
}

.nav-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--space-3) var(--space-6);
}

.nav-home {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  border: none;
  background: rgba(0, 0, 0, 0.15);
  backdrop-filter: blur(8px);
  cursor: pointer;
  color: #ffffff;
  font-size: var(--text-lg);
  font-weight: 600;
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-btn);
  transition: background-color 0.2s ease;
}

.nav-home:hover {
  background: rgba(0, 0, 0, 0.3);
}

.nav-home:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
}

/* 终端提示符 */
.nav-prompt {
  font-family: var(--font-mono);
  color: #ffffff;
  font-weight: 700;
  margin-right: var(--space-1);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
}

.nav-title {
  letter-spacing: 0.5px;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
}

/* 右侧区域 */
.nav-right {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

/* 随机图标容器 */
.nav-icon-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-btn);
  background: rgba(0, 0, 0, 0.15);
  backdrop-filter: blur(8px);
  cursor: pointer;
  transition: background-color 0.2s ease, transform 0.2s ease;
}

.nav-icon-wrap:hover {
  background: rgba(0, 0, 0, 0.3);
  transform: scale(1.05);
}

.nav-icon {
  color: #ffffff;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.3));
}

/* 猫猫语录气泡 */
.quote-bubble {
  position: absolute;
  top: calc(100% + 12px);
  right: 0;
  width: 320px;
  padding: var(--space-3) var(--space-4);
  background: var(--color-bg-soft);
  color: var(--color-fg);
  border-radius: var(--radius-btn);
  box-shadow: var(--shadow-lg);
  font-size: var(--text-sm);
  line-height: 1.6;
  z-index: 20;
  border: 1px solid var(--color-border);
}

/* 气泡小三角 */
.quote-bubble::before {
  content: '';
  position: absolute;
  top: -6px;
  right: 14px;
  width: 12px;
  height: 12px;
  background: var(--color-bg-soft);
  border-left: 1px solid var(--color-border);
  border-top: 1px solid var(--color-border);
  transform: rotate(45deg);
}

.quote-prefix {
  font-weight: 600;
  color: var(--color-primary);
}

/* 气泡淡入淡出 */
.quote-fade-enter-active,
.quote-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.quote-fade-enter-from,
.quote-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
/* #endregion */

/* #region 标题区 */
.header-hero {
  position: relative;
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--space-8) var(--space-6);
}

.hero-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
}

.hero-title {
  font-size: var(--text-3xl);
  font-weight: 700;
  color: #ffffff;
  margin: 0;
  letter-spacing: -0.5px;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.25);
  text-align: center;
}

.hero-desc {
  font-family: var(--font-mono);
  font-size: var(--text-lg);
  color: rgba(255, 255, 255, 0.92);
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
}

/* 注释符样式（高亮白色） */
.comment-mark {
  color: #ffffff;
  font-weight: 700;
  margin-right: var(--space-1);
}
/* #endregion */

/* 底部装饰线 */
.header-accent-line {
  position: relative;
  height: 2px;
  background: rgba(255, 255, 255, 0.3);
}
</style>
