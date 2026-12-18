import { bookStats, getBook } from '@/data/books'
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

function bookPercent(bookId: string, data: AppData) {
  const book = getBook(bookId)
  return book ? bookStats(book, data.books[bookId]) : null
}

export const AUTO_LABEL: Record<string, string> = {
  none: 'Manual only',
  zetamac50: `Zetamac: ${ZETAMAC_RUNS} runs in a row ≥ ${ZETAMAC_GOAL}`,
  'book:green-book': 'Green Book: 100% sections solved',
}

export function autoState(auto: AutoProgress | undefined, data: AppData): AutoState | null {
  if (!auto || auto === 'none') return null
  if (auto === 'zetamac50') {
    const streak = Math.min(ZETAMAC_RUNS, goalStreak(data.drills))
    return { ratio: streak / ZETAMAC_RUNS, label: `${streak} / ${ZETAMAC_RUNS} runs ≥ ${ZETAMAC_GOAL}`, met: streak >= ZETAMAC_RUNS }
  }
  if (auto.startsWith('book:')) {
    const p = bookPercent(auto.slice(5), data)
    if (!p || p.total === 0) return { ratio: 0, label: '0% · no sections solved', met: false }
    const ratio = p.solved / p.total
    return { ratio, label: `${Math.floor(ratio * 100)}% · ${p.solved}/${p.total} sections`, met: p.solved >= p.total }
  }
  return null
}
