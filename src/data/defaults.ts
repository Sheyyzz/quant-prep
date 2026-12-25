import { addDays, startOfWeek, subDays } from 'date-fns'
import { hhmmFromMinutes, toISODate, WEEK_OPTS } from '@/lib/dates'
import { SCHEMA_VERSION, type AppData, type FocusItem, type RoadmapConfig, type RoadmapTrack, type DrillRanges, type DrillScore, type Milestone, type NeetcodeEntry, type Profile, type Session, type Subject, type Task } from './types'

export const APPLICATIONS_OPEN: string = '2027-07-01'

export const SUBJECT_PALETTE = [
  '#1F3FD1',
  '#7C3AED',
  '#0E8FD6',
  '#0F9F6E',
  '#E58A00',
  '#E5484D',
  '#DB2777',
  '#121216',
]

export const DEFAULT_SUBJECTS: Subject[] = [
  { id: 'sub-prob', name: 'Probability', color: '#1F3FD1' },
  { id: 'sub-math', name: 'Mental math', color: '#7C3AED' },
  { id: 'sub-cpp', name: 'C++', color: '#0E8FD6' },
  { id: 'sub-ml', name: 'Stats / ML', color: '#0F9F6E' },
  { id: 'sub-mm', name: 'Market making', color: '#E58A00' },
  { id: 'sub-cyber', name: 'Cyber', color: '#E5484D' },
]

export const DEFAULT_PROFILE: Profile = {
  name: 'Alex Johnson',
  track: 'trader',
  school: 'KTH Royal Institute of Technology',
  goal: 'Quant Trader internship, summer 2028',
  targetDate: APPLICATIONS_OPEN,
  weeklyGoalHours: 12,
}

export const DEFAULT_TRACKS: RoadmapTrack[] = [
  { id: 'trader', label: 'Trader', color: '#1F3FD1' },
  { id: 'dev', label: 'Dev', color: '#0E8FD6' },
  { id: 'researcher', label: 'Researcher', color: '#7C3AED' },
  { id: 'cyber', label: 'Cyber', color: '#E5484D' },
]

const focusRows = (track: string, rows: [string, string][]): FocusItem[] => rows.map(([label, value], i) => ({ id: `focus-${track}-${i}`, label, value }))

export const DEFAULT_FOCUS: Record<string, FocusItem[]> = {
  trader: focusRows('trader', [
    ['Core', 'Probability, mental math, market making'],
    ['Books', 'Green Book, Heard on the Street, Natenberg'],
    ['Speed', 'Zetamac 50+'],
    ['Practice', '10 mock interviews'],
  ]),
  dev: focusRows('dev', [
    ['Core', 'C++, data structures, systems & networking'],
    ['Books', 'Effective Modern C++, CLRS (selected chapters)'],
    ['Practice', 'NeetCode 150, low-latency side project'],
    ['Interviews', 'Live coding mocks ×5'],
  ]),
  researcher: focusRows('researcher', [
    ['Core', 'Probability, statistics, ML, stochastic calculus'],
    ['Books', 'Green Book, Shreve I, ESL'],
    ['Speed', 'Zetamac 50+'],
    ['Practice', 'Kaggle notebook + research write-up'],
  ]),
  cyber: focusRows('cyber', [
    ['Core', 'Web security, networking, Linux, scripting'],
    ['Labs', 'PortSwigger Web Security Academy'],
    ['Competitions', 'CTFs on CTFtime, write-ups'],
    ['Practice', 'NeetCode 150 + mock interviews'],
  ]),
}

/** Default roadmap settings: the four tracks, their focus, one countdown to the profile's target date. */
export function defaultRoadmap(profile: Profile = DEFAULT_PROFILE): RoadmapConfig {
  return {
    tracks: DEFAULT_TRACKS.map((t) => ({ ...t })),
    focus: Object.fromEntries(Object.entries(DEFAULT_FOCUS).map(([k, v]) => [k, v.map((f) => ({ ...f }))])),
    showFocus: true,
    countdowns: [{ id: 'cd-applications', title: 'Applications open', date: profile.targetDate, subtitle: 'Summer internships' }],
    showCountdowns: true,
    months: [],
    templates: [],
  }
}

type MilestoneSeed = Omit<Milestone, 'done' | 'doneAt' | 'order'>

export const DEFAULT_MILESTONES: MilestoneSeed[] = [
  { id: 'ms-greenbook-1', month: '2027-01', tracks: ['trader', 'researcher', 'dev'], title: 'Green Book — chapters 1–3', description: 'Brain teasers, calculus & linear algebra, probability theory basics.' },
  { id: 'ms-zetamac-35', month: '2027-01', tracks: ['trader', 'researcher'], title: 'Zetamac 35+', description: 'Best classic score of 35 or more (Zetamac tab, classic settings, or zetamac.com).', autoProgress: 'zetamac:35' },
  { id: 'ms-portswigger-1', month: '2027-01', tracks: ['cyber'], title: 'PortSwigger Academy — SQLi & XSS', description: 'All apprentice + practitioner labs for both topics.' },
  { id: 'ms-neetcode-50', month: '2027-02', tracks: ['dev', 'trader', 'researcher'], title: 'NeetCode 150 — first 50', description: 'Arrays, two pointers, sliding window, stack, binary search.', autoProgress: 'neetcode:50' },
  { id: 'ms-greenbook-full', month: '2027-02', tracks: ['trader', 'researcher', 'dev'], title: 'Green Book — full', description: 'Every section solved — tracked in the Library.', autoProgress: 'book:green-book' },
  { id: 'ms-heard', month: '2027-03', tracks: ['trader', 'researcher'], title: 'Heard on the Street', description: 'Quantitative questions, all sections, with timed redo.' },
  { id: 'ms-ctf-1', month: '2027-03', tracks: ['cyber'], title: 'First CTF (team)', description: 'Play a weekend CTF and write up 3 challenges.' },
  { id: 'ms-zetamac-50', month: '2027-04', tracks: ['trader', 'researcher'], title: 'Zetamac 50+', description: '5 classic runs in a row at 50+ (Zetamac tab, classic settings, or zetamac.com).', autoProgress: 'zetamac:50' },
  { id: 'ms-natenberg', month: '2027-04', tracks: ['trader'], title: 'Natenberg — Option Volatility & Pricing', description: 'Parts I–III, Greeks and volatility trading strategies.' },
  { id: 'ms-shreve', month: '2027-04', tracks: ['researcher'], title: 'Shreve — Stochastic Calculus I', description: 'Binomial model, martingales, risk-neutral pricing.' },
  { id: 'ms-portswigger-2', month: '2027-04', tracks: ['cyber'], title: 'PortSwigger Academy — full apprentice path', description: 'Auth, access control, SSRF, deserialization.' },
  { id: 'ms-neetcode-150', month: '2027-05', tracks: ['dev', 'trader', 'researcher', 'cyber'], title: 'NeetCode 150 — complete', description: 'Trees, graphs, DP, heaps, intervals.', autoProgress: 'neetcode:150' },
  { id: 'ms-cpp', month: '2027-05', tracks: ['dev'], title: 'Low-latency C++ project', description: 'Order book + matching engine with benchmarks.' },
  { id: 'ms-ctf-2', month: '2027-05', tracks: ['cyber'], title: 'CTF top 25%', description: 'Finish in the top quarter of a rated CTFtime event.' },
  { id: 'ms-mock-1', month: '2027-06', tracks: [], title: 'Mock interviews ×5', description: 'Book 5 mocks with peers, keep feedback in the session notes.' },
  { id: 'ms-cv', month: '2027-06', tracks: [], title: 'CV & applications list ready', description: 'One-page CV reviewed, 30 firms shortlisted with deadlines.' },
  { id: 'ms-apply', month: '2027-07', tracks: [], title: 'Applications open — apply', description: 'Submit the first wave of applications on day one.' },
]

export function defaultMilestones(): Milestone[] {
  const perMonth = new Map<string, number>()
  return DEFAULT_MILESTONES.map((m) => {
    const order = perMonth.get(m.month) ?? 0
    perMonth.set(m.month, order + 1)
    return { ...m, order, done: false }
  })
}

/** Empty workspace: profile + subjects + roadmap, no activity. */
export function emptyData(profile: Profile = DEFAULT_PROFILE): AppData {
  return {
    version: SCHEMA_VERSION,
    profile,
    subjects: DEFAULT_SUBJECTS.map((s) => ({ ...s })),
    sessions: [],
    tasks: [],
    drills: [],
    milestones: defaultMilestones(),
    books: {},
    neetcode: [],
    roadmap: defaultRoadmap(profile),
  }
}

/** Deterministic pseudo-random so demo data looks the same on each load. */
function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

/** Realistic demo workspace relative to `today`. */
export function demoData(today = new Date(), profile: Profile = DEFAULT_PROFILE): AppData {
  const rand = rng(42)
  const d = (offset: number) => toISODate(addDays(today, offset))
  const weekStart = startOfWeek(today, WEEK_OPTS)
  const w = (dayIdx: number) => toISODate(addDays(weekStart, dayIdx))
  const sub = (i: number) => DEFAULT_SUBJECTS[i].id

  const sessions: Session[] = [
    { id: 'demo-s1', title: 'Zetamac drill ×3', date: d(0), start: '09:00', end: '09:45', subjectId: sub(1), taskId: 'demo-t2' },
    { id: 'demo-s2', title: 'Green Book ch. 4 — Probability', date: d(0), start: '11:00', end: '12:45', subjectId: sub(0), taskId: 'demo-t1' },
    { id: 'demo-s3', title: 'Mock interview with Sam', date: d(0), start: '14:00', end: '15:30', subjectId: sub(4), notes: 'Market-making game + 2 brainteasers.' },
    { id: 'demo-s4', title: 'PortSwigger: SQLi labs', date: d(0), start: '16:00', end: '18:00', subjectId: sub(5) },
    { id: 'demo-s5', title: 'NeetCode — sliding window', date: w(0), start: '10:00', end: '11:30', subjectId: sub(2) },
    { id: 'demo-s6', title: 'Linear regression recap', date: w(1), start: '14:00', end: '15:30', subjectId: sub(3) },
    { id: 'demo-s7', title: 'Expected value drills', date: w(2), start: '09:30', end: '11:00', subjectId: sub(0) },
    { id: 'demo-s8', title: 'C++ move semantics', date: w(3), start: '13:00', end: '14:30', subjectId: sub(2) },
    { id: 'demo-s9', title: 'Weekly review', date: w(6), start: '17:00', end: '18:00', subjectId: sub(0) },
    { id: 'demo-s10', title: 'Read Natenberg ch. 2 — Contract specs', date: d(3), start: '10:00', end: '12:00', subjectId: sub(4), taskId: 'demo-t5' },
    { id: 'demo-s13', title: 'Green Book ch. 4 — first pass', date: d(-1), start: '19:00', end: '20:30', subjectId: sub(0), taskId: 'demo-t1' },
    { id: 'demo-s11', title: 'OverTheWire Bandit', date: d(5), start: '15:00', end: '17:00', subjectId: sub(5) },
    { id: 'demo-s12', title: 'Mental math sprint', date: d(-6), start: '08:30', end: '09:00', subjectId: sub(1) },
  ]

  const created = subDays(today, 10).toISOString()
  const tasks: Task[] = [
    { id: 'demo-t1', title: 'Finish Green Book chapter 4 exercises', subjectId: sub(0), dueDate: d(0), done: false, createdAt: created, estimateMin: 240 },
    { id: 'demo-t2', title: 'Three Zetamac runs above 40', subjectId: sub(1), dueDate: d(0), done: false, createdAt: created },
    { id: 'demo-t3', title: 'Solve NeetCode "Longest Repeating Character Replacement"', subjectId: sub(2), dueDate: d(-1), done: false, createdAt: created },
    { id: 'demo-t4', title: 'Write up the SQLi blind lab', subjectId: sub(5), dueDate: d(-2), done: false, createdAt: created },
    { id: 'demo-t5', title: 'Read Natenberg ch. 2 — Contract specs', subjectId: sub(4), dueDate: d(4), done: false, createdAt: created, estimateMin: 120 },
    { id: 'demo-t6', title: 'Implement a lock-free SPSC queue', subjectId: sub(2), dueDate: d(6), done: false, createdAt: created, estimateMin: 300 },
    { id: 'demo-t7', title: 'Review bias–variance trade-off', subjectId: sub(3), dueDate: d(4), done: false, createdAt: created },
    { id: 'demo-t8', title: 'Book a mock interview for next week', subjectId: sub(4), dueDate: d(1), done: false, createdAt: created },
  ]
  // Completed history
  // [title, subject index]: 0 Probability · 1 Mental math · 2 C++ · 3 Stats/ML · 4 Market making · 5 Cyber
  const doneTitles: [string, number][] = [
    ['Green Book ch. 3 problems', 0], ['Bayes theorem flashcards', 0], ['Zetamac 35 streak', 1], ['Two-sum variations', 2],
    ['Read "Heard on the Street" intro', 4], ['C++ smart pointers notes', 2], ['Kelly criterion derivation', 4],
    ['XSS reflected labs', 5], ['Coin-flip game EV', 0], ['Regression assumptions', 3], ['Binary search drills', 2],
    ['Martingale intro', 0], ['Market-making game rules', 4], ['Hash map internals', 2], ['Burp Suite setup', 5],
  ]
  doneTitles.forEach(([title, subject], i) => {
    const doneDay = subDays(today, Math.floor(i * 1.6) + 1)
    tasks.push({
      id: `demo-td${i}`,
      title,
      subjectId: sub(subject),
      dueDate: toISODate(doneDay),
      done: true,
      createdAt: subDays(doneDay, 3).toISOString(),
      completedAt: doneDay.toISOString(),
    })
  })

  // ~12 weeks of past study sessions (the calendar is the journal), skewed so recent weeks look active.
  // Days that already have planned sessions are left as they are.
  const TITLES: string[][] = [
    ['Probability problem set', 'Green Book review', 'Bayes drills'],
    ['Mental math sprint', 'Zetamac runs'],
    ['LeetCode practice', 'C++ reading'],
    ['Statistics review', 'ML notes'],
    ['Market-making game', 'Options reading'],
    ['PortSwigger labs', 'CTF practice'],
  ]
  const plannedDays = new Set(sessions.map((x) => x.date))
  for (let back = 83; back >= 1; back--) {
    const date = toISODate(subDays(today, back))
    if (plannedDays.has(date)) continue
    if (rand() < (back > 30 ? 0.35 : 0.15)) continue
    const count = 1 + Math.floor(rand() * 2.3)
    let start = 8 * 60 + 30
    for (let k = 0; k < count; k++) {
      const minutes = 25 + Math.round(rand() * 8) * 10
      const subject = Math.floor(rand() * 6)
      const titles = TITLES[subject]
      sessions.push({
        id: `demo-h${back}-${k}`,
        title: titles[Math.floor(rand() * titles.length)],
        date,
        start: hhmmFromMinutes(start),
        end: hhmmFromMinutes(start + minutes),
        subjectId: sub(subject),
      })
      start += minutes + 30
    }
  }

  const drills: DrillScore[] = []
  for (let i = 0; i < 24; i++) {
    const at = subDays(today, 48 - i * 2) // last demo run is 2 days ago
    at.setHours(8 + (i % 10), (i * 7) % 60)
    drills.push({
      id: `demo-d${i}`,
      date: at.toISOString(),
      score: Math.round(22 + i * 0.9 + rand() * 6),
      durationSec: 120,
      ops: ['+', '−', '×', '÷'],
      source: i % 4 === 3 ? 'zetamac' : 'builtin',
    })
  }
  // Built-in runs carry their setting and a per-operation breakdown (+ fastest, ÷ slowest).
  const OP_SEC: [string, number][] = [['+', 1.6], ['−', 2.1], ['×', 3.0], ['÷', 3.4]]
  const ranges: DrillRanges = { add: { a: [2, 100], b: [2, 100] }, mul: { a: [2, 12], b: [2, 100] } }
  for (const d of drills) {
    if (d.source === 'zetamac') continue
    d.ranges = ranges
    const per = Math.floor(d.score / 4)
    d.opStats = OP_SEC.map(([op, sec], k) => ({ op, count: k === 0 ? d.score - per * 3 : per, avgSec: +(sec + (rand() - 0.5) * 0.4).toFixed(2) }))
  }
  // Two practice runs (other settings): they keep their own best, outside the classic stats.
  drills.push(
    { id: 'demo-p1', date: subDays(today, 5).toISOString(), score: 31, durationSec: 60, ops: ['×', '÷'], source: 'builtin', ranges, opStats: [{ op: '×', count: 16, avgSec: 1.8 }, { op: '÷', count: 15, avgSec: 2.1 }] },
    { id: 'demo-p2', date: subDays(today, 9).toISOString(), score: 58, durationSec: 120, ops: ['+', '−'], source: 'builtin', ranges, opStats: [{ op: '+', count: 30, avgSec: 1.9 }, { op: '−', count: 28, avgSec: 2.3 }] },
  )

  // Demo scores already reach 35+: that milestone starts checked.
  const milestones = defaultMilestones().map((m) => (m.id === 'ms-zetamac-35' ? { ...m, done: true, doneAt: subDays(today, 20).toISOString() } : m))
  // Green Book: brain teasers under way (statuses only; the PDF is the user's own copy).
  const at = subDays(today, 1).toISOString()
  const solved = ['2.1:0', '2.1:1', '2.2:0', '2.2:1', '2.2:2', '2.2:3', '2.2:5']
  const books = {
    'green-book': {
      lastPdfPage: 7 + 16,
      currentProblemId: '2.2:4',
      readingSeconds: 3 * 3600 + 20 * 60,
      statuses: [
        ...solved.map((problemId) => ({ problemId, status: 'solved' as const, updatedAt: at })),
        { problemId: '2.2:4', status: 'review' as const, updatedAt: at },
      ],
    },
  }

  // NeetCode 150: solved count logged every few days, 37 today-ish.
  const neetcode: NeetcodeEntry[] = [3, 8, 12, 15, 19, 22, 26, 29, 33, 37].map((solved, i) => {
    const at = subDays(today, 40 - i * 4)
    at.setHours(21, 10)
    return { date: at.toISOString(), solved }
  })

  return { version: SCHEMA_VERSION, profile, subjects: DEFAULT_SUBJECTS.map((s) => ({ ...s })), sessions, tasks, drills, milestones, books, neetcode, roadmap: defaultRoadmap(profile) }
}
