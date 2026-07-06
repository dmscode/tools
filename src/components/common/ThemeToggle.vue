/**
 * @FilePath: /src/components/common/ThemeToggle.vue
 * @Description: 明暗主题切换按钮（使用 VueUse useColorMode，自动持久化）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
<script setup lang="ts">
import { useColorMode } from '@vueuse/core'

// useColorMode 自动管理 .dark 类的添加/移除，并持久化到 localStorage
const mode = useColorMode()

// 点击切换明暗（auto 模式下首次切换到相反的固定模式）
function toggle() {
  mode.value = mode.value === 'dark' ? 'light' : 'dark'
}
</script>

<template>
  <button
    class="theme-toggle"
    @click="toggle"
    :title="mode === 'dark' ? '切换到亮色模式' : '切换到暗色模式'"
    :aria-label="mode === 'dark' ? '切换到亮色模式' : '切换到暗色模式'"
  >
    <span class="toggle-icon">{{ mode === 'dark' ? '☀️' : '🌙' }}</span>
  </button>
</template>

<style scoped>
.theme-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-btn);
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-soft);
  cursor: pointer;
  transition: all 0.2s ease;
}

.theme-toggle:hover {
  background-color: var(--color-primary-soft);
  border-color: var(--color-primary);
}

.theme-toggle:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.toggle-icon {
  font-size: 18px;
  line-height: 1;
}
</style>
