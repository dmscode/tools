/**
 * @FilePath: /src/components/common/BaseLayout.vue
 * @Description: 基础布局组件（通用页头 + 内容区域 + 装饰 slot）
 *               透传页头相关 props/slots 给 AppHeader
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
<script setup lang="ts">
import AppHeader from './AppHeader.vue'

interface Props {
  /** 页头主标题（透传给 AppHeader） */
  title?: string
  /** 页头描述文字（透传给 AppHeader） */
  description?: string
}

withDefaults(defineProps<Props>(), {
  title: '',
  description: '',
})
</script>

<template>
  <div class="base-layout">
    <AppHeader :title="title" :description="description">
      <!-- 透传 hero slot（完全自定义标题区） -->
      <template v-if="$slots.hero" #hero>
        <slot name="hero" />
      </template>
      <!-- 透传 hero-extra slot（标题区底部追加内容，如统计条） -->
      <template v-if="$slots['hero-extra']" #hero-extra>
        <slot name="hero-extra" />
      </template>
    </AppHeader>
    <main class="base-main">
      <!-- 具名 slot：页面级装饰 -->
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
  position: relative;
}
</style>
