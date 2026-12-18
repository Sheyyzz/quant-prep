# Quant Prep

A personal study cockpit for **quant interviews** (trader, dev, researcher) and **cyber** roles.
Plan sessions, track tasks, drill mental math Zetamac-style, log study hours and follow a
January → July 2027 roadmap up to the day applications open.

Built with React 19 + TypeScript + Vite, Tailwind CSS, shadcn/ui-style primitives (Radix),
Recharts and React Router. Design source: [Figma](https://www.figma.com/design/mJRCtxggW2hQz5mVJEVLXb).

## Features

| View | What it does |
| --- | --- |
| **Dashboard** | Shortcut-first: greeting with today's sessions/tasks and the countdown, weekly-goal bar, four shortcuts (start a drill, continue reading, log study time, plan a session), today's schedule (start / done → logged in the journal), tasks due today with quick add, and this week's numbers (study time vs last week, sessions done, tasks, drill average, Green Book, streak). |
| **Calendar** | Month and week views. Create, edit and delete study sessions (title, date, start, end, subject, notes). |
| **Tasks** | To-do list with subject, due date and priority. Filters: All / Today / Upcoming / Overdue / Completed + subject + priority, sorting, quick add, progress by subject. |
| **Training** | Zetamac-style arithmetic drill (30/60/120/180 s, + − × ÷, configurable ranges; − and ÷ are + and × in reverse). Answers validate on every keystroke. Results dialog with per-operation breakdown, score history chart and recent runs. A “Play on zetamac.com” link and a field to log scores made there: both sources count in the history and for the “Zetamac 50+” milestone (five 50+ runs in a row). |
| **Journal** | Log study sessions (date, duration, subject, note). Feeds the dashboard stats. Hours by subject and a 12-week activity heatmap. |
| **Library** | Read your own copy of the Green Book in the app (continuous scroll, zoom, go to page). The current chapter and table-of-contents sections (150 sub-headings, most of them problems) are detected from the page number; mark each one to do / solved / review / skipped, follow progress per chapter, and log reading time to the Journal. The Dashboard has a “Continue reading” shortcut. |
| **Roadmap** | Milestones Jan–Jul 2027 filtered by track (Green Book, Heard on the Street, Zetamac 50+, NeetCode 150, Natenberg / Shreve, PortSwigger, CTFs, mock interviews…), overall progress, live countdown. Edit mode: add, edit, delete, reorder, move between months, reset to the default roadmap. Some milestones complete themselves (Green Book at 100% solved, Zetamac 50+ after five 50+ runs in a row). |
| **Settings** | Profile, subjects (add / rename / recolor / delete), JSON export and validated import, load demo data, reset everything (type `RESET`). |

On first launch an onboarding screen asks for your name, track, target date and weekly goal,
then starts with demo data (or an empty workspace).

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev        # http://localhost:5173
```

Other scripts:

```bash
npm run build      # type-check (tsc -b) + production build into dist/
npm run preview    # serve the production build on http://localhost:4173
npm run lint       # ESLint
```

## Deploy to Vercel

1. Push the repository to GitHub.
2. In Vercel, **Add New → Project** and import the repository.
3. Settings: **Framework preset** `Vite`, **Build command** `npm run build`, **Output directory** `dist`.
4. Deploy. `vercel.json` already rewrites every path to `index.html`, so deep links such as
   `/calendar` or `/tasks?filter=today` work after a refresh.

No environment variables are needed.

## Data & privacy

- Everything is stored **locally in your browser** (`localStorage`), one key per collection:
  `quant-prep:v1:profile`, `quant-prep:v1:sessions`, `quant-prep:v1:tasks`, `quant-prep:v1:logs`,
  `quant-prep:v1:drills`, `quant-prep:v1:milestones`, `quant-prep:v1:subjects`, `quant-prep:v1:version`.
  Nothing is sent to a server. Clearing site data, or using another browser or device, starts from scratch.
- **Export** (Settings → Your data) downloads `quant-prep-backup-YYYY-MM-DD.json`, a single `AppData`
  object with `version: 1`. Export regularly.
- **Import** accepts the same file. It is validated (version, profile, every collection's shape)
  before a confirmation dialog, and it **replaces** all current data.
- The drill settings (duration, operations, ranges) are remembered separately under
  `quant-prep:ui:drill-config:v2`.
- **Book PDFs are never part of the app.** The Library asks you to load your own copy; it is kept in
  IndexedDB (`quant-prep:book:<bookId>`), never uploaded, bundled or exported (`*.pdf` is git-ignored).
  Only reading progress (`books`) goes into the JSON export. “Remove PDF” deletes it; Reset deletes it too.
- Older exports (without `books`, milestone `order` / `autoProgress`) still import.

### Architecture

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the file tree and data model. Persistence goes
through a `StorageAdapter` interface (`load`, `save(key, value)`, `replaceAll`). The current
implementation is `LocalStorageAdapter` (`src/data/storage/localStorage.ts`). A Supabase adapter can
be added in `src/data/storage/` and selected in `src/data/storage/index.ts` with no UI change.
