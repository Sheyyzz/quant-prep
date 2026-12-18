import type { AppData, AutoProgress, Milestone } from './types'

const AUTO = /^(none|zetamac50|book:[a-z0-9-]+)$/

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
    return {
      ...m,
      order,
      autoProgress: isAutoProgress(m.autoProgress) ? m.autoProgress : undefined,
    }
  })
}

export function normalizeAppData(data: AppData): AppData {
  return { ...data, milestones: normalizeMilestones(data.milestones ?? []) }
}

/** Milestones sorted by month, then order. */
export function sortMilestones(list: Milestone[]): Milestone[] {
  return [...list].sort((a, b) => a.month.localeCompare(b.month) || a.order - b.order || a.title.localeCompare(b.title))
}
