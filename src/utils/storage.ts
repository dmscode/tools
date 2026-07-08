/**
 * @FilePath: /src/utils/storage.ts
 * @Description: 通用 localStorage 工具类，支持命名空间、过期时间、数据校验、版本控制
 * @Author: 大橘
 * @Date: 2026-07-08
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-08
 */

/** 存储数据包装结构 */
interface StorageItem<T> {
  data: T
  version: string
  createdAt: number
  expiresAt?: number
}

/** 存储选项 */
export interface StorageOptions<T> {
  namespace: string              // 命名空间，避免不同工具数据冲突
  key: string                    // 数据键名
  version?: string               // 数据版本号，格式如 '1.0.0'
  expiresIn?: number             // 过期时间（毫秒），默认永久
  validator?: (data: T) => boolean  // 数据校验函数
  defaultValue: T               // 默认值
}

/** 版本比较：返回 -1/0/1 */
function compareVersion(v1: string, v2: string): number {
  const parts1 = v1.split('.').map(Number)
  const parts2 = v2.split('.').map(Number)
  const len = Math.max(parts1.length, parts2.length)
  for (let i = 0; i < len; i++) {
    const p1 = parts1[i] || 0
    const p2 = parts2[i] || 0
    if (p1 < p2) return -1
    if (p1 > p2) return 1
  }
  return 0
}

/** 生成带命名空间的完整键名 */
function getFullKey(namespace: string, key: string): string {
  return `${namespace}:${key}`
}

/** 检查 localStorage 是否可用 */
function isStorageAvailable(): boolean {
  try {
    const key = '__storage_test__'
    localStorage.setItem(key, key)
    localStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}

/**
 * 通用存储管理器
 * 支持命名空间隔离、过期自动清理、版本控制、数据校验
 */
export class StorageManager<T> {
  private readonly options: StorageOptions<T>
  private readonly fullKey: string
  private readonly storageAvailable: boolean

  constructor(options: StorageOptions<T>) {
    this.options = {
      version: '1.0.0',
      ...options,
    }
    this.fullKey = getFullKey(options.namespace, options.key)
    this.storageAvailable = isStorageAvailable()
  }

  /** 读取数据 */
  get(): T {
    if (!this.storageAvailable) return this.options.defaultValue

    try {
      const raw = localStorage.getItem(this.fullKey)
      if (!raw) return this.options.defaultValue

      const item: StorageItem<T> = JSON.parse(raw)

      // 检查过期
      if (item.expiresAt && Date.now() > item.expiresAt) {
        this.remove()
        return this.options.defaultValue
      }

      // 检查版本（新版本不兼容旧版本时丢弃）
      if (item.version && compareVersion(item.version, this.options.version ?? '0.0.0') < 0) {
        this.remove()
        return this.options.defaultValue
      }

      // 数据校验
      if (this.options.validator && !this.options.validator(item.data)) {
        return this.options.defaultValue
      }

      return item.data
    } catch {
      return this.options.defaultValue
    }
  }

  /** 写入数据 */
  set(data: T): void {
    if (!this.storageAvailable) return

    try {
      const item: StorageItem<T> = {
        data,
        version: this.options.version!,
        createdAt: Date.now(),
      }

      // 设置过期时间
      if (this.options.expiresIn) {
        item.expiresAt = Date.now() + this.options.expiresIn
      }

      localStorage.setItem(this.fullKey, JSON.stringify(item))
    } catch (e) {
      console.warn(`StorageManager: Failed to save ${this.fullKey}`, e)
    }
  }

  /** 删除数据 */
  remove(): void {
    if (!this.storageAvailable) return
    localStorage.removeItem(this.fullKey)
  }

  /** 检查数据是否存在 */
  exists(): boolean {
    if (!this.storageAvailable) return false
    return localStorage.getItem(this.fullKey) !== null
  }

  /** 获取完整键名 */
  getKey(): string {
    return this.fullKey
  }

  /** 获取命名空间 */
  getNamespace(): string {
    return this.options.namespace
  }
}

/**
 * 创建存储管理器的便捷函数
 */
export function createStorage<T>(options: StorageOptions<T>): StorageManager<T> {
  return new StorageManager(options)
}

/**
 * 清理指定命名空间的所有过期数据
 */
export function cleanupNamespace(namespace: string): void {
  if (!isStorageAvailable()) return

  const prefix = `${namespace}:`
  const keysToRemove: string[] = []

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key && key.startsWith(prefix)) {
      try {
        const raw = localStorage.getItem(key)
        if (raw) {
          const item = JSON.parse(raw) as StorageItem<unknown>
          if (item.expiresAt && Date.now() > item.expiresAt) {
            keysToRemove.push(key)
          }
        }
      } catch {
        keysToRemove.push(key)
      }
    }
  }

  keysToRemove.forEach(key => localStorage.removeItem(key))
}

/**
 * 清理所有命名空间的过期数据（应用启动时调用）
 */
export function cleanupAllExpired(): void {
  if (!isStorageAvailable()) return

  const keysToRemove: string[] = []

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key) {
      try {
        const raw = localStorage.getItem(key)
        if (raw) {
          const item = JSON.parse(raw) as StorageItem<unknown>
          if (item.expiresAt && Date.now() > item.expiresAt) {
            keysToRemove.push(key)
          }
        }
      } catch {
        // 无法解析的数据也清理
        keysToRemove.push(key)
      }
    }
  }

  keysToRemove.forEach(key => localStorage.removeItem(key))
}