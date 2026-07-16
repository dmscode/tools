/**
 * @FilePath: /src/data/tools.ts
 * @Description: 工具元数据集中配置（新增工具只需在此添加一条记录）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
import type { ToolMeta } from '@/types/tool'

/** 所有工具元数据列表（路由根据此列表自动生成） */
export const tools: ToolMeta[] = [
  {
    id: 'obsidian-file-tree',
    name: 'Obsidian 文件树定制器',
    description: '为 Obsidian 文件树生成自定义图标和隐藏规则的 CSS Snippet',
    icon: '🗂️',
    group: 'Obsidian',
    keywords: ['Obsidian', '文件树', '图标', 'CSS', 'Snippet', 'emoji', '隐藏'],
    entry: () => import('@/tools/obsidian-file-tree/index.vue'),
  },
  {
    id: 'browser-header',
    name: '浏览器头截图生成器',
    description: '为图片添加逼真的浏览器窗口头部，支持自定义标题、网址和主题色调',
    icon: '🖼️',
    group: '图片处理',
    keywords: ['浏览器', '截图', '图片', 'browser', 'header', 'screenshot', '地址栏'],
    entry: () => import('@/tools/browser-header/index.vue'),
  },
  {
    id: 'md2img',
    name: 'Markdown 转小红书图片',
    description: '将 Markdown 转换为小红书 3:4 比例图片，支持多主题、分页、Obsidian 扩展语法',
    icon: '📄',
    group: '图片处理',
    keywords: ['Markdown', '小红书', '图片', 'md2img', 'Obsidian', 'callout', '分页', '主题'],
    entry: () => import('@/tools/md2img/index.vue'),
  },
]
