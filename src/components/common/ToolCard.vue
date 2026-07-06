/**
 * @FilePath: /src/components/common/ToolCard.vue
 * @Description: 工具卡片组件（顶部色条 + 图标色块 + 阴影 + 极客箭头）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight } from 'lucide-vue-next'
import type { ToolMeta } from '@/types/tool'
import { groupColorMap } from '@/types/tool'

const props = defineProps<{
  tool: ToolMeta  // 工具元数据
}>()

const router = useRouter()

// 当前工具的分组配色（用于卡片顶部条、图标色块）
const groupColor = computed(() => groupColorMap[props.tool.group])

function open() {
  router.push(`/${props.tool.id}`)
}
</script>

<template>
  <button
    class="tool-card"
    :style="{
      '--card-color': groupColor?.color,
      '--card-color-soft': groupColor?.soft,
    }"
    @click="open"
  >
    <!-- 顶部分组色装饰条 -->
    <div class="card-top-bar"></div>
    <div class="card-body">
      <div class="card-header">
        <div class="card-icon-box">
          <span class="card-icon">{{ tool.icon }}</span>
        </div>
        <div class="card-title-group">
          <div class="card-name">{{ tool.name }}</div>
          <ArrowRight class="card-arrow" :size="18" />
        </div>
      </div>
      <div class="card-desc">{{ tool.description }}</div>
    </div>
  </button>
</template>

<style scoped>
.tool-card {
  display: flex;
  flex-direction: column;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background-color: var(--color-bg-soft);
  cursor: pointer;
  text-align: left;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
  position: relative;
}

.tool-card:hover {
  border-color: var(--card-color, var(--color-primary));
  box-shadow: var(--shadow-lg), 0 0 0 1px var(--card-color, var(--color-primary));
  transform: translateY(-3px);
}

.tool-card:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* 顶部分组色装饰条 */
.card-top-bar {
  height: 3px;
  background: var(--card-color, var(--color-primary));
  transition: height 0.25s ease;
}

.tool-card:hover .card-top-bar {
  height: 5px;
}

.card-body {
  padding: var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.card-header {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

/* 图标色块 */
.card-icon-box {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: var(--radius-btn);
  background-color: var(--card-color-soft, var(--color-primary-soft));
  flex-shrink: 0;
}

.card-icon {
  font-size: var(--text-2xl);
  line-height: 1;
}

.card-title-group {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: 1;
  gap: var(--space-2);
}

.card-name {
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-fg);
}

/* 极客箭头：默认隐藏，hover 时滑入 */
.card-arrow {
  color: var(--card-color, var(--color-primary));
  opacity: 0;
  transform: translateX(-8px);
  transition: all 0.25s ease;
  flex-shrink: 0;
}

.tool-card:hover .card-arrow {
  opacity: 1;
  transform: translateX(0);
}

.card-desc {
  font-size: var(--text-sm);
  color: var(--color-fg-soft);
  line-height: 1.5;
}
</style>
