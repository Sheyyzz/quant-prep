import {
  addDays,
  differenceInCalendarDays,
  endOfWeek,
  format,
  isValid,
  parse,
  parseISO,
  startOfWeek,
} from 'date-fns'

export type ISODate = string // yyyy-MM-dd
export type HHmm = string // HH:mm

export const WEEK_OPTS = { weekStartsOn: 1 as const }

export function toISODate(d: Date): ISODate {
  return format(d, 'yyyy-MM-dd')
}

export function fromISODate(s: ISODate): Date {
  return parseISO(s)
}

export function todayISO(): ISODate {
  return toISODate(new Date())
}

export function isISODate(s: unknown): s is ISODate {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && isValid(parseISO(s))
}

export function isHHmm(s: unknown): s is HHmm {
  return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
}

export function minutesOf(t: HHmm): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

export function hhmmFromMinutes(total: number): HHmm {
  const h = Math.floor(total / 60) % 24
  const m = total % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** "14:30" → "2:30 PM" */
export function formatTime(t: HHmm): string {
  const d = parse(t, 'HH:mm', new Date())
  return format(d, d.getMinutes() === 0 ? 'h a' : 'h:mm a')
}

export function formatTimeRange(start: HHmm, end: HHmm): string {
  return `${formatTime(start)} – ${formatTime(end)}`
}

/** 95 → "1h 35m" */
export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

export function weekDays(anchor: Date): Date[] {
  const start = startOfWeek(anchor, WEEK_OPTS)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function weekRangeLabel(anchor: Date): string {
  const s = startOfWeek(anchor, WEEK_OPTS)
  const e = endOfWeek(anchor, WEEK_OPTS)
  return s.getMonth() === e.getMonth()
    ? `${format(s, 'MMM d')} – ${format(e, 'd')}`
    : `${format(s, 'MMM d')} – ${format(e, 'MMM d')}`
}

export function daysUntil(target: ISODate, from = new Date()): number {
  return Math.max(0, differenceInCalendarDays(fromISODate(target), from))
}
