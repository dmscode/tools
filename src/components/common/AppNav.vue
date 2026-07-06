/**
 * @FilePath: /src/components/common/AppNav.vue
 * @Description: 全局导航栏（返回首页 + 主题切换）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
<script setup lang="ts">
import { useRouter } from 'vue-router'
import ThemeToggle from './ThemeToggle.vue'

const router = useRouter()

// 返回入口页
function goHome() {
  router.push('/')
}
</script>

<template>
  <nav class="app-nav">
    <button class="nav-home" @click="goHome">
      <span class="nav-icon">🐱</span>
      <span class="nav-title">大橘工具站</span>
    </button>
    <ThemeToggle />
  </nav>
</template>

<style scoped>
.app-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-3) var(--space-6);
  border-bottom: 1px solid var(--color-border);
  background-color: var(--color-bg);
  position: sticky;
  top: 0;
  z-index: 10;
}

.nav-home {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  border: none;
  background: none;
  cursor: pointer;
  color: var(--color-fg);
  font-size: var(--text-lg);
  font-weight: 600;
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-btn);
  transition: background-color 0.2s ease;
}

.nav-home:hover {
  background-color: var(--color-bg-soft);
}

.nav-home:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.nav-icon {
  font-size: var(--text-xl);
}

.nav-title {
  letter-spacing: 0.5px;
}
</style>
