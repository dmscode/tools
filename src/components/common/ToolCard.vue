/**
 * @FilePath: /src/components/common/ToolCard.vue
 * @Description: 工具卡片组件（展示工具信息 + 随机猫猫耳朵装饰）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
<script setup lang="ts">
import { useRouter } from 'vue-router'
import type { ToolMeta } from '@/types/tool'

const props = defineProps<{
  tool: ToolMeta  // 工具元数据
}>()

const router = useRouter()

function open() {
  router.push(`/${props.tool.id}`)
}
</script>

<template>
  <button class="tool-card" @click="open">
    <div class="card-icon">{{ tool.icon }}</div>
    <div class="card-name">{{ tool.name }}</div>
    <div class="card-desc">{{ tool.description }}</div>
  </button>
</template>

<style scoped>
.tool-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  padding: var(--space-5);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background-color: var(--color-bg-soft);
  cursor: pointer;
  text-align: left;
  transition: all 0.2s ease;
}

.tool-card:hover {
  border-color: var(--color-primary);
  box-shadow: var(--shadow-md);
  transform: translateY(-2px);
}

.tool-card:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.card-icon {
  font-size: var(--text-2xl);
  line-height: 1;
}

.card-name {
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-fg);
}

.card-desc {
  font-size: var(--text-sm);
  color: var(--color-fg-soft);
  line-height: 1.5;
}
</style>
