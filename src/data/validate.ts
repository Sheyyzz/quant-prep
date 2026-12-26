import { isHHmm, isISODate } from '@/lib/dates'
import { siteUrl } from '@/lib/cyber'
import { normalizeAppData, isAutoProgress } from './normalize'
import { NEETCODE_TOTAL, SCHEMA_VERSION, type AppData } from './types'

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

const STATUSES = ['todo', 'solved', 'review', 'skipped']

/** `books` is optional (added later); when present it must be { [bookId]: progress }. */
function validateBooks(books: unknown): string | null {
  if (books === undefined) return null
  if (!isObj(books)) return '"books" must be an object'
  for (const [id, p] of Object.entries(books)) {
    if (!isObj(p)) return `"books.${id}" is invalid`
    if (p.statuses !== undefined) {
      if (!Array.isArray(p.statuses)) return `"books.${id}.statuses" must be an array`
      const bad = p.statuses.findIndex((s) => !isObj(s) || !isStr(s.problemId) || !STATUSES.includes(s.status as string))
      if (bad !== -1) return `"books.${id}.statuses[${bad}]" is invalid`
    }
  }
  return null
}

/** `neetcode` is optional (added later); when present it must be [{ date, solved }]. */
function validateNeetcode(list: unknown): string | null {
  if (list === undefined) return null
  if (!Array.isArray(list)) return '"neetcode" must be an array'
  const bad = list.findIndex(
    (e) => !isObj(e) || !isStr(e.date) || Number.isNaN(Date.parse(e.date)) || !Number.isInteger(e.solved) || (e.solved as number) < 0 || (e.solved as number) > NEETCODE_TOTAL,
  )
  return bad === -1 ? null : `"neetcode[${bad}]" is invalid`
}

/** Validates an imported JSON export: schema 2, or schema 1 (its journal is migrated to sessions). */
export function validateAppData(input: unknown): ValidationResult {
  if (!isObj(input)) return { ok: false, error: 'File is not a JSON object.' }
  if (input.version !== 1 && input.version !== SCHEMA_VERSION)
    return { ok: false, error: `Unsupported version: ${String(input.version)} (expected 1 or ${SCHEMA_VERSION}).` }

  const p = input.profile
  if (!isObj(p) || !isStr(p.name) || !isStr(p.track) || !isISODate(p.targetDate))
    return { ok: false, error: '"profile" is missing or invalid.' }

  const errors = [
    checkArray(input, 'subjects', (s) => isStr(s.name) && isStr(s.color)),
    checkArray(
      input,
      'sessions',
      (s) =>
        isStr(s.title) &&
        isISODate(s.date) &&
        isHHmm(s.start) &&
        isHHmm(s.end) &&
        isStr(s.subjectId) &&
        optStr(s.notes) &&
        optStr(s.taskId) &&
        (s.skipped === undefined || typeof s.skipped === 'boolean'),
    ),
    checkArray(
      input,
      'tasks',
      (t) =>
        isStr(t.title) &&
        typeof t.done === 'boolean' &&
        (t.dueDate === undefined || isISODate(t.dueDate)) &&
        (t.estimateMin === undefined || (typeof t.estimateMin === 'number' && t.estimateMin >= 0)),
    ),
    // v1 journal: optional, migrated into sessions
    input.logs === undefined ? null : checkArray(input, 'logs', (l) => isISODate(l.date) && typeof l.minutes === 'number' && l.minutes >= 0 && isStr(l.subjectId)),
    checkArray(input, 'drills', (d) => isStr(d.date) && typeof d.score === 'number' && typeof d.durationSec === 'number' && (d.source === undefined || d.source === 'builtin' || d.source === 'zetamac') && (d.opStats === undefined || Array.isArray(d.opStats)) && (d.ranges === undefined || (!!d.ranges && typeof d.ranges === 'object')) && (d.answers === undefined || (Array.isArray(d.answers) && d.answers.every((a) => !!a && typeof a === 'object' && isStr((a as Record<string, unknown>).text) && typeof (a as Record<string, unknown>).ms === 'number')))),
    checkArray(
      input,
      'milestones',
      (m) =>
        isStr(m.title) &&
        /^\d{4}-\d{2}$/.test(String(m.month)) &&
        Array.isArray(m.tracks) &&
        m.tracks.every((t) => typeof t === 'string') &&
        (m.checklist === undefined || Array.isArray(m.checklist)) &&
        (m.taskIds === undefined || Array.isArray(m.taskIds)) &&
        typeof m.done === 'boolean' &&
        (m.order === undefined || typeof m.order === 'number') &&
        (m.targetDate === undefined || isISODate(m.targetDate)) &&
        (m.autoProgress === undefined || isAutoProgress(m.autoProgress)),
    ),
    validateBooks(input.books),
    validateNeetcode(input.neetcode),
    // Cyber sites: optional (added later)
    input.cyberSites === undefined ? null : checkArray(input, 'cyberSites', (s) => isStr(s.name) && isStr(s.url) && siteUrl(s.url) !== null),
    input.roadmap === undefined || (isObj(input.roadmap) && (input.roadmap.tracks === undefined || Array.isArray(input.roadmap.tracks))) ? null : 'The roadmap settings are not valid.',
  ].filter(Boolean)
  if (errors.length) return { ok: false, error: errors[0] as string }

  return { ok: true, data: normalizeAppData(input as unknown as AppData) }
}
