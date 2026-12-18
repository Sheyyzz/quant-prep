# Quant Prep — Architecture & data model

## File tree

```
quant-prep/
├── docs/ARCHITECTURE.md        ← this file
├── index.html                  ← Jost font, meta viewport
├── vercel.json                 ← SPA rewrites (React Router)
├── tailwind.config.ts          ← theme: lavender canvas, ink, royal blue
├── src/
│   ├── main.tsx                ← BrowserRouter + DataProvider
│   ├── App.tsx                 ← routes
│   ├── index.css               ← Tailwind layers + CSS tokens (shadcn)
│   ├── lib/
│   │   ├── utils.ts            ← cn(), uid()
│   │   ├── dates.ts            ← date helpers (ISO yyyy-MM-dd, HH:mm)
│   │   ├── stats.ts            ← derived stats (hours/day, totals, streaks)
│   │   └── drill.ts            ← Zetamac-style problem generator
│   ├── data/
│   │   ├── types.ts            ← domain model (below)
│   │   ├── defaults.ts         ← default subjects, roadmap milestones, demo data
│   │   ├── storage/
│   │   │   ├── adapter.ts      ← StorageAdapter interface
│   │   │   ├── localStorage.ts ← LocalStorageAdapter (current)
│   │   │   └── index.ts        ← picks the adapter (Supabase later)
│   │   ├── DataProvider.tsx    ← React context: state + persistence
│   │   ├── validate.ts         ← import validation (version 1)
│   │   └── hooks.ts            ← useData(), useProfile(), useSubjects()
│   ├── components/
│   │   ├── ui/                 ← shadcn/ui primitives (button, card, dialog…)
│   │   ├── layout/             ← AppShell, Sidebar, MobileNav, Topbar
│   │   ├── SubjectChip.tsx
│   │   ├── SessionDialog.tsx   ← create/edit a session (shared by Calendar & Dashboard)
│   │   └── PageHeader.tsx
│   └── pages/
│       ├── Dashboard.tsx
│       ├── Calendar.tsx
│       ├── Tasks.tsx
│       ├── Training.tsx        ← Zetamac-style mental math
│       ├── Journal.tsx
│       ├── Roadmap.tsx
│       └── Settings.tsx        ← profile, JSON export/import, reset
```

## Data model

```ts
type Track = 'trader' | 'dev' | 'researcher' | 'cyber'
type ISODate = string   // 'yyyy-MM-dd'
type HHmm = string      // '14:30'

interface Profile   { name: string; track: Track; school?: string; targetDate: ISODate;
                      goal?: string; weeklyGoalHours?: number }
interface Subject   { id: string; name: string; color: string }      // Probability, Mental math, C++…
interface Session   { id; title; date: ISODate; start: HHmm; end: HHmm; subjectId; notes? }
interface Task      { id; title; subjectId?; dueDate?: ISODate; priority: 'low'|'medium'|'high';
                      done: boolean; createdAt: string; completedAt?: string }
interface LogEntry  { id; date: ISODate; minutes: number; subjectId; note? }   // feeds stats
interface DrillScore{ id; date: string /* ISO datetime */; score: number; durationSec: number;
                      ops?: string[] /* e.g. ['+','−','×','÷'] */ }
interface Milestone { id; title; description?; month: 'yyyy-MM'; tracks: Track[] /* [] = all */;
                      done: boolean; doneAt?: string }

interface AppData {
  version: 1
  profile: Profile
  subjects: Subject[]
  sessions: Session[]
  tasks: Task[]
  logs: LogEntry[]
  drills: DrillScore[]
  milestones: Milestone[]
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
- **Total hours**: sum of `logs.minutes` / 60.
- **Weekly chart**: hours per day (Mon→Sun) of the current week, from `logs`.

## Design

Figma (all desktop screens, dialogs, states, components): https://www.figma.com/design/mJRCtxggW2hQz5mVJEVLXb
