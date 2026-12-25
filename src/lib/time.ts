import { subDays } from 'date-fns'
import type { Session } from '@/data/types'
import { formatMinutes, minutesOf, toISODate } from './dates'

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

const DAY_FROM = 8 * 60
const DAY_TO = 22 * 60

/**
 * First gap of `duration` minutes between 08:00 and 22:00 that doesn't overlap a non-skipped session,
 * starting at `from` (rounded up to the next quarter hour) and looking up to `days` days ahead.
 * With `onlyThatDay`, only `from`'s day is searched; falls back to 18:00 that day.
 */
export function nextFreeSlot(
  sessions: Session[],
  from: Date,
  duration = 60,
  { days = 14, onlyThatDay = false }: { days?: number; onlyThatDay?: boolean } = {},
): { date: string; start: string; end: string } {
  for (let i = 0; i < (onlyThatDay ? 1 : days); i++) {
    const day = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i)
    const date = toISODate(day)
    let t = DAY_FROM
    if (i === 0) {
      const m = from.getHours() * 60 + from.getMinutes()
      t = Math.max(t, Math.ceil(m / 15) * 15)
    }
    const busy = sessions
      .filter((s) => s.date === date && !s.skipped)
      .map((s) => [minutesOf(s.start), minutesOf(s.end)] as const)
      .sort((a, b) => a[0] - b[0])
    for (const [s, e] of busy) {
      if (s - t >= duration) break
      if (e > t) t = e
    }
    if (t + duration <= DAY_TO) return { date, start: hhmm(t), end: hhmm(t + duration) }
  }
  const date = toISODate(from)
  return { date, start: '18:00', end: hhmm(18 * 60 + duration) }
}

function hhmm(min: number) {
  const m = Math.min(min, 23 * 60 + 59)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** "3h", "1h30", "1h 30m", "90m", "90", "1.5h" → minutes. Undefined when empty or invalid. */
export function parseDuration(input: string): number | undefined {
  const s = input.trim().toLowerCase().replace(/\s+/g, '')
  if (!s) return undefined
  let m: RegExpMatchArray | null
  if ((m = s.match(/^(\d+(?:[.,]\d+)?)h(?:(\d{1,2})m?)?$/))) return Math.round(parseFloat(m[1].replace(',', '.')) * 60) + (m[2] ? +m[2] : 0) || undefined
  if ((m = s.match(/^(\d+)(?:m|min)?$/))) return +m[1] || undefined
  return undefined
}

/** Minutes → "3h", "1h30", "45m" (compact, for inputs). */
export function durationInput(min?: number): string {
  if (!min) return ''
  const h = Math.floor(min / 60)
  const m = min % 60
  return h ? `${h}h${m ? String(m).padStart(2, '0') : ''}` : `${m}m`
}

export interface RangeTotals {
  /** Done minutes in the range. */
  total: number
  /** Goal (or planned) minutes for the range; 0 = none. */
  goalMin: number
  /** Sessions done in the range. */
  sessionsDone: number
}

export function rangeTotals(
  sessions: Session[],
  now: Date,
  from: string,
  to: string,
  goalMin: number,
): RangeTotals {
  const total = doneTime(sessions, now, { from, to }).total
  const sessionsDone = sessions.filter((s) => s.date >= from && s.date <= to && sessionState(s, now) === 'done').length
  return { total, goalMin, sessionsDone }
}

/** "6h10 / 12 h" — the goal is rounded to the hour. */
export function goalLabel(goalMin: number) {
  return goalMin % 60 === 0 ? `${goalMin / 60} h` : formatMinutes(goalMin)
}

