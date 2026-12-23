import { startOfDay } from 'date-fns'
import { useCallback, useEffect, useRef } from 'react'
import { minutesOf, toISODate } from '@/lib/dates'
import { hhmmOf, sessionDate } from '@/lib/time'
import { uid } from '@/lib/utils'
import { useData } from './hooks'
import type { SessionSource } from './types'

/** A block of active time shorter than this never reaches the calendar. */
export const BLOCK_MIN_SEC = 5 * 60
/** Two blocks closer than this (minutes) are merged into one session. */
export const BLOCK_GAP_MIN = 10

/**
 * Counts active seconds while `active` is true and `isActive()` holds on each tick.
 * Flushes every 30 s and when it stops (unmount, `active` → false).
 */
export function useActiveTimer(active: boolean, isActive: () => boolean, flush: (seconds: number) => void) {
  const pending = useRef(0)
  const flushRef = useRef(flush)
  flushRef.current = flush
  const isActiveRef = useRef(isActive)
  isActiveRef.current = isActive

  useEffect(() => {
    if (!active) return
    const t = window.setInterval(() => {
      if (!isActiveRef.current()) return
      pending.current++
      if (pending.current >= 30) {
        flushRef.current(pending.current)
        pending.current = 0
      }
    }, 1000)
    return () => {
      window.clearInterval(t)
      if (pending.current) flushRef.current(pending.current)
      pending.current = 0
    }
  }, [active])
}

/**
 * Turns flushed active seconds into calendar sessions: a block of 5 min or more creates (or extends)
 * a past session with the given `source`; a block that starts less than 10 min after the previous one
 * — or after an existing session of that source the same day — is merged into it.
 * Title, subject and notes of an existing session are kept (the user may have edited them).
 */
export function useStudyBlocks({ source, title, subjectId }: { source: SessionSource; title: string; subjectId: () => string | undefined }) {
  const { data, upsert } = useData()
  const sessionsRef = useRef(data.sessions)
  sessionsRef.current = data.sessions
  const subjectRef = useRef(subjectId)
  subjectRef.current = subjectId
  const block = useRef<{ id?: string; start: Date; last: Date; active: number } | null>(null)

  return useCallback(
    (seconds: number) => {
      const now = new Date()
      const b = block.current
      if (!b || now.getTime() - b.last.getTime() > (BLOCK_GAP_MIN * 60 + seconds) * 1000 || toISODate(b.start) !== toISODate(now)) {
        const start = new Date(Math.max(now.getTime() - seconds * 1000, startOfDay(now).getTime()))
        block.current = { start, last: now, active: seconds }
      } else {
        b.last = now
        b.active += seconds
      }
      const cur = block.current!
      if (cur.active < BLOCK_MIN_SEC) return
      const subject = subjectRef.current()
      if (!subject) return
      const date = toISODate(cur.start)
      if (!cur.id) {
        // Extend a session of the same source that ended less than 10 min before this block started.
        const startMin = minutesOf(hhmmOf(cur.start))
        const prev = sessionsRef.current.find(
          (s) => s.source === source && s.date === date && !s.skipped && startMin - minutesOf(s.end) >= -1 && startMin - minutesOf(s.end) < BLOCK_GAP_MIN,
        )
        if (prev) {
          cur.id = prev.id
          cur.start = sessionDate(prev.date, prev.start)
        } else cur.id = uid('s-')
      }
      const existing = sessionsRef.current.find((s) => s.id === cur.id)
      upsert('sessions', {
        id: cur.id,
        title: existing?.title ?? title,
        date,
        start: hhmmOf(cur.start),
        end: hhmmOf(now),
        subjectId: existing?.subjectId ?? subject,
        notes: existing?.notes,
        source,
      })
    },
    [source, title, upsert],
  )
}
