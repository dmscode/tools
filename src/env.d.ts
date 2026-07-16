/**
 * @FilePath: /src/env.d.ts
 * @Description: 全局类型声明（Vite 客户端 + Vue SFC 模块）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */
/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, never>, Record<string, never>, unknown>
  export default component
}

// markdown-it 插件类型声明（无官方 @types）
declare module 'markdown-it-mark' {
  import type MarkdownIt from 'markdown-it'
  const markdownItMark: MarkdownIt.PluginSimple
  export default markdownItMark
}

declare module 'markdown-it-obsidian-callouts' {
  import type MarkdownIt from 'markdown-it'
  const markdownItObsidianCallouts: MarkdownIt.PluginSimple
  export default markdownItObsidianCallouts
}
