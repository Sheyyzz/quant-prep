import { createContext } from 'react'
import type { AppData, CollectionKey, Profile } from './types'

type Item<K extends CollectionKey> = AppData[K][number]

export interface DataContextValue {
  data: AppData
  /** True until the user completes onboarding on this device. */
  firstRun: boolean
  setProfile(profile: Profile): void
  upsert<K extends CollectionKey>(key: K, item: Item<K>): void
  remove<K extends CollectionKey>(key: K, id: string): void
  setCollection<K extends CollectionKey>(key: K, items: AppData[K]): void
  replaceAll(data: AppData): void
  loadDemo(): void
  resetAll(): void
  completeOnboarding(profile: Profile, withDemo: boolean): void
  exportJSON(): string
}

export const DataContext = createContext<DataContextValue | null>(null)
