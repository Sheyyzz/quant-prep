import type { HHmm, ISODate } from '@/lib/dates'

/** A roadmap track id. The four defaults below can be renamed, removed or joined by others. */
export type Track = string

export type DefaultTrack = 'trader' | 'dev' | 'researcher' | 'cyber'
export const TRACKS: DefaultTrack[] = ['trader', 'dev', 'researcher', 'cyber']
export const TRACK_LABEL: Record<DefaultTrack, string> = {
  trader: 'Trader',
  dev: 'Dev',
  researcher: 'Researcher',
  cyber: 'Cyber',
}

export interface Profile {
  name: string
  track: Track
  school?: string
  targetDate: ISODate
  /** Free text goal, e.g. "Quant Trader internship, summer 2028" */
  goal?: string
  weeklyGoalHours?: number
}

export interface Subject {
  id: string
  name: string
  color: string
}

/**
 * A block of study time in the calendar. The calendar is the journal: time spent is derived from
 * sessions (whatever part of a session lies in the past counts as done), never stored separately.
 */
export interface Session {
  id: string
  title: string
  date: ISODate
  start: HHmm
  end: HHmm
  subjectId: string
  notes?: string
  /** Task this session works on. */
  taskId?: string
  /** "Didn't do it": excluded from every time stat. */
  skipped?: boolean
  /** Where it came from when not planned by hand. */
  source?: SessionSource
}

export type SessionSource = 'migrated' | 'reading' | 'timer' | 'neetcode'

export interface Task {
  id: string
  title: string
  subjectId?: string
  dueDate?: ISODate
  done: boolean
  createdAt: string
  completedAt?: string
  /** Optional estimate, compared with the time of its linked sessions. */
  estimateMin?: number
}

/** Schema v1 journal entry — only read by the migration to v2. */
export interface LegacyLogEntry {
  id: string
  date: ISODate
  minutes: number
  subjectId: string
  note?: string
  sessionId?: string
}

export interface DrillScore {
  id: string
  date: string // ISO datetime
  score: number
  durationSec: number
  /** Operations enabled for the run, e.g. ['+', '−', '×', '÷'] */
  ops?: string[]
  /** Operand ranges of a built-in run (+/− and ×/÷). Older runs are migrated to the default ranges. */
  ranges?: DrillRanges
  /** 'builtin' = played in Quant Prep, 'zetamac' = score logged from arithmetic.zetamac.com */
  source?: DrillSource
  /** Per-operation breakdown (built-in runs only). */
  opStats?: { op: string; count: number; avgSec: number }[]
  /** Every correct answer of the run, in order (built-in runs only), to review it afterwards. */
  answers?: DrillAnswer[]
}

export interface DrillAnswer {
  /** The problem as shown, e.g. "56 ÷ 7" */
  text: string
  answer: number
  op: string
  /** Time from the problem appearing to the correct answer, in ms */
  ms: number
  /** A wrong full-length answer was typed before the right one */
  mistake?: boolean
}

export type DrillSource = 'builtin' | 'zetamac'

export interface DrillRanges {
  add: { a: [number, number]; b: [number, number] }
  mul: { a: [number, number]; b: [number, number] }
}

/**
 * How a milestone can complete itself (it can always be checked by hand too).
 * - 'book:<bookId>': done when 100% of the book's TOC sections are solved
 * - 'neetcode:<n>': done when at least n NeetCode 150 problems are logged as solved
 * - 'zetamac:<n>': n < 50 → best score ≥ n on any run; n ≥ 50 → 5 runs in a row ≥ n
 *   (built-in or logged zetamac.com scores). Legacy 'zetamac50' = 'zetamac:50'.
 */
/**
 * Auto-complete rule, stored as a string (see `src/lib/milestones.ts`):
 * 'none' · 'zetamac:<n>' (legacy: n < 50 best ≥ n, n ≥ 50 five runs in a row ≥ n) · 'zetamac:best:<n>' ·
 * 'zetamac:streak:<runs>:<n>' · 'neetcode:<n>' · 'book:<id>' (100 %) · 'book:<id>:<pct>' ·
 * 'hours:<subjectId>:<h>' · 'tasks:linked' · 'tasks:<subjectId|any>:<n>' · 'site:<cyberSiteId>:<n>' · 'checklist'.
 */
export type AutoProgress = string

export interface Milestone {
  id: string
  title: string
  description?: string
  month: string // yyyy-MM
  tracks: Track[] // [] = all tracks
  /** Position within its month (ascending). */
  order: number
  done: boolean
  doneAt?: string
  targetDate?: ISODate
  autoProgress?: AutoProgress
  /** Sub-steps; their progress shows under the milestone. */
  checklist?: ChecklistItem[]
  /** Tasks linked to the milestone (rule 'tasks:linked'). */
  taskIds?: string[]
}

export interface ChecklistItem {
  id: string
  text: string
  done: boolean
}

export interface RoadmapTrack {
  id: Track
  label: string
  color: string
}

export interface FocusItem {
  id: string
  label: string
  value: string
}

export interface RoadmapCountdown {
  id: string
  title: string
  date: ISODate
  subtitle?: string
}

/** A saved roadmap to start from: tracks, focus and milestones (checks cleared). */
export interface RoadmapTemplate {
  id: string
  name: string
  createdAt: string
  tracks: RoadmapTrack[]
  focus: Record<Track, FocusItem[]>
  milestones: Milestone[]
}

/** Everything about the roadmap page besides the milestones themselves. */
export interface RoadmapConfig {
  tracks: RoadmapTrack[]
  /** Focus panel rows, per track id. */
  focus: Record<Track, FocusItem[]>
  showFocus: boolean
  countdowns: RoadmapCountdown[]
  showCountdowns: boolean
  /** Months (yyyy-MM) kept on the roadmap even with no milestone. */
  months: string[]
  templates: RoadmapTemplate[]
}

export interface ProblemStatus {
  problemId: string
  status: 'todo' | 'solved' | 'review' | 'skipped'
  updatedAt: string
}

/** Reading progress for one book of the Library (the PDF itself is never part of AppData). */
export interface BookProgress {
  lastPdfPage: number
  currentProblemId?: string
  statuses: ProblemStatus[]
  /** Active reading time in seconds. */
  readingSeconds: number
}

/**
 * One update of the NeetCode 150 solved count, typed in by hand (neetcode.io's progress can't be read
 * from another origin). The latest entry is the current count.
 */
export interface NeetcodeEntry {
  date: string // ISO datetime
  solved: number
}

export const NEETCODE_TOTAL = 150

/** A practice site of the Cyber tab. Progress is a count typed in by hand (sites can't be read from here). */
export interface CyberSite {
  id: string
  name: string
  /** http(s) only. */
  url: string
  description?: string
  /** Short category shown on the card ("Web", "Machines"). */
  category?: string
  /** What is counted: "labs", "machines"… */
  unit: string
  count: number
  /** Optional target for the count. */
  goal?: number
  /** In progress (card) or up next (row). */
  active: boolean
}

export const SCHEMA_VERSION = 2

export interface AppData {
  version: 2
  profile: Profile
  subjects: Subject[]
  sessions: Session[]
  tasks: Task[]
  drills: DrillScore[]
  milestones: Milestone[]
  /** Keyed by book id, e.g. 'green-book'. */
  books: Record<string, BookProgress>
  /** NeetCode 150 solved-count history, oldest first. */
  neetcode: NeetcodeEntry[]
  /** Tracks, focus panel, countdowns, extra months and templates of the roadmap. */
  roadmap: RoadmapConfig
  /** Practice sites of the Cyber tab, in display order. */
  cyberSites: CyberSite[]
}

export type CollectionKey = Exclude<keyof AppData, 'version' | 'profile' | 'books' | 'neetcode' | 'roadmap'>
export const DATA_KEYS: (keyof AppData)[] = [
  'version',
  'profile',
  'subjects',
  'sessions',
  'tasks',
  'drills',
  'milestones',
  'books',
  'neetcode',
  'roadmap',
  'cyberSites',
]
