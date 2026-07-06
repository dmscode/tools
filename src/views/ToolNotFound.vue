/**
 * @FilePath: /src/views/ToolNotFound.vue
 * @Description: 404 页面（一只好奇的猫看着你）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
<script setup lang="ts">
import { useRouter } from 'vue-router'
import BaseLayout from '@/components/common/BaseLayout.vue'

const router = useRouter()

function goHome() {
  router.push('/')
}
</script>

<template>
  <BaseLayout>
    <div class="not-found">
      <h1 class="nf-title">404</h1>
      <p class="nf-desc">页面不存在</p>
      <button class="nf-btn" @click="goHome">返回首页</button>
    </div>
  </BaseLayout>
</template>

<style scoped>
.not-found {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80px 20px;
  text-align: center;
}

.nf-title {
  font-size: 64px;
  font-weight: 700;
  color: var(--color-fg);
  margin: 16px 0 8px;
}

.nf-desc {
  font-size: 16px;
  color: var(--color-fg-soft);
  margin: 0 0 24px;
}

.nf-btn {
  padding: 10px 24px;
  border-radius: var(--radius-btn);
  border: 1px solid var(--color-primary);
  background-color: var(--color-primary);
  color: var(--color-on-primary);
  font-size: 14px;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.nf-btn:hover {
  background-color: var(--color-primary-hover);
}
</style>
