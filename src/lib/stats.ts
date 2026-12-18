import { isBefore, startOfWeek, subDays } from 'date-fns'
import type { LogEntry, Task } from '@/data/types'
import { fromISODate, toISODate, todayISO, weekDays, WEEK_OPTS } from './dates'

export function totalHours(logs: LogEntry[]): number {
  return logs.reduce((s, l) => s + l.minutes, 0) / 60
}

export function minutesByDate(logs: LogEntry[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const l of logs) m.set(l.date, (m.get(l.date) ?? 0) + l.minutes)
  return m
}

/** Hours per day Mon→Sun for the week containing `anchor`. */
export function weeklyHours(logs: LogEntry[], anchor = new Date()) {
  const byDate = minutesByDate(logs)
  return weekDays(anchor).map((d) => {
    const iso = toISODate(d)
    return { iso, minutes: byDate.get(iso) ?? 0, hours: +((byDate.get(iso) ?? 0) / 60).toFixed(2) }
  })
}

export function hoursSince(logs: LogEntry[], fromIso: string): number {
  return logs.filter((l) => l.date >= fromIso).reduce((s, l) => s + l.minutes, 0) / 60
}

export function thisWeekStartISO(anchor = new Date()) {
  return toISODate(startOfWeek(anchor, WEEK_OPTS))
}

/** Consecutive days with at least one log, ending today (or yesterday). */
export function streak(logs: LogEntry[], today = new Date()): number {
  const days = new Set(logs.filter((l) => l.minutes > 0).map((l) => l.date))
  let cursor = today
  if (!days.has(toISODate(cursor))) cursor = subDays(cursor, 1)
  let n = 0
  while (days.has(toISODate(cursor))) {
    n++
    cursor = subDays(cursor, 1)
  }
  return n
}

export function minutesBySubject(logs: LogEntry[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const l of logs) m.set(l.subjectId, (m.get(l.subjectId) ?? 0) + l.minutes)
  return m
}

export function isOverdue(t: Task, today = todayISO()) {
  return !t.done && !!t.dueDate && t.dueDate < today
}

export function isDueToday(t: Task, today = todayISO()) {
  return !t.done && t.dueDate === today
}

export function todaysTasks(tasks: Task[]) {
  const today = todayISO()
  return tasks.filter((t) => isDueToday(t, today) || isOverdue(t, today))
}

export function completedSince(tasks: Task[], from: Date) {
  return tasks.filter((t) => t.done && t.completedAt && !isBefore(new Date(t.completedAt), from)).length
}

export { fromISODate }
