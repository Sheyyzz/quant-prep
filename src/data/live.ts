import { useCallback, useSyncExternalStore } from 'react'
import { addMinutes } from 'date-fns'
import { minutesOf, toISODate } from '@/lib/dates'
import { DAY_END, hhmmOf, sessionState } from '@/lib/time'
import { uid } from '@/lib/utils'
import { useData } from './hooks'
import type { Session } from './types'

/**
 * "▶ Start now": a live session is an ordinary calendar session (source 'timer') whose end is kept
 * about an hour ahead while the app is open. Stop sets the end to now. If the tab is closed, the
 * session simply ends at that default end — no stored timer to reconcile.
 * Only the id of the live session is kept, per browser.
 */
const KEY = 'quant-prep:ui:live-session'
export const LIVE_DEFAULT_MIN = 60
const listeners = new Set<() => void>()

function read(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}
function write(id: string | null) {
  try {
    if (id) localStorage.setItem(KEY, id)
    else localStorage.removeItem(KEY)
  } catch {
    /* per-browser convenience only */
  }
  listeners.forEach((l) => l())
}
function subscribe(l: () => void) {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => e.key === KEY && l()
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(l)
    window.removeEventListener('storage', onStorage)
  }
}

/** End of a live session started or extended at `now`: +1 h, never past the end of the day. */
export function liveEnd(now: Date): string {
  const end = addMinutes(now, LIVE_DEFAULT_MIN)
  return toISODate(end) === toISODate(now) ? hhmmOf(end) : DAY_END
}

export function useLiveSession() {
  const { data, upsert, remove } = useData()
  const id = useSyncExternalStore(subscribe, read, () => null)
  const found = id ? data.sessions.find((s) => s.id === id) : undefined
  const live = found && sessionState(found) === 'current' ? found : undefined

  const stop = useCallback(
    (s: Session | undefined = live) => {
      write(null)
      if (!s) return
      const end = hhmmOf(new Date())
      if (toISODate(new Date()) !== s.date) return // ran to the end of its day already
      if (minutesOf(end) <= minutesOf(s.start)) remove('sessions', s.id)
      else upsert('sessions', { ...s, end })
    },
    [live, remove, upsert],
  )

  const start = useCallback(
    (fields: Pick<Session, 'title' | 'subjectId'> & { taskId?: string }): Session | undefined => {
      if (live) stop(live)
      const now = new Date()
      const s: Session = {
        id: uid('s-'),
        date: toISODate(now),
        start: hhmmOf(now),
        end: liveEnd(now),
        title: fields.title,
        subjectId: fields.subjectId,
        taskId: fields.taskId,
        source: 'timer',
      }
      if (minutesOf(s.end) <= minutesOf(s.start)) return undefined // 23:59
      upsert('sessions', s)
      write(s.id)
      return s
    },
    [live, stop, upsert],
  )

  return { live, start, stop, staleId: id && !live ? id : null, clearStale: () => write(null) }
}
