import { hhmmFromMinutes, minutesOf } from '@/lib/dates'
import { DEFAULT_CONFIG, OPS, rangesOf } from '@/lib/drill'
import { NEETCODE_TOTAL, SCHEMA_VERSION, type AppData, type AutoProgress, type BookProgress, type DrillScore, type LegacyLogEntry, type Milestone, type NeetcodeEntry, type Session, type Subject, type Task } from './types'

const AUTO = /^(none|zetamac50|zetamac:\d{1,3}|neetcode:\d{1,3}|book:[a-z0-9-]+)$/

export function isAutoProgress(v: unknown): v is AutoProgress {
  return typeof v === 'string' && AUTO.test(v)
}

const LATER_RULES: Record<string, AutoProgress> = {
  'ms-zetamac-35': 'zetamac:35',
  'ms-neetcode-50': 'neetcode:50',
  'ms-neetcode-150': 'neetcode:150',
}

/** Fills fields added after the first release so older stores and exports keep working. */
export function normalizeMilestones(list: Milestone[]): Milestone[] {
  const perMonth = new Map<string, number>()
  return list.map((m) => {
    const next = perMonth.get(m.month) ?? 0
    const order = typeof m.order === 'number' && Number.isFinite(m.order) ? m.order : next
    perMonth.set(m.month, Math.max(next, order + 1))
    let autoProgress = isAutoProgress(m.autoProgress) ? m.autoProgress : undefined
    if (autoProgress === 'zetamac50') autoProgress = 'zetamac:50' // legacy rule name
    // Default milestones that gained a rule later; 'none' set by the user is kept.
    if (autoProgress === undefined && m.id in LATER_RULES) autoProgress = LATER_RULES[m.id]
    return { ...m, order, autoProgress }
  })
}

function normalizeBooks(books: unknown): Record<string, BookProgress> {
  if (!books || typeof books !== 'object' || Array.isArray(books)) return {}
  const out: Record<string, BookProgress> = {}
  for (const [id, p] of Object.entries(books as Record<string, Partial<BookProgress>>)) {
    if (!p || typeof p !== 'object') continue
    out[id] = {
      lastPdfPage: Number.isInteger(p.lastPdfPage) && (p.lastPdfPage as number) > 0 ? (p.lastPdfPage as number) : 1,
      currentProblemId: typeof p.currentProblemId === 'string' ? p.currentProblemId : undefined,
      statuses: Array.isArray(p.statuses) ? p.statuses : [],
      readingSeconds: typeof p.readingSeconds === 'number' && p.readingSeconds >= 0 ? p.readingSeconds : 0,
    }
  }
  return out
}

/** Keeps valid entries (0–150 solved, parseable date), sorted oldest first. */
export function normalizeNeetcode(list: unknown): NeetcodeEntry[] {
  if (!Array.isArray(list)) return []
  return list
    .filter(
      (e): e is NeetcodeEntry =>
        !!e && typeof e === 'object' && typeof e.date === 'string' && !Number.isNaN(Date.parse(e.date)) && Number.isInteger(e.solved) && e.solved >= 0 && e.solved <= NEETCODE_TOTAL,
    )
    .map((e) => ({ date: e.date, solved: e.solved }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

const MIGRATED_START = 18 * 60 // stacked from 18:00
const DAY_LAST_MIN = 23 * 60 + 59

/**
 * Schema v1 → v2: the journal is gone, time comes from calendar sessions.
 * - `missed` sessions become `skipped`.
 * - A log linked to a session is dropped (the session already holds that time).
 * - Any other log becomes a past session on its date, stacked from 18:00 (source 'migrated').
 */
export function migrateSessions(sessions: Session[], logs: LegacyLogEntry[], subjects: Subject[]): Session[] {
  const out = sessions.map((raw) => {
    const { missed, ...s } = raw as Session & { missed?: boolean }
    return missed && s.skipped === undefined ? { ...s, skipped: true } : s
  })
  const ids = new Set(out.map((s) => s.id))
  const cursor = new Map<string, number>() // next free minute per date
  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  for (const l of sorted) {
    if (l.sessionId || !(l.minutes > 0)) continue
    const id = `m-${l.id}`
    if (ids.has(id)) continue // already migrated
    const start = cursor.get(l.date) ?? MIGRATED_START
    if (start >= DAY_LAST_MIN) continue
    const end = Math.min(DAY_LAST_MIN, start + Math.round(l.minutes))
    cursor.set(l.date, end)
    const subject = subjects.find((x) => x.id === l.subjectId)
    out.push({
      id,
      title: l.note?.trim() || subject?.name || 'Study',
      date: l.date,
      start: hhmmFromMinutes(start),
      end: hhmmFromMinutes(end),
      subjectId: l.subjectId,
      source: 'migrated',
    })
    ids.add(id)
  }
  return out.filter((s) => minutesOf(s.end) > minutesOf(s.start))
}

/**
 * Runs saved before settings were stored: ops default to + − × ÷ and built-in runs get the default
 * ranges, so a 120 s run with the four operations counts as classic.
 */
function migrateDrill(d: DrillScore): DrillScore {
  if (d.source === 'zetamac' || d.ranges) return d.ops?.length ? d : { ...d, ops: [...OPS] }
  return { ...d, ops: d.ops?.length ? d.ops : [...OPS], ranges: rangesOf(DEFAULT_CONFIG) }
}

/** Tasks used to carry a priority; it was removed from the app. */
function dropPriority(t: Task): Task {
  if (!('priority' in t)) return t
  const copy: Task & { priority?: unknown } = { ...t }
  delete copy.priority
  return copy
}

/** Fills collections and fields added after the first release and migrates older schemas. */
export function normalizeAppData(raw: AppData | (Omit<AppData, 'version'> & { version: number; logs?: LegacyLogEntry[] })): AppData {
  const data = raw as AppData & { logs?: LegacyLogEntry[] }
  const subjects = data.subjects ?? []
  const { logs, ...rest } = data
  return {
    ...rest,
    version: SCHEMA_VERSION,
    subjects,
    sessions: migrateSessions(data.sessions ?? [], Array.isArray(logs) ? logs : [], subjects),
    tasks: (data.tasks ?? []).map(dropPriority),
    drills: (data.drills ?? []).map(migrateDrill),
    milestones: normalizeMilestones(data.milestones ?? []),
    books: normalizeBooks(data.books),
    neetcode: normalizeNeetcode((data as { neetcode?: unknown }).neetcode),
  }
}

/** True when stored data predates the current schema and must be rewritten once migrated. */
export function needsMigration(raw: { version?: unknown; logs?: unknown; drills?: unknown }): boolean {
  const drills = Array.isArray(raw.drills) ? (raw.drills as DrillScore[]) : []
  const oldDrill = drills.some((d) => !!d && typeof d === 'object' && (!d.ops?.length || (d.source !== 'zetamac' && !d.ranges)))
  return raw.version !== SCHEMA_VERSION || raw.logs !== undefined || oldDrill
}

/** Milestones sorted by month, then order. */
export function sortMilestones(list: Milestone[]): Milestone[] {
  return [...list].sort((a, b) => a.month.localeCompare(b.month) || a.order - b.order || a.title.localeCompare(b.title))
}
