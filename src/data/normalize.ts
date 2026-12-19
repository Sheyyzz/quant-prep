import type { AppData, AutoProgress, BookProgress, Milestone } from './types'

const AUTO = /^(none|zetamac50|zetamac:\d{1,3}|book:[a-z0-9-]+)$/

export function isAutoProgress(v: unknown): v is AutoProgress {
  return typeof v === 'string' && AUTO.test(v)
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
    // The default "Zetamac 35+" milestone gained a rule later; 'none' set by the user is kept.
    if (m.id === 'ms-zetamac-35' && autoProgress === undefined) autoProgress = 'zetamac:35'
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

/** Fills collections and fields added after the first release. */
export function normalizeAppData(data: AppData): AppData {
  return {
    ...data,
    subjects: data.subjects ?? [],
    sessions: data.sessions ?? [],
    tasks: data.tasks ?? [],
    logs: data.logs ?? [],
    drills: data.drills ?? [],
    milestones: normalizeMilestones(data.milestones ?? []),
    books: normalizeBooks(data.books),
  }
}

/** Milestones sorted by month, then order. */
export function sortMilestones(list: Milestone[]): Milestone[] {
  return [...list].sort((a, b) => a.month.localeCompare(b.month) || a.order - b.order || a.title.localeCompare(b.title))
}
