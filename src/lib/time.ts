import { subDays } from 'date-fns'
import type { Session } from '@/data/types'
import { minutesOf, toISODate } from './dates'

/**
 * The calendar is the journal: time spent is DERIVED from sessions, never stored.
 * A non-skipped session counts the part of [date start, date end] that lies at or before `now`:
 * past sessions count fully, the one in progress counts what has elapsed, future ones count 0.
 */

/** Local Date for a session's day + HH:mm. */
export function sessionDate(date: string, hhmm: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = hhmm.split(':').map(Number)
  return new Date(y, m - 1, d, h, min)
}

export function plannedMinutes(s: Session): number {
  return Math.max(0, minutesOf(s.end) - minutesOf(s.start))
}

export function countedMinutes(s: Session, now: Date = new Date()): number {
  if (s.skipped) return 0
  const start = sessionDate(s.date, s.start).getTime()
  const end = sessionDate(s.date, s.end).getTime()
  const upto = Math.min(end, now.getTime())
  return upto <= start ? 0 : Math.floor((upto - start) / 60000)
}

export type SessionState = 'done' | 'current' | 'planned' | 'skipped'

export function sessionState(s: Session, now: Date = new Date()): SessionState {
  if (s.skipped) return 'skipped'
  const t = now.getTime()
  if (sessionDate(s.date, s.end).getTime() <= t) return 'done'
  if (sessionDate(s.date, s.start).getTime() <= t) return 'current'
  return 'planned'
}

export interface DoneTime {
  total: number
  bySession: Map<string, number>
  byDate: Map<string, number>
  bySubject: Map<string, number>
  byTask: Map<string, number>
}

/** The one selector every time stat uses (minutes). Optional ISO date range, inclusive. */
export function doneTime(sessions: Session[], now: Date = new Date(), range?: { from?: string; to?: string }): DoneTime {
  const out: DoneTime = { total: 0, bySession: new Map(), byDate: new Map(), bySubject: new Map(), byTask: new Map() }
  for (const s of sessions) {
    if (range?.from && s.date < range.from) continue
    if (range?.to && s.date > range.to) continue
    const m = countedMinutes(s, now)
    if (!m) continue
    out.total += m
    out.bySession.set(s.id, m)
    out.byDate.set(s.date, (out.byDate.get(s.date) ?? 0) + m)
    out.bySubject.set(s.subjectId, (out.bySubject.get(s.subjectId) ?? 0) + m)
    if (s.taskId) out.byTask.set(s.taskId, (out.byTask.get(s.taskId) ?? 0) + m)
  }
  return out
}

/** Consecutive days with counted time, ending today (or yesterday if nothing yet today). */
export function streak(sessions: Session[], now: Date = new Date()): number {
  const byDate = doneTime(sessions, now).byDate
  let cursor = now
  if (!byDate.get(toISODate(cursor))) cursor = subDays(cursor, 1)
  let n = 0
  while ((byDate.get(toISODate(cursor)) ?? 0) > 0) {
    n++
    cursor = subDays(cursor, 1)
  }
  return n
}

/** HH:mm for a Date, clamped to the same day (sessions never cross midnight). */
export function hhmmOf(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export const DAY_END = '23:59'
