/**
 * @FilePath: /src/types/tool.ts
 * @Description: 工具元数据类型定义（ToolMeta、ToolGroup）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
import type { Component } from 'vue'

/** 工具分组标识（新增分组时扩展此联合类型） */
export type ToolGroup = '文本处理' | '格式转换' | '编码解码' | '计算工具' | '开发者'

/** 工具元数据：描述一个工具的所有展示信息 */
export interface ToolMeta {
  id: string          // 唯一标识，同时作为路由路径（如 'json-formatter'）
  name: string        // 显示名称
  description: string // 一句话介绍
  icon: string        // 图标（emoji 字符串）
  group: ToolGroup    // 所属分组
  keywords: string[]  // 搜索关键词（预留搜索功能）
  entry: () => Promise<{ default: Component }>  // 动态导入工具组件
}
