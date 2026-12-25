import { addMonths, format, parse } from 'date-fns'
import { normalizeMilestones, normalizeRoadmap, sortMilestones } from '@/data/normalize'
import type { Milestone, Profile, RoadmapConfig } from '@/data/types'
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

/* ---------- templates and roadmap files ---------- */

export const ROADMAP_FILE_KIND = 'quant-prep-roadmap'

/** What a template or a roadmap file carries; checks are cleared. */
export function snapshot(milestones: Milestone[]): Milestone[] {
  return milestones.map((m) => ({ ...m, done: false, doneAt: undefined, checklist: m.checklist?.map((c) => ({ ...c, done: false })) }))
}

/** The roadmap alone (milestones + settings, without saved templates), as a downloadable JSON file. */
export function exportRoadmap(milestones: Milestone[], roadmap: RoadmapConfig): string {
  const { templates: _templates, ...config } = roadmap
  void _templates
  return JSON.stringify({ kind: ROADMAP_FILE_KIND, version: 1, exportedAt: new Date().toISOString(), roadmap: config, milestones }, null, 2)
}

/** Reads a roadmap file: milestones and settings, normalised; saved templates are not part of it. */
export function parseRoadmapFile(text: string, profile: Profile): { ok: true; milestones: Milestone[]; roadmap: Omit<RoadmapConfig, 'templates'> } | { ok: false; error: string } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' }
  }
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'This file is not a roadmap export.' }
  const r = raw as { kind?: unknown; milestones?: unknown; roadmap?: unknown }
  if (r.kind !== ROADMAP_FILE_KIND || !Array.isArray(r.milestones)) return { ok: false, error: 'This file is not a Quant Prep roadmap export.' }
  const valid = r.milestones.every((m) => !!m && typeof m === 'object' && typeof (m as Milestone).title === 'string' && /^\d{4}-\d{2}$/.test(String((m as Milestone).month)) && Array.isArray((m as Milestone).tracks))
  if (!valid) return { ok: false, error: 'Some milestones in this file are not valid.' }
  const milestones = normalizeMilestones(r.milestones as Milestone[]).map((m) => ({ ...m, id: m.id || uid('ms-custom-'), done: !!m.done }))
  const { templates: _t, ...roadmap } = normalizeRoadmap(r.roadmap, profile)
  void _t
  return { ok: true, milestones, roadmap }
}
