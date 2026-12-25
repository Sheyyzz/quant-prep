import { createContext } from 'react'
import type { AppData, BookProgress, CollectionKey, Profile, RoadmapConfig } from './types'

type Item<K extends CollectionKey> = AppData[K][number]

export interface DataContextValue {
  data: AppData
  /** True until the user completes onboarding on this device. */
  firstRun: boolean
  setProfile(profile: Profile): void
  upsert<K extends CollectionKey>(key: K, item: Item<K>): void
  remove<K extends CollectionKey>(key: K, id: string): void
  setCollection<K extends CollectionKey>(key: K, items: AppData[K]): void
  /** Updates one book's reading progress (created empty if missing). */
  setBookProgress(bookId: string, update: (p: BookProgress) => BookProgress): void
  /** Updates the roadmap settings (tracks, focus, countdowns, months, templates). */
  setRoadmap(update: (r: RoadmapConfig) => RoadmapConfig): void
  /** Records the NeetCode 150 solved count (an update the same day replaces that day's entry). */
  logNeetcode(solved: number): void
  replaceAll(data: AppData): void
  loadDemo(): void
  /** Wipes all data, including PDFs stored in IndexedDB, and reopens onboarding. */
  resetAll(): void
  completeOnboarding(profile: Profile, withDemo: boolean): void
  exportJSON(): string
}

export const DataContext = createContext<DataContextValue | null>(null)
