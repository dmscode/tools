/**
 * @FilePath: /src/App.vue
 * @Description: 根组件（仅承载 RouterView，主题由 ThemeToggle 内的 useColorMode 管理）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
<script setup lang="ts">
import { useColorMode } from '@vueuse/core'

// 在根组件初始化主题模式，确保 .dark 类在应用挂载时即生效（早于 ThemeToggle）
useColorMode()
</script>

<template>
  <RouterView />
</template>
