import { bookStats, getBook } from '@/data/books'
import { NEETCODE_TOTAL, type AppData, type AutoProgress, type DrillScore, type Milestone, type NeetcodeEntry } from '@/data/types'
import { isClassicRun } from './drill'
import { doneTime } from './time'

export const ZETAMAC_GOAL = 50
export const ZETAMAC_RUNS = 5

/**
 * Consecutive most-recent classic runs at or above the goal (classic built-in runs and zetamac.com
 * scores; practice settings are left out).
 */
export function goalStreak(drills: DrillScore[], goal = ZETAMAC_GOAL) {
  const sorted = drills.filter(isClassicRun).sort((a, b) => b.date.localeCompare(a.date))
  let n = 0
  for (const d of sorted) {
    if (d.score >= goal) n++
    else break
  }
  return n
}

/** Current NeetCode 150 solved count: the latest logged entry, 0 when nothing is logged. */
export function neetcodeSolved(list: NeetcodeEntry[]): number {
  let latest: NeetcodeEntry | undefined
  for (const e of list) if (!latest || e.date >= latest.date) latest = e
  return latest?.solved ?? 0
}

export interface AutoState {
  /** 0–1 */
  ratio: number
  label: string
  met: boolean
}

function bookPercent(bookId: string, data: AppData) {
  const book = getBook(bookId)
  return book ? bookStats(book, data.books[bookId]) : null
}

/* ---------- auto-complete rules (parametrised) ---------- */

export type Rule =
  | { kind: 'none' }
  | { kind: 'zetamac-best'; score: number }
  | { kind: 'zetamac-streak'; runs: number; score: number }
  | { kind: 'neetcode'; solved: number }
  | { kind: 'book'; bookId: string; pct: number }
  | { kind: 'hours'; subjectId: string; hours: number }
  | { kind: 'tasks-linked' }
  | { kind: 'tasks-count'; subjectId: string; count: number }
  | { kind: 'site'; siteId: string; count: number }
  | { kind: 'checklist' }

export type RuleKind = Rule['kind']

export const RULE_KINDS: { kind: RuleKind; label: string }[] = [
  { kind: 'none', label: 'Manual only' },
  { kind: 'zetamac-best', label: 'Zetamac — best classic score' },
  { kind: 'zetamac-streak', label: 'Zetamac — classic runs in a row' },
  { kind: 'neetcode', label: 'NeetCode 150 — problems solved' },
  { kind: 'book', label: 'Library book — sections solved' },
  { kind: 'hours', label: 'Study hours on a subject' },
  { kind: 'tasks-linked', label: 'Linked tasks all done' },
  { kind: 'tasks-count', label: 'Number of tasks done' },
  { kind: 'site', label: 'Cyber site — count reached' },
  { kind: 'checklist', label: 'Checklist complete' },
]

/** Default parameters when a kind is picked in the editor. */
export function defaultRule(kind: RuleKind, subjectId = 'any', siteId = ''): Rule {
  switch (kind) {
    case 'zetamac-best':
      return { kind, score: 35 }
    case 'zetamac-streak':
      return { kind, runs: ZETAMAC_RUNS, score: ZETAMAC_GOAL }
    case 'neetcode':
      return { kind, solved: 50 }
    case 'book':
      return { kind, bookId: 'green-book', pct: 100 }
    case 'hours':
      return { kind, subjectId: subjectId === 'any' ? '' : subjectId, hours: 20 }
    case 'tasks-count':
      return { kind, subjectId, count: 10 }
    case 'site':
      return { kind, siteId, count: 10 }
    default:
      return { kind } as Rule
  }
}

/** Reads a stored rule string; legacy 'zetamac:<n>' means best ≥ n below 50, five runs in a row ≥ n from 50. */
export function parseRule(auto?: AutoProgress): Rule {
  const a = auto ?? 'none'
  let m: RegExpExecArray | null
  if (a === 'zetamac50') return { kind: 'zetamac-streak', runs: ZETAMAC_RUNS, score: 50 }
  if ((m = /^zetamac:(\d{1,3})$/.exec(a))) {
    const n = Number(m[1])
    return n >= ZETAMAC_GOAL ? { kind: 'zetamac-streak', runs: ZETAMAC_RUNS, score: n } : { kind: 'zetamac-best', score: n }
  }
  if ((m = /^zetamac:best:(\d{1,3})$/.exec(a))) return { kind: 'zetamac-best', score: Number(m[1]) }
  if ((m = /^zetamac:streak:(\d{1,2}):(\d{1,3})$/.exec(a))) return { kind: 'zetamac-streak', runs: Math.max(1, Number(m[1])), score: Number(m[2]) }
  if ((m = /^neetcode:(\d{1,3})$/.exec(a))) return { kind: 'neetcode', solved: Math.min(NEETCODE_TOTAL, Math.max(1, Number(m[1]))) }
  if ((m = /^book:([a-z0-9-]+)(?::(\d{1,3}))?$/.exec(a))) return { kind: 'book', bookId: m[1], pct: Math.min(100, Math.max(1, Number(m[2] ?? 100))) }
  if ((m = /^hours:([\w-]+):(\d{1,4})$/.exec(a))) return { kind: 'hours', subjectId: m[1], hours: Math.max(1, Number(m[2])) }
  if (a === 'tasks:linked') return { kind: 'tasks-linked' }
  if ((m = /^tasks:([\w-]+):(\d{1,4})$/.exec(a))) return { kind: 'tasks-count', subjectId: m[1], count: Math.max(1, Number(m[2])) }
  if ((m = /^site:([\w-]+):(\d{1,4})$/.exec(a))) return { kind: 'site', siteId: m[1], count: Math.max(1, Number(m[2])) }
  if (a === 'checklist') return { kind: 'checklist' }
  return { kind: 'none' }
}

export function formatRule(r: Rule): AutoProgress {
  switch (r.kind) {
    case 'zetamac-best':
      return `zetamac:best:${r.score}`
    case 'zetamac-streak':
      return `zetamac:streak:${r.runs}:${r.score}`
    case 'neetcode':
      return `neetcode:${r.solved}`
    case 'book':
      return r.pct >= 100 ? `book:${r.bookId}` : `book:${r.bookId}:${r.pct}`
    case 'hours':
      return `hours:${r.subjectId}:${r.hours}`
    case 'tasks-linked':
      return 'tasks:linked'
    case 'tasks-count':
      return `tasks:${r.subjectId}:${r.count}`
    case 'site':
      return `site:${r.siteId}:${r.count}`
    case 'checklist':
      return 'checklist'
    default:
      return 'none'
  }
}

/** A rule is complete when it has everything it needs (a subject for hours, a book…). */
export function ruleIsValid(r: Rule): boolean {
  if (r.kind === 'hours') return !!r.subjectId && r.hours > 0
  if (r.kind === 'book') return !!getBook(r.bookId)
  if (r.kind === 'site') return !!r.siteId
  return true
}

/** Plain-English description of a rule. */
export function ruleLabel(auto: AutoProgress | undefined, data: Pick<AppData, 'subjects' | 'cyberSites'>): string {
  const r = parseRule(auto)
  const subject = (id: string) => (id === 'any' ? 'any subject' : (data.subjects.find((s) => s.id === id)?.name ?? 'a deleted subject'))
  switch (r.kind) {
    case 'zetamac-best':
      return `Zetamac: best classic score ≥ ${r.score}`
    case 'zetamac-streak':
      return `Zetamac: ${r.runs} classic runs in a row ≥ ${r.score}`
    case 'neetcode':
      return r.solved >= NEETCODE_TOTAL ? 'NeetCode 150: all 150 solved' : `NeetCode 150: ${r.solved} problems solved`
    case 'book':
      return `${getBook(r.bookId)?.title ?? r.bookId}: ${r.pct}% sections solved`
    case 'hours':
      return `${r.hours} h of study on ${subject(r.subjectId)}`
    case 'tasks-linked':
      return 'All linked tasks done'
    case 'tasks-count':
      return `${r.count} tasks done (${subject(r.subjectId)})`
    case 'site': {
      const site = data.cyberSites.find((s) => s.id === r.siteId)
      return site ? `${site.name}: ${r.count} ${site.unit}` : `${r.count} on a deleted site`
    }
    case 'checklist':
      return 'Every checklist step done'
    default:
      return 'Manual only'
  }
}

/** Progress of a milestone's rule (null = manual). `m` is needed for linked tasks and checklists. */
export function autoState(auto: AutoProgress | undefined, data: AppData, m?: Pick<Milestone, 'taskIds' | 'checklist'>): AutoState | null {
  const r = parseRule(auto)
  switch (r.kind) {
    case 'none':
      return null
    case 'zetamac-best': {
      // Reach it once (best classic score, built-in or zetamac.com).
      const best = data.drills.reduce((n, d) => (isClassicRun(d) ? Math.max(n, d.score) : n), 0)
      return { ratio: Math.min(1, best / Math.max(1, r.score)), label: `best ${best} / ${r.score}`, met: best >= r.score }
    }
    case 'zetamac-streak': {
      // Consistency: N classic runs in a row at or above the score.
      const streak = Math.min(r.runs, goalStreak(data.drills, r.score))
      return { ratio: streak / r.runs, label: `${streak} / ${r.runs} runs ≥ ${r.score}`, met: streak >= r.runs }
    }
    case 'neetcode': {
      const solved = neetcodeSolved(data.neetcode)
      return { ratio: Math.min(1, solved / r.solved), label: `${solved} / ${r.solved} solved`, met: solved >= r.solved }
    }
    case 'book': {
      const p = bookPercent(r.bookId, data)
      if (!p || p.total === 0) return { ratio: 0, label: '0% · no sections solved', met: false }
      const ratio = p.solved / p.total
      const goal = r.pct / 100
      return { ratio: Math.min(1, ratio / goal), label: `${Math.floor(ratio * 100)}% · ${p.solved}/${p.total} sections${r.pct < 100 ? ` · goal ${r.pct}%` : ''}`, met: ratio >= goal }
    }
    case 'hours': {
      const min = doneTime(data.sessions, new Date()).bySubject.get(r.subjectId) ?? 0
      const goal = r.hours * 60
      return { ratio: Math.min(1, min / goal), label: `${Math.floor(min / 60)} / ${r.hours} h`, met: min >= goal }
    }
    case 'tasks-linked': {
      const ids = m?.taskIds ?? []
      const tasks = data.tasks.filter((t) => ids.includes(t.id))
      const done = tasks.filter((t) => t.done).length
      if (!tasks.length) return { ratio: 0, label: 'no linked task', met: false }
      return { ratio: done / tasks.length, label: `${done} / ${tasks.length} tasks done`, met: done === tasks.length }
    }
    case 'tasks-count': {
      const done = data.tasks.filter((t) => t.done && (r.subjectId === 'any' || t.subjectId === r.subjectId)).length
      return { ratio: Math.min(1, done / r.count), label: `${done} / ${r.count} tasks done`, met: done >= r.count }
    }
    case 'site': {
      const site = data.cyberSites.find((s) => s.id === r.siteId)
      if (!site) return { ratio: 0, label: 'site removed from Cyber', met: false }
      return { ratio: Math.min(1, site.count / r.count), label: `${site.count} / ${r.count} ${site.unit}`, met: site.count >= r.count }
    }
    case 'checklist': {
      const steps = m?.checklist ?? []
      const done = steps.filter((c) => c.done).length
      if (!steps.length) return { ratio: 0, label: 'no checklist', met: false }
      return { ratio: done / steps.length, label: `${done} / ${steps.length} steps`, met: done === steps.length }
    }
  }
}
