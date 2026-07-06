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
]
