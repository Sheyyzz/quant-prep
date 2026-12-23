import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { differenceInCalendarDays, endOfWeek, format, startOfWeek, subWeeks } from 'date-fns'
import { ArrowRight, BookOpen, CalendarDays, CalendarPlus, Check, CheckSquare, Play, Plus, Zap } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { SessionDialog, type SessionDraft } from '@/components/SessionDialog'
import { SubjectDot } from '@/components/SubjectChip'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { useToast } from '@/components/ui/toast-context'
import { bookStats, flatProblems, GREEN_BOOK } from '@/data/books'
import { useData, useSubjects } from '@/data/hooks'
import { useLiveSession } from '@/data/live'
import type { Session, Task } from '@/data/types'
import { daysUntil, formatMinutes, todayISO, toISODate, WEEK_OPTS } from '@/lib/dates'
import { BOOK_PDF_KEY, getFile } from '@/lib/idb'
import { isOverdue } from '@/lib/stats'
import { countedMinutes, doneTime, sessionDate, sessionState, streak } from '@/lib/time'
import { cn, pluralize, uid } from '@/lib/utils'

/* ---------- helpers ---------- */

function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), ms)
    return () => window.clearInterval(t)
  }, [ms])
  return now
}

const fmtH = (h: number) => (Number.isInteger(h) ? String(h) : h.toFixed(1))

function greeting(d: Date) {
  const h = d.getHours()
  return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

/* ---------- page ---------- */

export default function Dashboard() {
  const { data } = useData()
  const now = useNow()
  const today = todayISO()
  const [sessionDialog, setSessionDialog] = useState<{ open: boolean; initial?: SessionDraft }>({ open: false })
  const { subjects } = useSubjects()
  const { live, start } = useLiveSession()
  const toast = useToast()

  const todaySessions = data.sessions.filter((s) => s.date === today)
  const dueToday = data.tasks.filter((t) => !t.done && t.dueDate && t.dueDate <= today)
  const days = daysUntil(data.profile.targetDate)
  const firstName = data.profile.name.trim().split(/\s+/)[0] || 'there'

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[28px] font-medium leading-[1.15] tracking-[-1px] sm:text-[32px]">
            {greeting(now)}, {firstName}
          </h1>
          <p className="mt-1 text-[13px] text-txt-secondary">
            {format(now, 'EEEE, MMM d')} · {pluralize(todaySessions.length, 'session')} and {pluralize(dueToday.length, 'task')} today ·{' '}
            {pluralize(days, 'day')} until applications open
          </p>
        </div>
      </header>

      <Shortcuts
        live={live}
        onStart={() => {
          if (live) return
          const s = start({ title: 'Study session', subjectId: subjects[0]?.id ?? '' })
          if (s)
            toast({
              title: 'Session started',
              description: 'It lands in your calendar — press Stop at the top when you finish',
              tone: 'info',
              action: { label: 'Edit', onClick: () => setSessionDialog({ open: true, initial: s }) },
            })
        }}
        onPlan={() => setSessionDialog({ open: true, initial: { date: today } })}
      />

      <TaskPrompt now={now} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <ScheduleCard
          sessions={todaySessions}
          now={now}
          onAdd={() => setSessionDialog({ open: true, initial: { date: today } })}
          onEdit={(s) => setSessionDialog({ open: true, initial: s })}
        />
        <DueTodayCard />
        <WeekCard now={now} />
      </div>

      <SessionDialog open={sessionDialog.open} initial={sessionDialog.initial} onOpenChange={(open) => setSessionDialog((d) => ({ ...d, open }))} />
    </div>
  )
}

/* ---------- shortcuts ---------- */

function Tile({
  tone,
  icon,
  title,
  children,
  to,
  onClick,
  label,
}: {
  tone: 'dark' | 'royal' | 'light'
  icon: ReactNode
  title: string
  children?: ReactNode
  to?: string
  onClick?: () => void
  label: string
}) {
  const cls = cn(
    'group relative flex min-h-[132px] min-w-0 flex-col gap-3 rounded-3xl p-4 text-left transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal/40 focus-visible:ring-offset-2 sm:min-h-[150px] sm:gap-4 sm:rounded-4xl sm:p-6',
    tone === 'dark' && 'bg-ink text-white hover:shadow-[0_16px_40px_-16px_rgba(18,18,22,0.6)]',
    tone === 'royal' && 'bg-royal text-white hover:shadow-[0_16px_40px_-16px_rgba(31,63,209,0.6)]',
    tone === 'light' && 'bg-white text-ink hover:shadow-card',
  )
  const body = (
    <>
      <div className="flex items-start justify-between">
        <span
          className={cn(
            'grid size-10 place-items-center rounded-full [&_svg]:size-5',
            tone === 'dark' && 'bg-ink-soft text-white',
            tone === 'royal' && 'bg-white/15 text-white',
            tone === 'light' && 'bg-royal-50 text-royal',
          )}
        >
          {icon}
        </span>
        <ArrowRight className="size-[22px] transition-transform group-hover:translate-x-0.5" />
      </div>
      <div className="min-w-0">
        <p className="text-[15px] font-medium tracking-[-0.2px] sm:text-lg">{title}</p>
        {children}
      </div>
    </>
  )
  return to ? (
    <Link to={to} className={cls} aria-label={label}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls} aria-label={label}>
      {body}
    </button>
  )
}

function Shortcuts({ live, onStart, onPlan }: { live?: Session; onStart: () => void; onPlan: () => void }) {
  const { data } = useData()
  const [hasPdf, setHasPdf] = useState<boolean | null>(null)
  useEffect(() => {
    getFile(BOOK_PDF_KEY(GREEN_BOOK.id))
      .then((b) => setHasPdf(!!b))
      .catch(() => setHasPdf(false))
  }, [])

  const drills = [...data.drills].sort((a, b) => b.date.localeCompare(a.date))
  const best = drills.reduce((m, d) => Math.max(m, d.score), 0)
  const last = drills[0]?.score

  const progress = data.books[GREEN_BOOK.id]
  const stats = bookStats(GREEN_BOOK, progress)
  const pct = stats.total ? Math.round((stats.solved / stats.total) * 100) : 0
  const current = flatProblems(GREEN_BOOK).find((p) => p.id === progress?.currentProblemId)
  const muted = 'mt-1 truncate text-xs tracking-[0.1px]'

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4 xl:gap-6">
      <Tile tone="dark" icon={<Zap />} title="Start drill" to="/training?autostart=1" label="Start a mental math drill now">
        <p className={cn(muted, 'text-ink-muted')}>
          120 s{best ? ` · best ${best}` : ''}
          {last !== undefined ? ` · last ${last}` : ' · first run'}
        </p>
      </Tile>
      <Tile tone="royal" icon={<BookOpen />} title={hasPdf === false ? 'Load your Green Book' : 'Continue reading'} to="/library" label="Continue reading in the library">
        <p className={cn(muted, 'text-white/80')}>
          {hasPdf === false
            ? 'Open the library to load your PDF'
            : current
              ? `Green Book · ${current.section.id} ${current.title} · p. ${current.page}`
              : 'Green Book · start at chapter 1'}
        </p>
        {hasPdf !== false && (
          <div className="mt-3 flex items-center gap-3">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/25">
              <span className="block h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
            </span>
            <span className="tabular text-xs">{pct}%</span>
          </div>
        )}
      </Tile>
      <Tile
        tone="light"
        icon={<Play />}
        title={live ? 'Session running' : 'Start a session now'}
        onClick={onStart}
        label={live ? 'A session is running' : 'Start a study session now'}
      >
        <p className={cn(muted, 'text-txt-secondary')}>{live ? `${live.title} · stop it from the top bar` : 'Timed live, lands in your calendar'}</p>
      </Tile>
      <Tile tone="light" icon={<CalendarDays />} title="Plan a session" onClick={onPlan} label="Plan a session in the calendar">
        <p className={cn(muted, 'text-txt-secondary')}>Add to the calendar</p>
      </Tile>
    </div>
  )
}

/* ---------- today's schedule ---------- */

function CardTitle({ title, link }: { title: string; link?: { to: string; label: string } }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-lg font-medium tracking-[-0.2px]">{title}</h2>
      {link && (
        <Link to={link.to} className="text-[13px] text-txt-secondary hover:text-ink">
          {link.label}
        </Link>
      )}
    </div>
  )
}

function relative(mins: number) {
  if (mins < 60) return `in ${mins} min`
  const h = Math.round(mins / 60)
  return `in ${h} h`
}

function ScheduleCard({
  sessions,
  now,
  onAdd,
  onEdit,
}: {
  sessions: Session[]
  now: Date
  onAdd: () => void
  onEdit: (s: Session) => void
}) {
  const { upsert } = useData()
  const { get } = useSubjects()
  const toast = useToast()
  const sorted = useMemo(() => [...sessions].sort((a, b) => a.start.localeCompare(b.start)), [sessions])

  const setSkipped = (s: Session, skipped: boolean) => {
    upsert('sessions', { ...s, skipped: skipped || undefined })
    if (skipped)
      toast({
        title: 'Left out of your study time',
        description: s.title,
        tone: 'info',
        action: { label: 'Undo', onClick: () => upsert('sessions', { ...s, skipped: undefined }) },
      })
  }

  return (
    <Card className="flex min-w-0 flex-col gap-4">
      <CardTitle title="Today's schedule" link={{ to: '/calendar', label: 'Open calendar' }} />
      {sorted.length === 0 ? (
        <EmptyState
          className="flex-1"
          icon={CalendarPlus}
          title="Nothing planned today"
          description="Add a session to see it here. Anything in the calendar that is in the past counts as study time."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {sorted.map((s) => {
            const subject = get(s.subjectId)
            const state = sessionState(s, now)
            const counted = countedMinutes(s, now)
            const left = Math.max(1, Math.ceil((sessionDate(s.date, s.end).getTime() - now.getTime()) / 60000))
            const startsIn = Math.max(1, Math.ceil((sessionDate(s.date, s.start).getTime() - now.getTime()) / 60000))
            return (
              <li
                key={s.id}
                data-state={state}
                className={cn(
                  'flex items-center gap-3 rounded-2xl border px-4 py-3',
                  state === 'current' ? 'border-royal-200 bg-royal-50' : 'border-border bg-white',
                  state === 'skipped' && 'opacity-60',
                )}
              >
                <button type="button" onClick={() => onEdit(s)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span className="tabular w-11 shrink-0 text-[13px] leading-tight">
                    <span className={cn('block font-medium', state === 'done' && 'text-txt-secondary')}>{s.start}</span>
                    <span className="block text-txt-tertiary">{s.end}</span>
                  </span>
                  <span className="h-9 w-[3px] shrink-0 rounded-full" style={{ background: subject.color }} aria-hidden />
                  <span className="min-w-0">
                    <span className={cn('block truncate text-[15px] font-medium', state === 'skipped' && 'text-txt-tertiary line-through')}>{s.title}</span>
                    <span className="block truncate text-xs text-txt-secondary">{subject.name}</span>
                  </span>
                </button>
                {state === 'done' ? (
                  <span className="flex shrink-0 flex-col items-end gap-0.5">
                    <Badge tone="success">Done · {formatMinutes(counted)}</Badge>
                    <button type="button" onClick={() => setSkipped(s, true)} className="text-xs text-txt-tertiary hover:text-ink">
                      Didn't do it
                    </button>
                  </span>
                ) : state === 'current' ? (
                  <span className="flex shrink-0 flex-col items-end gap-0.5">
                    <Badge tone="accent">Now · {formatMinutes(left)} left</Badge>
                    <button type="button" onClick={() => setSkipped(s, true)} className="text-xs text-txt-tertiary hover:text-ink">
                      Didn't do it
                    </button>
                  </span>
                ) : state === 'skipped' ? (
                  <span className="flex shrink-0 items-center gap-1">
                    <Badge tone="neutral">Skipped</Badge>
                    <button type="button" onClick={() => setSkipped(s, false)} className="rounded-full px-2 py-1 text-xs text-txt-tertiary hover:text-ink">
                      Undo
                    </button>
                  </span>
                ) : (
                  <span className="shrink-0 text-xs text-txt-secondary">{relative(startsIn)}</span>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <button type="button" onClick={onAdd} className="mt-auto flex items-center gap-2 self-start text-[13px] text-txt-secondary hover:text-ink">
        <Plus className="size-4" /> Add a session
      </button>
    </Card>
  )
}

/* ---------- "Done with <task>?" ---------- */

const PROMPT_KEY = 'quant-prep:ui:task-prompt-dismissed'
function readDismissed(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(PROMPT_KEY) ?? '[]')
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** After a session linked to an open task ends (today or yesterday), ask whether the task is done. */
function TaskPrompt({ now }: { now: Date }) {
  const { data, upsert } = useData()
  const toast = useToast()
  const [dismissed, setDismissed] = useState(readDismissed)
  const since = toISODate(new Date(now.getTime() - 86_400_000))

  const pending = useMemo(() => {
    const open = new Map(data.tasks.filter((t) => !t.done).map((t) => [t.id, t]))
    return data.sessions
      .filter((s) => s.taskId && open.has(s.taskId) && s.date >= since && sessionState(s, now) === 'done' && !dismissed.includes(s.id))
      .sort((a, b) => (b.date + b.end).localeCompare(a.date + a.end))
      .map((s) => ({ session: s, task: open.get(s.taskId!)! }))[0]
  }, [data.sessions, data.tasks, dismissed, now, since])

  if (!pending) return null
  const { session, task } = pending
  const dismiss = () => {
    // Remember every ended session of this task so the question is asked once per work block.
    const ids = data.sessions.filter((s) => s.taskId === task.id && sessionState(s, now) === 'done').map((s) => s.id)
    const next = [...new Set([...dismissed, ...ids])].slice(-200)
    setDismissed(next)
    try {
      localStorage.setItem(PROMPT_KEY, JSON.stringify(next))
    } catch {
      /* per-browser */
    }
  }
  const total = doneTime(data.sessions, now).byTask.get(task.id) ?? 0

  return (
    <Card className="flex flex-wrap items-center gap-x-4 gap-y-3 border border-royal-200 bg-royal-50 py-4 sm:py-4" role="region" aria-label="Task check-in">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-royal">
        <CheckSquare className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium">Done with “{task.title}”?</p>
        <p className="text-xs text-txt-secondary">
          {session.title} ended at {session.end} · {formatMinutes(total)} spent on it so far
          {task.estimateMin ? ` / ${formatMinutes(task.estimateMin)}` : ''}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button
          size="sm"
          onClick={() => {
            upsert('tasks', { ...task, done: true, completedAt: new Date().toISOString() })
            dismiss()
            toast({ title: 'Task completed', description: task.title, action: { label: 'Undo', onClick: () => upsert('tasks', task) } })
          }}
        >
          <Check /> Done
        </Button>
        <Button size="sm" variant="secondary" onClick={dismiss}>
          Not yet
        </Button>
      </div>
    </Card>
  )
}

/* ---------- due today ---------- */

function DueTodayCard() {
  const { data, upsert } = useData()
  const { get } = useSubjects()
  const toast = useToast()
  const [title, setTitle] = useState('')
  const today = todayISO()

  const list = useMemo(() => {
    const open = data.tasks.filter((t) => !t.done && t.dueDate && t.dueDate <= today)
    const doneToday = data.tasks.filter((t) => t.done && t.completedAt && toISODate(new Date(t.completedAt)) === today && (!t.dueDate || t.dueDate <= today))
    const rank = { high: 0, medium: 1, low: 2 }
    return [
      ...open.sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? '') || rank[a.priority] - rank[b.priority]),
      ...doneToday.sort((a, b) => (a.completedAt ?? '').localeCompare(b.completedAt ?? '')),
    ]
  }, [data.tasks, today])

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    upsert('tasks', { id: uid('t-'), title: title.trim(), dueDate: today, priority: 'medium', done: false, createdAt: new Date().toISOString() })
    setTitle('')
  }
  const toggle = (t: Task, done: boolean) => {
    upsert('tasks', { ...t, done, completedAt: done ? new Date().toISOString() : undefined })
    if (done) toast({ title: 'Task completed', description: t.title, action: { label: 'Undo', onClick: () => upsert('tasks', t) } })
  }

  return (
    <Card className="flex min-w-0 flex-col gap-4">
      <CardTitle title="Due today" link={{ to: '/tasks?filter=today', label: 'All tasks' }} />
      <form onSubmit={add} className="flex items-center gap-2 rounded-2xl border border-border bg-subtle px-4 focus-within:border-royal focus-within:bg-white">
        <Plus className="size-4 text-txt-tertiary" />
        <input
          aria-label="Add a task due today"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a task and press Enter"
          className="h-12 min-w-0 flex-1 bg-transparent text-[15px] placeholder:text-txt-tertiary focus:outline-none"
        />
      </form>
      {list.length === 0 ? (
        <EmptyState className="flex-1" icon={CheckSquare} title="All clear" description="Nothing due today. Add a task above or plan the week in Tasks." />
      ) : (
        <ul className="flex flex-col">
          {list.map((t) => {
            const subject = t.subjectId ? get(t.subjectId) : undefined
            return (
              <li key={t.id} className="flex items-center gap-3 border-b border-border py-3 last:border-b-0">
                <Checkbox checked={t.done} onCheckedChange={(v) => toggle(t, v === true)} aria-label={`Mark “${t.title}” as ${t.done ? 'not done' : 'done'}`} />
                {subject && <SubjectDot color={subject.color} />}
                <span className={cn('min-w-0 flex-1 truncate text-[15px]', t.done && 'text-txt-tertiary line-through')}>{t.title}</span>
                {!t.done && isOverdue(t, today) && <Badge tone="danger">Overdue</Badge>}
                {!t.done && !isOverdue(t, today) && t.priority === 'high' && <Badge tone="warning">High</Badge>}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

/* ---------- this week ---------- */

function WeekCard({ now }: { now: Date }) {
  const { data } = useData()
  const today = todayISO()
  const ws = startOfWeek(now, WEEK_OPTS)
  const we = endOfWeek(now, WEEK_OPTS)
  const wsIso = toISODate(ws)
  const weIso = toISODate(we)
  const lastWs = toISODate(subWeeks(ws, 1))
  const lastSameDay = toISODate(subWeeks(now, 1))

  const sumH = (from: string, to: string) => doneTime(data.sessions, now, { from, to }).total / 60
  const hours = sumH(wsIso, today)
  const lastHours = sumH(lastWs, lastSameDay) // same days last week
  const delta = hours - lastHours

  const weekSessions = data.sessions.filter((s) => s.date >= wsIso && s.date <= weIso && !s.skipped)
  const sessionsDone = weekSessions.filter((s) => sessionState(s, now) === 'done').length
  const tasksDone = data.tasks.filter((t) => {
    if (!t.done || !t.completedAt) return false
    const iso = toISODate(new Date(t.completedAt))
    return iso >= wsIso && iso <= weIso
  }).length
  const weekDrills = data.drills.filter((d) => {
    const iso = toISODate(new Date(d.date))
    return iso >= wsIso && iso <= weIso
  })
  const avg = weekDrills.length ? weekDrills.reduce((n, d) => n + d.score, 0) / weekDrills.length : null
  const best = data.drills.reduce((m, d) => Math.max(m, d.score), 0)
  const gb = bookStats(GREEN_BOOK, data.books[GREEN_BOOK.id])
  const s = streak(data.sessions, now)
  const daysLeft = differenceInCalendarDays(we, now)

  const goal = data.profile.weeklyGoalHours
  const rows: { label: string; value: string; caption?: string; to: string; progress?: number }[] = [
    {
      label: 'Study time',
      // The weekly goal lives here (it used to be duplicated in the page header).
      value: goal ? `${fmtH(+hours.toFixed(1))} / ${goal} h` : `${fmtH(+hours.toFixed(1))} h`,
      progress: goal ? Math.min(1, hours / goal) : undefined,
      caption: `${delta >= 0 ? '+' : '−'}${fmtH(+Math.abs(delta).toFixed(1))} vs last week`,
      to: '/calendar?view=month',
    },
    { label: 'Sessions done', value: `${sessionsDone} / ${weekSessions.length}`, caption: daysLeft ? `${pluralize(daysLeft, 'day')} left` : 'last day', to: '/calendar?view=week' },
    { label: 'Tasks completed', value: String(tasksDone), to: '/tasks?filter=completed' },
    { label: 'Drill average', value: avg === null ? '—' : avg.toFixed(1), caption: best ? `best ${best}` : 'no runs yet', to: '/training' },
    { label: 'Green Book', value: `${gb.solved} / ${gb.total}`, caption: 'sections solved', to: '/library' },
    { label: 'Streak', value: pluralize(s, 'day'), to: '/calendar?view=month' },
  ]

  return (
    <Card className="flex min-w-0 flex-col gap-2 lg:col-span-2 xl:col-span-1">
      <CardTitle title="This week" />
      <dl className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-8 xl:grid-cols-1">
        {rows.map((r) => (
          <Link key={r.label} to={r.to} className="flex items-center justify-between gap-3 border-b border-border py-3.5 hover:bg-subtle/60">
            <dt className="text-[13px] text-txt-secondary">{r.label}</dt>
            <dd className="flex flex-col items-end text-right">
              <span className="tabular block text-[15px] font-medium">{r.value}</span>
              {r.progress !== undefined && (
                <span
                  className="my-1 block h-1 w-24 overflow-hidden rounded-full bg-royal-50"
                  role="progressbar"
                  aria-label="Weekly goal"
                  aria-valuenow={Math.round(r.progress * 100)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <span className="block h-full rounded-full bg-royal" style={{ width: `${r.progress * 100}%` }} />
                </span>
              )}
              {r.caption && <span className="block text-xs text-txt-tertiary">{r.caption}</span>}
            </dd>
          </Link>
        ))}
      </dl>
    </Card>
  )
}
