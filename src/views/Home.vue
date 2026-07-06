/**
 * @FilePath: /src/views/Home.vue
 * @Description: 入口页（按分组展示所有工具卡片）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
<script setup lang="ts">
import { computed } from 'vue'
import { tools } from '@/data/tools'
import type { ToolMeta } from '@/types/tool'
import BaseLayout from '@/components/common/BaseLayout.vue'
import ToolCard from '@/components/common/ToolCard.vue'

// 按分组组织工具（保持 tools.ts 中的分组顺序）
const groupedTools = computed(() => {
  const groups: Record<string, ToolMeta[]> = {}
  for (const tool of tools) {
    if (!groups[tool.group]) {
      groups[tool.group] = []
    }
    groups[tool.group].push(tool)
  }
  return Object.entries(groups).map(([group, items]) => ({ group, items }))
})
</script>

<template>
  <BaseLayout>
    <!-- 页面标题区 -->
    <header class="home-header">
      <h1 class="home-title">大橘工具站</h1>
      <p class="home-subtitle">一窝小工具，偶尔藏着猫</p>
    </header>
    <!-- 分组展示工具卡片 -->
    <section v-for="{ group, items } in groupedTools" :key="group" class="tool-group">
      <h2 class="group-title">{{ group }}</h2>
      <div class="tool-grid">
        <ToolCard v-for="tool in items" :key="tool.id" :tool="tool" />
      </div>
    </section>
  </BaseLayout>
</template>

<style scoped>
.home-header {
  margin-bottom: 40px;
}

.home-title {
  font-size: var(--text-3xl);
  font-weight: 700;
  color: var(--color-fg);
  margin: 0 0 var(--space-2);
  letter-spacing: -0.5px;
}

.home-subtitle {
  font-size: var(--text-lg);
  color: var(--color-fg-soft);
  margin: 0;
}

.tool-group {
  margin-bottom: 36px;
}

.group-title {
  font-size: var(--text-xl);
  font-weight: 600;
  color: var(--color-fg);
  margin: 0 0 var(--space-4);
  padding-bottom: var(--space-2);
  border-bottom: 1px solid var(--color-border);
}

.tool-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: var(--space-4);
}
</style>
