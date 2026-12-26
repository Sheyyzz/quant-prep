# Quant Prep — Architecture & data model

## File tree

```
quant-prep/
├── docs/ARCHITECTURE.md        ← this file
├── index.html                  ← Inter font, meta viewport
├── vercel.json                 ← SPA rewrites (React Router)
├── tailwind.config.ts          ← theme: Notion-style greys, ink, royal blue (prototype A)
├── src/
│   ├── main.tsx                ← BrowserRouter + DataProvider
│   ├── App.tsx                 ← routes
│   ├── index.css               ← Tailwind layers + CSS tokens (shadcn)
│   ├── lib/
│   │   ├── utils.ts            ← cn(), uid()
│   │   ├── dates.ts            ← date helpers (ISO yyyy-MM-dd, HH:mm, 24-hour formatting)
│   │   ├── stats.ts            ← derived stats (hours/day, totals, streaks)
│   │   ├── drill.ts            ← drill problem generator, settings (classic vs practice), best per setting, weakest op
│   │   ├── milestones.ts       ← auto-complete rules: parse / format / label / progress (classic runs only for Zetamac)
│   │   └── roadmap.ts          ← milestone placement (drag and drop), duplicate, month-line progress, roadmap files
│   ├── data/
│   │   ├── types.ts            ← domain model (below)
│   │   ├── defaults.ts         ← default subjects, roadmap milestones, demo data
│   │   ├── storage/
│   │   │   ├── adapter.ts      ← StorageAdapter interface
│   │   │   ├── localStorage.ts ← LocalStorageAdapter (current)
│   │   │   └── index.ts        ← picks the adapter (Supabase later)
│   │   ├── DataProvider.tsx    ← React context: state + persistence
│   │   ├── validate.ts         ← import validation (version 1 or 2)
│   │   ├── normalize.ts        ← defaults + v1 → v2 migration (logs → sessions)
│   │   ├── activity.ts         ← active-time timer + study blocks → calendar sessions
│   │   ├── live.ts             ← “Start now” live session (useLiveSession)
│   │   └── hooks.ts            ← useData(), useProfile(), useSubjects()
│   ├── components/
│   │   ├── ui/                 ← shadcn/ui primitives (button, card, dialog…)
│   │   ├── layout/             ← AppShell, Sidebar, MobileNav, Topbar
│   │   ├── SubjectChip.tsx     ← SubjectTag (colour bar, used everywhere), SubjectDot, SubjectChip
│   │   ├── SessionDialog.tsx   ← create/edit a session, optional task picker
│   │   ├── roadmap/            ← Roadmap editors (tracks, focus, countdowns, templates, milestone dialog)
│   │   ├── TimeStats.tsx       ← Calendar side panel: total vs goal, streak, hours by subject
│   │   ├── LivePill.tsx        ← top-bar indicator + Stop for the live session
│   │   └── PageHeader.tsx
│   └── pages/
│       ├── Dashboard.tsx
│       ├── Calendar.tsx
│       ├── Tasks.tsx
│       ├── Zetamac.tsx         ← arithmetic drill (/zetamac, /training redirects)
│       ├── Cyber.tsx           ← practice sites: counts, Start now, add / edit (components/cyber/, lib/cyber.ts)
│       ├── NeetCode.tsx        ← neetcode.io in an iframe + solved counter
│       ├── Library.tsx         ← Green Book reader
│       ├── Roadmap.tsx
│       └── Settings.tsx        ← profile, JSON export/import, reset
```

## Data model

```ts
type Track = string    // a roadmap track id ('trader', 'dev', 'researcher', 'cyber' by default)
type ISODate = string   // 'yyyy-MM-dd'
type HHmm = string      // '14:30'

interface Profile   { name: string; track: Track; school?: string; targetDate: ISODate;
                      goal?: string; weeklyGoalHours?: number }
interface Subject   { id: string; name: string; color: string }      // Probability, Mental math, C++…
interface Session   { id; title; date: ISODate; start: HHmm; end: HHmm; subjectId; notes?;
                      taskId?: string;                 // the task it works on
                      skipped?: boolean;               // "Didn't do it": counts 0
                      source?: 'migrated' | 'reading' | 'timer' | 'neetcode' }
interface Task      { id; title; subjectId?; dueDate?: ISODate;  // priority was removed; stored values are dropped on load
                      done: boolean; createdAt: string; completedAt?: string; estimateMin?: number }
interface DrillScore{ id; date: string /* ISO datetime */; score: number; durationSec: number;
                      ops?: string[]; ranges?: { add: { a; b }; mul: { a; b } };  // setting of the run
                      source?: 'builtin' | 'zetamac'; opStats?: { op; count; avgSec }[];
                      answers?: { text; answer; op; ms; mistake? }[] }  // built-in runs: every answer, for review
interface Milestone { id; title; description?; month: 'yyyy-MM'; tracks: Track[] /* [] = all */;
                      order: number; done: boolean; doneAt?: string; targetDate?: ISODate;
                      autoProgress?: string     // rule, e.g. 'zetamac:streak:5:50', 'hours:sub-prob:40', 'tasks:linked'
                      checklist?: { id; text; done }[]; taskIds?: string[] }
interface RoadmapConfig {                         // everything on the roadmap page but the milestones
  tracks: { id; label; color }[]                  // customisable (add, rename, recolour, reorder, delete)
  focus: Record<Track, { id; label; value }[]>    // focus panel rows per track
  showFocus: boolean
  countdowns: { id; title; date: ISODate; subtitle? }[]
  showCountdowns: boolean
  months: string[]                                // 'yyyy-MM' kept even with no milestone
  templates: { id; name; createdAt; tracks; focus; milestones }[]
}
interface BookProgress { lastPdfPage: number; currentProblemId?: string; readingSeconds: number;
                         statuses: { problemId; status: 'todo'|'solved'|'review'|'skipped'; updatedAt }[] }
interface CyberSite { id; name; url /* http(s) only */; description?; category?; unit; count; goal?; active }
interface NeetcodeEntry { date: string /* ISO datetime */; solved: number /* 0–150 */ }

interface AppData {
  version: 2
  profile: Profile
  subjects: Subject[]
  sessions: Session[]
  tasks: Task[]
  drills: DrillScore[]
  milestones: Milestone[]
  books: Record<string, BookProgress>   // keyed by book id ('green-book')
  neetcode: NeetcodeEntry[]            // solved-count history, latest = current; same-day updates replace
  cyberSites: CyberSite[]              // Cyber tab, display order; missing → defaults + one-time cyber roadmap upgrade (normalize.ts)
  roadmap: RoadmapConfig               // filled with the defaults when missing (older stores and exports)
}
```

### Storage layer

```ts
interface StorageAdapter {
  load(): Promise<AppData | null>
  save<K extends keyof AppData>(key: K, value: AppData[K]): Promise<void>
  replaceAll(data: AppData): Promise<void>
  clear(): Promise<void>          // used by Settings → Reset
}
```

- `LocalStorageAdapter` stores each collection under `quant-prep:v1:<key>`.
- Saving is per collection, so a future `SupabaseAdapter` maps each key to a table
  (`profile`, `subjects`, `sessions`, …) with no change to the UI.
- The `DataProvider` keeps everything in memory, writes through the adapter, and exposes
  `exportJSON()` / `importJSON()` (validated against `version`).

### Derived stats (never stored)

- **Today's tasks**: open tasks due today (or overdue).
- **Completed tasks**: tasks with `done = true`.
- **Study time — the calendar is the journal.** Nothing is logged by hand. A non-skipped session
  counts the part of `[date start, date end]` that lies at or before *now*: past sessions count fully,
  the current one what has elapsed, future ones 0. One selector, `doneTime(sessions, now, range?)` in
  `src/lib/time.ts`, returns `{ total, bySession, byDate, bySubject, byTask }` (minutes) and feeds every
  stat: dashboard week numbers, streak, calendar side panel, task time spent, focus suggestion.
- **Session state** (`sessionState`): `done` | `current` | `planned` | `skipped`.
- **Live session** (“▶ Start now”): an ordinary session with `source: 'timer'` and `end` = now + 1 h,
  pushed forward while the app is open; Stop sets `end` to now. Only its id is kept per browser
  (`quant-prep:ui:live-session`), so a closed tab just leaves the default end.
- **Reading**: active reading blocks of ≥ 5 min in the Library create or extend (gap < 10 min) a past
  `source: 'reading'` session “Reading · Green Book”. Drill runs do not create sessions.
- **NeetCode practice**: same rules (`src/data/activity.ts`) on the NeetCode tab while it is visible and
  active (window focused, or focus inside the iframe): `source: 'neetcode'` session “NeetCode practice”, subject C++.
- **Migration v1 → v2** (`normalize.ts`, on load and on import): logs with `sessionId` are dropped;
  others become past sessions stacked from 18:00 on their date (`source: 'migrated'`); `missed` → `skipped`.

## Design

Figma (all desktop screens, dialogs, states, components): https://www.figma.com/design/mJRCtxggW2hQz5mVJEVLXb

### Library (books)

- `src/data/books/` holds book indexes (`BookIndex`: chapters → sections → problems, printed page numbers
  and `pdfPageOffset`). `greenBook.ts` is built from the table of contents only.
- The PDF is the user's own copy, stored in IndexedDB (`src/lib/idb.ts`, key `quant-prep:book:<bookId>`),
  never in the repo, the bundle or the JSON export. Only `AppData.books` (progress) is exported.
- Position detection: `printedPage = pdfPage - pdfPageOffset` → chapter/section = last entry with
  `page <= printedPage`; problems on the page = those starting on it plus the one started before it.
- Milestones with `autoProgress` are checked by `<AutoMilestones />` when their condition becomes met
  (`book:<id>` at 100% solved, `zetamac:50` after 5 classic runs in a row ≥ 50 — classic = 120 s, + − × ÷,
  default ranges, or a score logged from zetamac.com —, `neetcode:<n>` when the latest
  NeetCode entry is ≥ n, `site:<id>:<n>` when the count of a Cyber site is ≥ n). Only the not met → met transition checks a milestone, so it can still be unchecked by hand.
