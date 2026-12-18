import type { StorageAdapter } from './adapter'
import { LocalStorageAdapter } from './localStorage'

export type { StorageAdapter }

/** Single place to swap persistence (e.g. a SupabaseAdapter later). */
export function createStorage(): StorageAdapter {
  return new LocalStorageAdapter()
}
