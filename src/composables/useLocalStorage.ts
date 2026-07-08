/**
 * @FilePath: /src/composables/useLocalStorage.ts
 * @Description: Vue composable，支持响应式数据自动从 localStorage 加载和保存
 * @Author: 大橘
 * @Date: 2026-07-08
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-08
 */

import { ref, watch, type Ref } from 'vue'
import { StorageManager, type StorageOptions } from '@/utils/storage'

/**
 * useLocalStorage composable
 * 创建响应式数据，自动从 localStorage 加载并在变化时自动保存
 * 
 * @param options 存储选项
 * @returns 响应式 ref
 */
export function useLocalStorage<T>(options: StorageOptions<T>): Ref<T> {
  const manager = new StorageManager(options)

  // 初始化时从 localStorage 加载数据
  const data = ref(manager.get()) as Ref<T>

  // 数据变化时自动保存
  watch(data, (newValue: T) => {
    manager.set(newValue)
  }, { deep: true, immediate: false })

  return data
}

/**
 * useMultiLocalStorage composable
 * 一次性管理多个响应式数据的存储，使用同一个命名空间
 * 
 * @param namespace 命名空间
 * @param items 数据项配置，每项包含 key、defaultValue、version、validator、expiresIn
 * @returns 响应式数据对象
 */
export function useMultiLocalStorage<T extends Record<string, unknown>>(
  namespace: string,
  items: {
    [K in keyof T]: {
      defaultValue: T[K]
      version?: string
      validator?: (data: T[K]) => boolean
      expiresIn?: number
    }
  }
): { [K in keyof T]: Ref<T[K]> } {
  const result: Record<string, Ref<T[keyof T]>> = {}

  for (const key in items) {
    const item = items[key]
    result[key] = useLocalStorage({
      namespace,
      key,
      version: item.version,
      validator: item.validator as ((data: T[keyof T]) => boolean) | undefined,
      expiresIn: item.expiresIn,
      defaultValue: item.defaultValue,
    })
  }

  return result as { [K in keyof T]: Ref<T[K]> }
}