import { isHHmm, isISODate } from '@/lib/dates'
import { TRACKS, type AppData } from './types'

export type ValidationResult = { ok: true; data: AppData } | { ok: false; error: string }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const optStr = (v: unknown) => v === undefined || typeof v === 'string'

function checkArray(
  data: Record<string, unknown>,
  key: string,
  check: (item: Record<string, unknown>) => boolean,
): string | null {
  const arr = data[key]
  if (!Array.isArray(arr)) return `"${key}" must be an array`
  const bad = arr.findIndex((it) => !isObj(it) || !isStr(it.id) || !check(it))
  return bad === -1 ? null : `"${key}[${bad}]" is invalid`
}

/** Validates an imported JSON export (version 1). */
export function validateAppData(input: unknown): ValidationResult {
  if (!isObj(input)) return { ok: false, error: 'File is not a JSON object.' }
  if (input.version !== 1) return { ok: false, error: `Unsupported version: ${String(input.version)} (expected 1).` }

  const p = input.profile
  if (!isObj(p) || !isStr(p.name) || !TRACKS.includes(p.track as never) || !isISODate(p.targetDate))
    return { ok: false, error: '"profile" is missing or invalid.' }

  const errors = [
    checkArray(input, 'subjects', (s) => isStr(s.name) && isStr(s.color)),
    checkArray(input, 'sessions', (s) => isStr(s.title) && isISODate(s.date) && isHHmm(s.start) && isHHmm(s.end) && isStr(s.subjectId) && optStr(s.notes)),
    checkArray(input, 'tasks', (t) => isStr(t.title) && ['low', 'medium', 'high'].includes(t.priority as string) && typeof t.done === 'boolean' && (t.dueDate === undefined || isISODate(t.dueDate))),
    checkArray(input, 'logs', (l) => isISODate(l.date) && typeof l.minutes === 'number' && l.minutes >= 0 && isStr(l.subjectId)),
    checkArray(input, 'drills', (d) => isStr(d.date) && typeof d.score === 'number' && typeof d.durationSec === 'number' && (d.source === undefined || d.source === 'builtin' || d.source === 'zetamac') && (d.opStats === undefined || Array.isArray(d.opStats))),
    checkArray(input, 'milestones', (m) => isStr(m.title) && /^\d{4}-\d{2}$/.test(String(m.month)) && Array.isArray(m.tracks) && typeof m.done === 'boolean'),
  ].filter(Boolean)
  if (errors.length) return { ok: false, error: errors[0] as string }

  return { ok: true, data: input as unknown as AppData }
}
