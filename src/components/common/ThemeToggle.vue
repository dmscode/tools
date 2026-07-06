/**
 * @FilePath: /src/components/common/ThemeToggle.vue
 * @Description: 明暗主题切换按钮（适配渐变背景）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
<script setup lang="ts">
import { useColorMode } from '@vueuse/core'
import { Sun, Moon } from 'lucide-vue-next'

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
    <Sun v-if="mode === 'dark'" :size="18" />
    <Moon v-else :size="18" />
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
  border: none;
  background: rgba(0, 0, 0, 0.15);
  backdrop-filter: blur(8px);
  color: #ffffff;
  cursor: pointer;
  transition: background-color 0.2s ease, transform 0.2s ease;
}

.theme-toggle:hover {
  background: rgba(0, 0, 0, 0.3);
  transform: scale(1.05);
}

.theme-toggle:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
}
</style>
