/**
 * @FilePath: /src/main.ts
 * @Description: 应用入口（创建 Vue 实例 + 挂载路由 + 引入全局样式）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'
import './styles/main.css'

createApp(App).use(router).mount('#app')
