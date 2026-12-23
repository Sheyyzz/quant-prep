import type { HHmm, ISODate } from '@/lib/dates'

export type Track = 'trader' | 'dev' | 'researcher' | 'cyber'
export type Priority = 'low' | 'medium' | 'high'

export const TRACKS: Track[] = ['trader', 'dev', 'researcher', 'cyber']
export const TRACK_LABEL: Record<Track, string> = {
  trader: 'Trader',
  dev: 'Dev',
  researcher: 'Researcher',
  cyber: 'Cyber',
}
export const PRIORITIES: Priority[] = ['high', 'medium', 'low']
export const PRIORITY_LABEL: Record<Priority, string> = { high: 'High', medium: 'Medium', low: 'Low' }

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

export type SessionSource = 'migrated' | 'reading' | 'timer'

export interface Task {
  id: string
  title: string
  subjectId?: string
  dueDate?: ISODate
  priority: Priority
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
  /** 'builtin' = played in Quant Prep, 'zetamac' = score logged from arithmetic.zetamac.com */
  source?: DrillSource
  /** Per-operation breakdown (built-in runs only). */
  opStats?: { op: string; count: number; avgSec: number }[]
}

export type DrillSource = 'builtin' | 'zetamac'

/**
 * How a milestone can complete itself (it can always be checked by hand too).
 * - 'book:<bookId>': done when 100% of the book's TOC sections are solved
 * - 'zetamac:<n>': n < 50 → best score ≥ n on any run; n ≥ 50 → 5 runs in a row ≥ n
 *   (built-in or logged zetamac.com scores). Legacy 'zetamac50' = 'zetamac:50'.
 */
export type AutoProgress = 'none' | 'zetamac50' | `zetamac:${number}` | `book:${string}`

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
}

export type CollectionKey = Exclude<keyof AppData, 'version' | 'profile' | 'books'>
export const DATA_KEYS: (keyof AppData)[] = [
  'version',
  'profile',
  'subjects',
  'sessions',
  'tasks',
  'drills',
  'milestones',
  'books',
]
