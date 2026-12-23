import { isBefore, startOfWeek } from 'date-fns'
import type { Task } from '@/data/types'
import { fromISODate, toISODate, todayISO, WEEK_OPTS } from './dates'

// Time stats live in ./time (derived from calendar sessions); this file keeps task helpers.
export { streak } from './time'

export function thisWeekStartISO(anchor = new Date()) {
  return toISODate(startOfWeek(anchor, WEEK_OPTS))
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
