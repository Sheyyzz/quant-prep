import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { DataContext, type DataContextValue } from './context'
import { emptyProgress } from './books'
import { demoData, emptyData } from './defaults'
import { clearFiles } from '@/lib/idb'
import { needsMigration, normalizeAppData } from './normalize'
import { createStorage } from './storage'
import { toISODate } from '@/lib/dates'
import { NEETCODE_TOTAL, type AppData, type CollectionKey, type Profile } from './types'

type Item<K extends CollectionKey> = AppData[K][number]

export function DataProvider({ children }: { children: ReactNode }) {
  const storage = useRef(createStorage()).current
  const [data, setData] = useState<AppData | null>(null)
  const [firstRun, setFirstRun] = useState(false)

  useEffect(() => {
    let alive = true
    storage.load().then((stored) => {
      if (!alive) return
      if (stored) {
        const data = normalizeAppData(stored)
        // Older schema (e.g. v1 journal entries): write the migrated data back once.
        if (needsMigration(stored as { version?: unknown; logs?: unknown; drills?: unknown; roadmap?: unknown; cyberSites?: unknown })) void storage.replaceAll(data)
        setData(data)
      } else {
        // Preview with demo data until onboarding decides what to keep.
        setData(demoData())
        setFirstRun(true)
      }
    })
    return () => {
      alive = false
    }
  }, [storage])

  const persist = useCallback(
    <K extends keyof AppData>(key: K, value: AppData[K]) => {
      if (!firstRun) void storage.save(key, value)
    },
    [firstRun, storage],
  )

  const setCollection = useCallback(
    <K extends CollectionKey>(key: K, items: AppData[K]) => {
      setData((prev) => (prev ? { ...prev, [key]: items } : prev))
      persist(key, items)
    },
    [persist],
  )

  const mutate = useCallback(
    <K extends CollectionKey>(key: K, fn: (items: Item<K>[]) => Item<K>[]) => {
      setData((prev) => {
        if (!prev) return prev
        const next = fn(prev[key] as Item<K>[]) as AppData[K]
        persist(key, next)
        return { ...prev, [key]: next }
      })
    },
    [persist],
  )

  const replaceAll = useCallback(
    (next: AppData) => {
      setData(next)
      setFirstRun(false)
      void storage.replaceAll(next)
    },
    [storage],
  )

  const value = useMemo<DataContextValue | null>(() => {
    if (!data) return null
    return {
      data,
      firstRun,
      setProfile(profile: Profile) {
        setData((prev) => (prev ? { ...prev, profile } : prev))
        persist('profile', profile)
      },
      upsert(key, item) {
        mutate(key, (items) => {
          const i = items.findIndex((x) => x.id === item.id)
          if (i === -1) return [...items, item]
          const copy = items.slice()
          copy[i] = item
          return copy
        })
      },
      remove(key, id) {
        mutate(key, (items) => items.filter((x) => x.id !== id))
      },
      setCollection,
      setBookProgress(bookId, update) {
        setData((prev) => {
          if (!prev) return prev
          const books = { ...prev.books, [bookId]: update(prev.books[bookId] ?? emptyProgress()) }
          persist('books', books)
          return { ...prev, books }
        })
      },
      setRoadmap(update) {
        setData((prev) => {
          if (!prev) return prev
          const roadmap = update(prev.roadmap)
          persist('roadmap', roadmap)
          return { ...prev, roadmap }
        })
      },
      logNeetcode(solved) {
        const value = Math.max(0, Math.min(NEETCODE_TOTAL, Math.round(solved)))
        setData((prev) => {
          if (!prev) return prev
          const list = prev.neetcode
          const last = list[list.length - 1]
          if (last?.solved === value) return prev
          const now = new Date()
          const entry = { date: now.toISOString(), solved: value }
          const sameDay = last && toISODate(new Date(last.date)) === toISODate(now)
          const neetcode = sameDay ? [...list.slice(0, -1), entry] : [...list, entry]
          persist('neetcode', neetcode)
          return { ...prev, neetcode }
        })
      },
      replaceAll,
      loadDemo() {
        replaceAll(demoData(new Date(), data.profile))
      },
      resetAll() {
        void storage.clear()
        void clearFiles().catch(() => undefined)
        setData(demoData())
        setFirstRun(true)
      },
      completeOnboarding(profile, withDemo) {
        replaceAll(withDemo ? demoData(new Date(), profile) : emptyData(profile))
      },
      exportJSON() {
        return JSON.stringify(data, null, 2)
      },
    }
  }, [data, firstRun, mutate, persist, replaceAll, setCollection, storage])

  if (!value) {
    return <div className="grid min-h-screen place-items-center text-sm text-txt-secondary">Loading…</div>
  }
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}
