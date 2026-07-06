/**
 * @FilePath: /src/components/common/BaseLayout.vue
 * @Description: 基础布局组件（导航栏 + 内容区域 + 装饰 slot）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
<script setup lang="ts">
import AppNav from './AppNav.vue'
</script>

<template>
  <div class="base-layout">
    <AppNav />
    <main class="base-main">
      <!-- 具名 slot：页面级装饰（如页面角落的尾巴） -->
      <slot name="decor" />
      <!-- 默认 slot：页面主体内容 -->
      <slot />
    </main>
  </div>
</template>

<style scoped>
.base-layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.base-main {
  flex: 1;
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--space-8) var(--space-6);
  position: relative;  /* 为装饰 slot 提供定位上下文 */
}
</style>
