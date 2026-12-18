import type { AppData, AutoProgress, DrillScore } from '@/data/types'

export const ZETAMAC_GOAL = 50
export const ZETAMAC_RUNS = 5

/** Consecutive most-recent runs at or above the goal (built-in and zetamac.com scores alike). */
export function goalStreak(drills: DrillScore[], goal = ZETAMAC_GOAL) {
  const sorted = [...drills].sort((a, b) => b.date.localeCompare(a.date))
  let n = 0
  for (const d of sorted) {
    if (d.score >= goal) n++
    else break
  }
  return n
}

export interface AutoState {
  /** 0–1 */
  ratio: number
  label: string
  met: boolean
}

type BookPercent = (bookId: string, data: AppData) => { solved: number; total: number } | null

let bookPercent: BookPercent = () => null
/** Lets the library plug book progress in without a circular import. */
export function registerBookProgress(fn: BookPercent) {
  bookPercent = fn
}

export const AUTO_LABEL: Record<string, string> = {
  none: 'Manual only',
  zetamac50: `Zetamac: ${ZETAMAC_RUNS} runs in a row ≥ ${ZETAMAC_GOAL}`,
  'book:green-book': 'Green Book: 100% problems solved',
}

export function autoState(auto: AutoProgress | undefined, data: AppData): AutoState | null {
  if (!auto || auto === 'none') return null
  if (auto === 'zetamac50') {
    const streak = Math.min(ZETAMAC_RUNS, goalStreak(data.drills))
    return { ratio: streak / ZETAMAC_RUNS, label: `${streak} / ${ZETAMAC_RUNS} runs ≥ ${ZETAMAC_GOAL}`, met: streak >= ZETAMAC_RUNS }
  }
  if (auto.startsWith('book:')) {
    const p = bookPercent(auto.slice(5), data)
    if (!p || p.total === 0) return { ratio: 0, label: '0% solved', met: false }
    const ratio = p.solved / p.total
    return { ratio, label: `${Math.floor(ratio * 100)}% solved · ${p.solved}/${p.total}`, met: p.solved >= p.total }
  }
  return null
}
