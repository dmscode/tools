/**
 * @FilePath: /src/router/index.ts
 * @Description: 路由配置（入口页 + 根据 tools.ts 自动生成工具路由 + 404）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
import { createRouter, createWebHistory } from 'vue-router'
import { tools } from '@/data/tools'

/** 路由表：入口页 + 工具页 + 404 */
const routes = [
  // 入口页：分组展示所有工具
  {
    path: '/',
    component: () => import('@/views/Home.vue'),
  },
  // 根据 tools.ts 自动生成工具路由（每条记录生成一个路由）
  ...tools.map((tool) => ({
    path: `/${tool.id}`,
    component: tool.entry,       // 动态导入工具组件
    meta: { tool },              // 携带工具元数据，供页面使用
  })),
  // 404 兜底
  {
    path: '/:pathMatch(.*)*',
    component: () => import('@/views/ToolNotFound.vue'),
  },
]

export const router = createRouter({
  history: createWebHistory(import.meta.env.VITE_BASE_URL || '/'),
  routes,
})
