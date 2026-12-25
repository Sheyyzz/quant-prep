import {
  addDays,
  differenceInCalendarDays,
  endOfWeek,
  format,
  isValid,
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

/** 24-hour clock everywhere: "09:05" → "9:05", "15:20" → "15:20". */
export function formatTime(t: HHmm): string {
  const [h, m] = t.split(':').map(Number)
  return `${h}:${String(m).padStart(2, '0')}`
}

/** "9:00–10:30" */
export function formatTimeRange(start: HHmm, end: HHmm): string {
  return `${formatTime(start)}–${formatTime(end)}`
}

/** A Date's time on the 24-hour clock ("15:20"). */
export function formatClock(d: Date): string {
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** 95 → "1h35", 120 → "2h", 50 → "50 min" */
export function formatMinutes(min: number): string {
  const total = Math.max(0, Math.round(min))
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m} min`
  if (m === 0) return `${h}h`
  return `${h}h${String(m).padStart(2, '0')}`
}

/** Always hours + two-digit minutes: 50 → "0h50", 120 → "2h00" (stat columns). */
export function formatHM(min: number): string {
  const total = Math.max(0, Math.round(min))
  return `${Math.floor(total / 60)}h${String(total % 60).padStart(2, '0')}`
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

/** "9" → "09:00", "930" → "09:30", "15h30" / "15.30" → "15:30"; anything else is returned as typed. */
export function normalizeTime(raw: string): string {
  const t = raw.trim().replace(/[h.]/i, ':')
  let m = /^(\d{1,2}):(\d{1,2})$/.exec(t)
  if (!m) {
    const digits = /^\d{1,4}$/.test(t) ? t : ''
    if (digits.length <= 2 && digits) m = ['', digits, '0'] as unknown as RegExpExecArray
    else if (digits) m = ['', digits.slice(0, -2), digits.slice(-2)] as unknown as RegExpExecArray
  }
  if (!m) return raw
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return raw
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}
