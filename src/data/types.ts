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

export interface Session {
  id: string
  title: string
  date: ISODate
  start: HHmm
  end: HHmm
  subjectId: string
  notes?: string
}

export interface Task {
  id: string
  title: string
  subjectId?: string
  dueDate?: ISODate
  priority: Priority
  done: boolean
  createdAt: string
  completedAt?: string
}

export interface LogEntry {
  id: string
  date: ISODate
  minutes: number
  subjectId: string
  note?: string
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
 * - 'book:<bookId>': done when 100% of the book's problems are solved
 * - 'zetamac50': done after 5 runs in a row ≥ 50 (built-in or logged zetamac.com scores)
 */
export type AutoProgress = 'none' | 'zetamac50' | `book:${string}`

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

export interface AppData {
  version: 1
  profile: Profile
  subjects: Subject[]
  sessions: Session[]
  tasks: Task[]
  logs: LogEntry[]
  drills: DrillScore[]
  milestones: Milestone[]
}

export type CollectionKey = Exclude<keyof AppData, 'version' | 'profile'>
export const DATA_KEYS: (keyof AppData)[] = [
  'version',
  'profile',
  'subjects',
  'sessions',
  'tasks',
  'logs',
  'drills',
  'milestones',
]
