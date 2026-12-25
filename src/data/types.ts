import type { HHmm, ISODate } from '@/lib/dates'

export type Track = 'trader' | 'dev' | 'researcher' | 'cyber'

export const TRACKS: Track[] = ['trader', 'dev', 'researcher', 'cyber']
export const TRACK_LABEL: Record<Track, string> = {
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
export type AutoProgress = 'none' | 'zetamac50' | `zetamac:${number}` | `neetcode:${number}` | `book:${string}`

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

/**
 * One update of the NeetCode 150 solved count, typed in by hand (neetcode.io's progress can't be read
 * from another origin). The latest entry is the current count.
 */
export interface NeetcodeEntry {
  date: string // ISO datetime
  solved: number
}

export const NEETCODE_TOTAL = 150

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
}

export type CollectionKey = Exclude<keyof AppData, 'version' | 'profile' | 'books' | 'neetcode'>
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
]
