import { addMonths, format, parse } from 'date-fns'
import { sortMilestones } from '@/data/normalize'
import type { Milestone } from '@/data/types'
import { uid } from './utils'

export const monthLabel = (m: string, fmt = 'MMM yyyy') => format(parse(m, 'yyyy-MM', new Date()), fmt)

const renumber = (list: Milestone[]) => list.map((m, i) => ({ ...m, order: i }))

/**
 * Moves milestone `id` into `month`, before `beforeId` (or at the end), renumbering the months it
 * leaves and joins. Order is kept across all tracks, so milestones hidden by the filter keep their place.
 */
export function placeMilestone(list: Milestone[], id: string, month: string, beforeId?: string): Milestone[] {
  const sorted = sortMilestones(list)
  const moving = sorted.find((m) => m.id === id)
  if (!moving || moving.id === beforeId) return list
  const others = sorted.filter((m) => m.id !== id)
  const target = others.filter((m) => m.month === month)
  const at = beforeId ? target.findIndex((m) => m.id === beforeId) : -1
  target.splice(at === -1 ? target.length : at, 0, { ...moving, month })
  const updated = new Map(renumber(target).map((m) => [m.id, m]))
  if (moving.month !== month) for (const m of renumber(others.filter((x) => x.month === moving.month))) updated.set(m.id, m)
  return list.map((m) => updated.get(m.id) ?? m)
}

/** A copy of `m` right after it, unchecked, with its checklist reset. */
export function duplicateMilestone(list: Milestone[], m: Milestone): { list: Milestone[]; copy: Milestone } {
  const copy: Milestone = {
    ...m,
    id: uid('ms-custom-'),
    title: `${m.title} (copy)`,
    done: false,
    doneAt: undefined,
    checklist: m.checklist?.map((c) => ({ ...c, id: uid('ck-'), done: false })),
  }
  const sorted = sortMilestones(list).filter((x) => x.month === m.month)
  const next = sorted[sorted.findIndex((x) => x.id === m.id) + 1]
  return { list: placeMilestone([...list, copy], copy.id, m.month, next?.id), copy }
}

/**
 * How far time has run from the start of `month` to the start of `next` (the next month shown,
 * or the month after): 0 before, 1 after, in between during it. Fills the line between two
 * month dots on the roadmap.
 */
export function monthSpanProgress(month: string, next: string | undefined, now: Date = new Date()): number {
  const start = parse(`${month}-01`, 'yyyy-MM-dd', new Date())
  const end = next ? parse(`${next}-01`, 'yyyy-MM-dd', new Date()) : addMonths(start, 1)
  const span = end.getTime() - start.getTime()
  if (span <= 0) return now >= end ? 1 : 0
  return Math.min(1, Math.max(0, (now.getTime() - start.getTime()) / span))
}
