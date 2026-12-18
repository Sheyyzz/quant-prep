import type { AppData } from '../types'

/**
 * Persistence boundary. The UI only talks to the DataProvider, which writes
 * through an adapter. Saving is per collection so a remote backend (e.g. a
 * future SupabaseAdapter) can map each key to its own table.
 */
export interface StorageAdapter {
  load(): Promise<AppData | null>
  save<K extends keyof AppData>(key: K, value: AppData[K]): Promise<void>
  replaceAll(data: AppData): Promise<void>
  clear(): Promise<void>
}
