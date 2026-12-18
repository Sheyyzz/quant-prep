import { DATA_KEYS, type AppData } from '../types'
import type { StorageAdapter } from './adapter'

const PREFIX = 'quant-prep:v1:'

export class LocalStorageAdapter implements StorageAdapter {
  private key(k: string) {
    return `${PREFIX}${k}`
  }

  async load(): Promise<AppData | null> {
    try {
      const version = localStorage.getItem(this.key('version'))
      if (version === null) return null
      const out: Record<string, unknown> = {}
      for (const k of DATA_KEYS) {
        const raw = localStorage.getItem(this.key(k))
        // Collections added in later releases may be missing: normalizeAppData fills them.
        if (raw === null) {
          if (k === 'profile') return null
          continue
        }
        out[k] = JSON.parse(raw)
      }
      return out as unknown as AppData
    } catch {
      return null
    }
  }

  async save<K extends keyof AppData>(key: K, value: AppData[K]): Promise<void> {
    localStorage.setItem(this.key(key), JSON.stringify(value))
  }

  async replaceAll(data: AppData): Promise<void> {
    for (const k of DATA_KEYS) {
      localStorage.setItem(this.key(k), JSON.stringify(data[k]))
    }
  }

  async clear(): Promise<void> {
    for (const k of DATA_KEYS) localStorage.removeItem(this.key(k))
  }
}
