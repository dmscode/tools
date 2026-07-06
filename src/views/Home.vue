/**
 * @FilePath: /src/views/Home.vue
 * @Description: 入口页（通过 BaseLayout 传入页头标题/描述 + 分组展示工具卡片）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
<script setup lang="ts">
import { computed } from 'vue'
import { tools } from '@/data/tools'
import type { ToolMeta } from '@/types/tool'
import { groupColorMap } from '@/types/tool'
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

// 工具总数统计（用于页头统计条）
const toolCount = computed(() => tools.length)
const groupCount = computed(() => groupedTools.value.length)
</script>

<template>
  <BaseLayout title="大橘工具站" description="一窝小工具，偶尔藏着猫">
    <!-- 页头标题区底部统计条（等宽字体，极客风格） -->
    <template #hero-extra>
      <p class="home-stats">
        <span class="stat-item">{{ toolCount }} tools</span>
        <span class="stat-sep">·</span>
        <span class="stat-item">{{ groupCount }} groups</span>
        <span class="stat-sep">·</span>
        <span class="stat-item">v1.0</span>
      </p>
    </template>

    <!-- 分组展示工具卡片 -->
    <section
      v-for="{ group, items } in groupedTools"
      :key="group"
      class="tool-group"
      :style="{ '--group-color': groupColorMap[group as keyof typeof groupColorMap]?.color }"
    >
      <h2 class="group-title">
        <span class="group-marker"></span>
        <span class="group-name">{{ group }}</span>
        <span class="group-count">{{ items.length }}</span>
      </h2>
      <div class="tool-grid">
        <ToolCard v-for="tool in items" :key="tool.id" :tool="tool" />
      </div>
    </section>
  </BaseLayout>
</template>

<style scoped>
/* #region 页头统计条（hero-extra slot 内容） */
.home-stats {
  font-family: var(--font-mono);
  font-size: var(--text-sm);
  color: rgba(255, 255, 255, 0.85);
  margin: var(--space-3) 0 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
}

.stat-item {
  color: rgba(255, 255, 255, 0.92);
}

.stat-sep {
  color: rgba(255, 255, 255, 0.5);
}
/* #endregion */

/* #region 分组区 */
.tool-group {
  margin-bottom: 36px;
}

.group-title {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  font-size: var(--text-xl);
  font-weight: 600;
  color: var(--color-fg);
  margin: 0 0 var(--space-4);
}

/* 分组色竖条 */
.group-marker {
  display: inline-block;
  width: 4px;
  height: 20px;
  background: var(--group-color, var(--color-primary));
  border-radius: 2px;
  flex-shrink: 0;
}

.group-name {
  letter-spacing: 0.3px;
}

/* 分组计数标签 */
.group-count {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--group-color, var(--color-primary));
  background-color: color-mix(in srgb, var(--group-color, var(--color-primary)) 12%, transparent);
  padding: 2px 8px;
  border-radius: 999px;
  min-width: 24px;
  text-align: center;
}

.tool-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: var(--space-4);
}
/* #endregion */
</style>
