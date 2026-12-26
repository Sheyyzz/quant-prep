# Quant Prep

A personal study cockpit for **quant interviews** (trader, dev, researcher) and **cyber** roles.
Plan sessions, track tasks, drill mental math in the Zetamac tab, see your study hours and follow a
January → July 2027 roadmap up to the day applications open.

Built with React 19 + TypeScript + Vite, Tailwind CSS, shadcn/ui-style primitives (Radix),
Recharts and React Router. Design source: [Figma](https://www.figma.com/design/mJRCtxggW2hQz5mVJEVLXb) —
the current look is “prototype A” on the *Redesign Notion* page: light sidebar, Inter, line icons, grey
everywhere, blue for actions and what is current, red only for what is late. The sidebar closes with « or
Ctrl/⌘ + \\; closed, the tab icons fade in along the left edge on hover — click one to go there, or » to reopen.

## Features

| View | What it does |
| --- | --- |
| **Dashboard** | Shortcut-first: a property list (today's sessions/tasks, days until applications, weekly goal, streak), four shortcuts (start a drill — opens the Zetamac tab, continue reading, start a session now, next NeetCode problem), a navigable schedule (‹ › to go to the previous or next day — “Today's schedule”, “Tomorrow”, “Yesterday” or “Mon, Dec 28”, with a “Today” link to come back; each row has the title on its own line, then the subject, the end time and the linked task; past sessions show “Done · 1h45” with a “Didn't do it” link, the current one its time left, today's planned ones “Start now”, future days their length), a “Done with <task>?” check-in after a linked session ends, and upcoming tasks (overdue first, then by due date) with quick add. |
| **Calendar** | **The calendar is the journal.** Day, 5 days (today − 2 … today + 2), week and month views (the last choice is remembered; keys **D**, **5**, **W**, **M**, **T** for today, **N** for a new session). Anything in the past counts as study time automatically — no logging step; mark a session “Didn't do it” to leave it out, or adjust its times. Blocks are neutral with a 4 px stripe in the subject's colour (solid, no gradients), and the state reads without colour: done = light grey with “✓ Done · 9:00–10:30”, in progress = white with a stronger edge, a shadow, a thin progress bar and “In progress · 50 min left” (updated every minute), planned = white, skipped = dashed and struck through. Blocks show what fits: 45 min or less on one line (“Title · 14:00”), up to 1 h 15 on two (the title, then “11:00–12:00 · Task title”), longer ones the title (clamped to the lines that fit), the time and a “Task · …” label; in the day view wide blocks also show the note and the task's time (“2h10 / 3h”). Everything is on the 24-hour clock (the session dialog's time fields use the browser's own time picker, shown in the format of the browser's language). The hours shown run from 1 h before the first visible session to 1 h after the last (8:00–20:00 when empty) and the grid scrolls to the current time. Drag across the grid to create a session, drag a session to move it (to another hour or day), pull its bottom edge to resize it; in the month view, drag a session onto another day. Delete with × or the Delete key — Undo in the toast. Tasks due show as grey chips with their subject's dot on their day: drag one onto a day or an hour (or press Plan) to create a linked session. The right panel (toggle in the top bar, ✕ in the panel, remembered) shows this week's total vs goal (“Today” in the day view), the streak, sessions done and hours by subject; closed, the grid takes the full width and a “6h10 done of 12 h” bar appears under the title. |
| **Tasks** | To-do list with subject, due date and an optional estimate. Each task shows the time of its linked sessions (“2h10 / 3h”), **Plan** (books the next free slot) and **▶ Start now** (a live session with a Stop button in the top bar; if the tab is closed it ends after the default hour). The task editor lists its sessions. Filters, sorting, quick add, progress by subject. |
| **Zetamac** | Arithmetic drill (route `/zetamac`; `/training` redirects there). The tab only borrows the name — no Zetamac logo or branding. The page fits one screen: a header with three cards (Best · classic, Average · last 10 with its change vs the 10 before, Zetamac 50+ with the five-run streak) and two columns. **New drill**: duration (30/60/120/180 s), operations, Add/Sub and Mul/Div ranges (− and ÷ are + and × in reverse; answers validate on every keystroke), “Reset to classic”, and a badge — green “Classic settings · counts for your best” or grey “Practice settings · own best”; a **Last run** card with the time per operation (slowest in red) and **Drill my weakest: <op>** — a run with only the slowest operation of the last 10 runs (at least 5 solved per operation); then Start drill, “Play on zetamac.com” and Space. **Recent runs**: count, All / In app / zetamac.com filter, fixed column header, every run in a list that scrolls inside the card (each score with a bar, the best in blue; a run with saved answers opens its review), and “Played on zetamac.com? [Score] + Log” pinned at the bottom. **Best per setting** (duration + operations + ranges): “Best · classic”, the Zetamac 50+ streak and the roadmap milestones count only classic runs (120 s, + − × ÷, default ranges) and scores logged from zetamac.com; other settings keep their own best, shown in the results view (every answer with its time, answers over twice your median flagged, first-try accuracy, per-operation breakdown). |
| **NeetCode** | The neetcode.io practice page embedded full height (NeetCode 150, Roadmap), with “Open in new tab” and a “NeetCode 150 solved: 37 / 150” counter you update by hand (their progress can't be read from another site). Time spent while the tab is visible and active (focus inside the page counts) becomes “NeetCode practice” sessions in the calendar, subject C++ (blocks of 5 min or more, gaps under 10 min merged). Limits: sign in on neetcode.io in a normal tab once (sign-in may not work inside the frame); LeetCode refuses to be embedded, so its links open in a new tab. If the page doesn't load within 10 s, a card offers to open it in a new tab. |
| **Cyber** | The practice sites, two or so in progress (cards) and the rest up next (rows): Hack The Box, PortSwigger, pwn.college, crackmes.one, CryptoHack, Root-Me. Each has a count you update by hand with an optional goal, **Start now** (starts a live Cyber session and opens the site in a new tab) and a plain link. **Add site** adds your own (its favicon is loaded from that site); the “…” menu moves, reorders, edits or removes one (Undo in the toast; a removed default site can be put back from Add site). The counts drive the cyber milestones of the roadmap. |
| **Library** | Read your own copy of the Green Book in the app (continuous scroll, zoom, go to page). The current chapter and table-of-contents sections (150 sub-headings, most of them problems) are detected from the page number; mark each one to do / solved / review / skipped, follow progress per chapter. Reading blocks of 5 minutes or more become “Reading · Green Book” sessions in the calendar (pauses under 10 minutes are merged). The Dashboard has a “Continue reading” shortcut. |
| **Roadmap** | Fully customisable. Milestones by month, filtered by track, overall progress; the line between two month dots fills up as the month goes by. **Edit** mode: add, edit, duplicate, delete milestones, drag them within or between months (or use the arrows), add an empty month (kept until removed) or a milestone straight into a month; each milestone can have a checklist ticked from the roadmap. **Tracks**: add, rename, recolour, reorder, delete (milestones only in a deleted track move to all tracks or are deleted). **Focus panel** per track and **countdowns** (title, date, subtitle, several of them) are edited in place and can be hidden. **Auto-complete rules** with your own values: Zetamac best classic score ≥ N or K classic runs in a row ≥ N, NeetCode ≥ N solved, a Library book ≥ X %, study hours on a subject ≥ H (from past sessions), all linked tasks done, N tasks done, checklist complete. **Templates**: start from the default roadmap, a blank one or a saved template, save yours, export / import the roadmap alone as JSON — every replacement has Undo. |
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
4. Deploy. `vercel.json` rewrites every path without a file extension to `index.html`, so deep links such as
   `/calendar` or `/tasks?filter=today` work after a refresh.

No environment variables are needed.

## Install as a desktop app

Quant Prep is an installable PWA: it opens in its own window and works offline once loaded.

- **Chrome / Edge (Windows, macOS, Linux, ChromeOS)**: open the deployed site, then click the install
  icon at the right of the address bar (or menu ⋮ → *Install Quant Prep…* / *Apps → Install this site as an app*).
- **Safari on macOS (Sonoma+)**: *File → Add to Dock…*.
- **iPhone / iPad (Safari)**: Share → *Add to Home Screen*. **Android (Chrome)**: menu ⋮ → *Install app*.

How it behaves:

- The service worker precaches the app shell and the pdf.js decoders, so every view opens without a
  network. Your data was already local (`localStorage` / IndexedDB) and stays the same in the installed app
  and in the browser tab, as long as it is the same browser profile and site.
- **Book PDFs are never cached by the service worker** — the Library keeps your copy in IndexedDB only.
- Updates install themselves: when a new version is deployed, the app reloads once and shows
  “Updated to the latest version”.
- `vercel.json` serves `sw.js` and `manifest.webmanifest` with `Cache-Control: max-age=0, must-revalidate`
  so new versions are picked up right away, and its SPA rewrite skips any path with a file extension.

## Data & privacy

- Everything is stored **locally in your browser** (`localStorage`), one key per collection:
  `quant-prep:v1:profile`, `quant-prep:v1:sessions`, `quant-prep:v1:tasks`,
  `quant-prep:v1:drills`, `quant-prep:v1:milestones`, `quant-prep:v1:subjects`, `quant-prep:v1:books`, `quant-prep:v1:neetcode`, `quant-prep:v1:roadmap`, `quant-prep:v1:cyberSites`, `quant-prep:v1:version`
  (the `v1` prefix is the storage namespace; the data inside is schema version 2).
  Nothing is sent to a server. Clearing site data, or using another browser or device, starts from scratch.
- **Export** (Settings → Your data) downloads `quant-prep-backup-YYYY-MM-DD.json`, a single `AppData`
  object with `version: 2`. Export regularly.
- **Import** accepts the same file. It is validated (version, profile, every collection's shape)
  before a confirmation dialog, and it **replaces** all current data.
- The drill settings (duration, operations, ranges) are remembered separately under
  `quant-prep:ui:drill-config:v2`; the calendar view and side-panel state under `quant-prep:ui:calendar-view`
  and `quant-prep:ui:calendar-panel`.
- **Book PDFs are never part of the app.** The Library asks you to load your own copy; it is kept in
  IndexedDB (`quant-prep:book:<bookId>`), never uploaded, bundled or exported (`*.pdf` is git-ignored).
  Only reading progress (`books`) goes into the JSON export. “Remove PDF” deletes it; Reset deletes it too.
- Older exports (without `books`, `neetcode`, `roadmap`, milestone `order` / `autoProgress`) still import; a missing
  `roadmap` gets the default tracks, focus rows and one countdown to the target date.
- Data without `cyberSites` gets the default sites and, once, the cyber milestones built around them: only untouched
  default cyber milestones are replaced (checked, edited or added ones stay), and NeetCode 150 leaves the cyber track.
- Drill runs store their setting (`ops`, `ranges`). Runs saved before that are migrated on load: missing
  operations become + − × ÷ and built-in runs get the default ranges, so a 120 s run with the four operations
  counts as classic.
- **Schema 2 (the calendar is the journal).** Study time is no longer stored: it is derived from sessions.
  Version-1 data — in this browser or in an imported file — is migrated once: journal entries linked
  to a session are dropped (the session already counts), every other entry becomes a past session
  stacked from 18:00 that day (`source: 'migrated'`), and “missed” sessions become “Didn't do it”.

### Architecture

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the file tree and data model. Persistence goes
through a `StorageAdapter` interface (`load`, `save(key, value)`, `replaceAll`). The current
implementation is `LocalStorageAdapter` (`src/data/storage/localStorage.ts`). A Supabase adapter can
be added in `src/data/storage/` and selected in `src/data/storage/index.ts` with no UI change.
