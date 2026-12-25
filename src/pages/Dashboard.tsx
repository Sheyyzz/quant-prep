import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { addDays, differenceInCalendarDays, endOfWeek, format } from 'date-fns'
import { ArrowRight, BookOpen, Calendar, CalendarPlus, Check, CheckSquare, ChevronLeft, ChevronRight, Clock, Code2, Flame, Play, Plus, Target, Zap } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { Bar, PageHeader, Properties } from '@/components/PageHeader'
import { SessionDialog, type SessionDraft } from '@/components/SessionDialog'
import { SubjectTag } from '@/components/SubjectChip'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { useToast } from '@/components/ui/toast-context'
import { bookStats, flatProblems, GREEN_BOOK } from '@/data/books'
import { useData, useSubjects } from '@/data/hooks'
import { useLiveSession } from '@/data/live'
import { NEETCODE_TOTAL, type Session, type Task } from '@/data/types'
import { daysUntil, formatMinutes, formatTime, fromISODate, todayISO, toISODate, WEEK_OPTS } from '@/lib/dates'
import { BOOK_PDF_KEY, getFile } from '@/lib/idb'
import { neetcodeSolved } from '@/lib/milestones'
import { thisWeekStartISO } from '@/lib/stats'
import { classicRuns } from '@/lib/drill'
import { countedMinutes, doneTime, plannedMinutes, sessionDate, sessionState, streak } from '@/lib/time'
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
  const week = doneTime(data.sessions, now, { from: thisWeekStartISO(now), to: toISODate(endOfWeek(now, WEEK_OPTS)) }).total
  const goalH = data.profile.weeklyGoalHours
  const run = streak(data.sessions, now)

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Dashboard" />
      <Properties
        rows={[
          {
            icon: Calendar,
            label: 'Today',
            value: `${format(now, 'EEEE, MMM d')} · ${pluralize(todaySessions.length, 'session')} · ${pluralize(dueToday.length, 'task')}`,
          },
          { icon: Target, label: 'Applications', value: `${pluralize(days, 'day')} left · ${format(fromISODate(data.profile.targetDate), 'MMM d, yyyy')}` },
          {
            icon: Clock,
            label: 'Weekly goal',
            value: goalH ? (
              <>
                <Bar value={week / (goalH * 60)} label="Weekly goal progress" />
                <span className="tabular">
                  {formatMinutes(week)} / {goalH} h
                </span>
              </>
            ) : (
              <span className="tabular">{formatMinutes(week)} this week</span>
            ),
          },
          { icon: Flame, label: 'Streak', value: pluralize(run, 'day') },
        ]}
      />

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
      />

      <TaskPrompt now={now} />

      <div className="grid grid-cols-1 gap-10 pt-2 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <ScheduleCard
          sessions={data.sessions}
          now={now}
          onAdd={(date) => setSessionDialog({ open: true, initial: { date } })}
          onEdit={(s) => setSessionDialog({ open: true, initial: s })}
        />
        <UpcomingTasksCard />
      </div>

      <SessionDialog open={sessionDialog.open} initial={sessionDialog.initial} onOpenChange={(open) => setSessionDialog((d) => ({ ...d, open }))} />
    </div>
  )
}

/* ---------- shortcuts ---------- */

function Tile({
  icon,
  title,
  children,
  to,
  onClick,
  label,
}: {
  icon: ReactNode
  title: string
  children?: ReactNode
  to?: string
  onClick?: () => void
  label: string
}) {
  const cls =
    'group flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-white text-left transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal/40'
  const body = (
    <>
      <span className="grid h-16 place-items-center bg-subtle text-ink transition-colors group-hover:bg-hover [&_svg]:size-6 [&_svg]:stroke-[1.6]">{icon}</span>
      <span className="flex min-w-0 flex-col gap-0.5 px-3 pb-3 pt-2.5">
        <span className="flex items-center gap-1 text-sm font-medium">
          {title}
          <ArrowRight className="size-3.5 text-txt-tertiary opacity-0 transition-opacity group-hover:opacity-100" />
        </span>
        {children}
      </span>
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

function Shortcuts({ live, onStart }: { live?: Session; onStart: () => void }) {
  const { data } = useData()
  const [hasPdf, setHasPdf] = useState<boolean | null>(null)
  useEffect(() => {
    getFile(BOOK_PDF_KEY(GREEN_BOOK.id))
      .then((b) => setHasPdf(!!b))
      .catch(() => setHasPdf(false))
  }, [])

  // Classic runs only (120 s, + − × ÷, default ranges, or logged from zetamac.com).
  const drills = classicRuns(data.drills).sort((a, b) => b.date.localeCompare(a.date))
  const best = drills.reduce((m, d) => Math.max(m, d.score), 0)
  const last = drills[0]?.score

  const progress = data.books[GREEN_BOOK.id]
  const stats = bookStats(GREEN_BOOK, progress)
  const pct = stats.total ? Math.round((stats.solved / stats.total) * 100) : 0
  const current = flatProblems(GREEN_BOOK).find((p) => p.id === progress?.currentProblemId)
  const ncSolved = neetcodeSolved(data.neetcode)
  const muted = 'truncate text-xs text-txt-secondary'

  return (
    <section aria-label="Shortcuts" className="flex flex-col gap-2.5">
      <h2 className="text-xl font-semibold tracking-[-0.3px]">Shortcuts</h2>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <Tile icon={<Zap />} title="Start drill" to="/zetamac?autostart=1" label="Start a Zetamac drill now">
        <p className={muted}>
          120 s{best ? ` · best ${best}` : ''}
          {last !== undefined ? ` · last ${last}` : ' · first run'}
        </p>
      </Tile>
      <Tile icon={<BookOpen />} title={hasPdf === false ? 'Load your Green Book' : 'Continue reading'} to="/library" label="Continue reading in the library">
        <p className={muted}>
          {hasPdf === false
            ? 'Open the library to load your PDF'
            : current
              ? `Green Book · ${current.section.id} ${current.title} · p. ${current.page}`
              : 'Green Book · start at chapter 1'}
        </p>
        {hasPdf !== false && (
          <span className="mt-1.5 flex items-center gap-2">
            <Bar value={pct / 100} className="w-auto flex-1" label="Green Book progress" />
            <span className="tabular text-xs text-txt-secondary">{pct}%</span>
          </span>
        )}
      </Tile>
      <Tile
        icon={<Play />}
        title={live ? 'Session running' : 'Start a session now'}
        onClick={onStart}
        label={live ? 'A session is running' : 'Start a study session now'}
      >
        <p className={muted}>{live ? `${live.title} · stop it from the top bar` : 'Timed live, lands in your calendar'}</p>
      </Tile>
      <Tile
        icon={<Code2 />}
        title={ncSolved >= NEETCODE_TOTAL ? 'NeetCode 150 done' : 'Next NeetCode problem'}
        to="/neetcode"
        label="Open NeetCode for the next problem"
      >
        <p className={muted}>
          {ncSolved >= NEETCODE_TOTAL ? `All ${NEETCODE_TOTAL} solved · review in NeetCode` : `Problem #${ncSolved + 1} of ${NEETCODE_TOTAL} · ${ncSolved} solved`}
        </p>
      </Tile>
      </div>
    </section>
  )
}

/* ---------- today's schedule ---------- */

function CardTitle({ title, link }: { title: string; link?: { to: string; label: string } }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-xl font-semibold tracking-[-0.3px]">{title}</h2>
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

/** "Today's schedule", "Tomorrow", "Yesterday" or "Mon, Dec 28". */
function dayTitle(iso: string, today: string) {
  const diff = differenceInCalendarDays(fromISODate(iso), fromISODate(today))
  if (diff === 0) return "Today's schedule"
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  return format(fromISODate(iso), 'EEE, MMM d')
}

function ScheduleCard({
  sessions,
  now,
  onAdd,
  onEdit,
}: {
  sessions: Session[]
  now: Date
  onAdd: (date: string) => void
  onEdit: (s: Session) => void
}) {
  const { data, upsert, remove } = useData()
  const { get } = useSubjects()
  const { start } = useLiveSession()
  const toast = useToast()
  const today = toISODate(now)
  const [day, setDay] = useState(today)
  const when = day === today ? 'today' : day < today ? 'past' : 'future'
  const sorted = useMemo(() => sessions.filter((s) => s.date === day).sort((a, b) => a.start.localeCompare(b.start)), [sessions, day])
  const shift = (n: number) => setDay((d) => toISODate(addDays(fromISODate(d), n)))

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
  /** Today's planned session → a live session from now (the planned block is replaced). */
  const startNow = (s: Session) => {
    const live = start({ title: s.title, subjectId: s.subjectId, taskId: s.taskId })
    if (!live) return
    remove('sessions', s.id)
    toast({ title: 'Session started', description: `${s.title} — press Stop at the top when you finish`, tone: 'info' })
  }
  const link = 'text-xs text-txt-tertiary hover:text-ink'

  return (
    <section className="flex min-w-0 flex-col gap-3" aria-label="Schedule">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1.5">
          <h2 className="truncate text-xl font-semibold tracking-[-0.3px]" data-schedule-title>
            {dayTitle(day, today)}
          </h2>
          <span className="flex shrink-0 items-center">
            <button
              type="button"
              aria-label="Previous day"
              title="Previous day"
              onClick={() => shift(-1)}
              className="grid size-7 place-items-center rounded-md text-txt-secondary hover:bg-hover hover:text-ink"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Next day"
              title="Next day"
              onClick={() => shift(1)}
              className="grid size-7 place-items-center rounded-md text-txt-secondary hover:bg-hover hover:text-ink"
            >
              <ChevronRight className="size-4" />
            </button>
          </span>
          {day !== today && (
            <button type="button" onClick={() => setDay(today)} className="shrink-0 rounded-md px-1.5 py-0.5 text-[13px] text-royal hover:bg-royal-50">
              Today
            </button>
          )}
        </div>
        <Link to={`/calendar?date=${day}&view=day`} className="shrink-0 text-[13px] text-txt-secondary hover:text-ink">
          Open calendar
        </Link>
      </div>
      {sorted.length === 0 ? (
        <EmptyState
          className="flex-1"
          icon={CalendarPlus}
          title={when === 'past' ? 'Nothing logged that day' : when === 'today' ? 'Nothing planned today' : 'Nothing planned yet'}
          description={
            when === 'past'
              ? 'Add the session you did and it counts as study time.'
              : 'Add a session to see it here. Anything in the calendar that is in the past counts as study time.'
          }
        />
      ) : (
        <ul className="flex flex-col">
          {sorted.map((s) => {
            const subject = get(s.subjectId)
            const state = sessionState(s, now)
            const counted = countedMinutes(s, now)
            const left = Math.max(1, Math.ceil((sessionDate(s.date, s.end).getTime() - now.getTime()) / 60000))
            const startsIn = Math.max(1, Math.ceil((sessionDate(s.date, s.start).getTime() - now.getTime()) / 60000))
            const task = s.taskId ? data.tasks.find((t) => t.id === s.taskId) : undefined
            return (
              <li
                key={s.id}
                data-state={state}
                className={cn(
                  'flex items-start gap-3 rounded-md px-2 py-2',
                  state === 'current' ? 'bg-callout' : 'hover:bg-subtle',
                  state === 'skipped' && 'opacity-60',
                )}
              >
                {/* Two levels: the title on its own line, then subject · end time · linked task. */}
                <button type="button" onClick={() => onEdit(s)} className="flex min-w-0 flex-1 items-start gap-3 text-left">
                  <span className="tabular w-11 shrink-0 text-[13px] leading-[22px] text-txt-secondary">{formatTime(s.start)}</span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span
                      className={cn(
                        'truncate text-[15px] leading-[22px]',
                        state === 'done' && 'text-txt-secondary',
                        state === 'skipped' && 'text-txt-tertiary line-through',
                      )}
                      title={s.title}
                    >
                      {s.title}
                    </span>
                    <span className="flex min-w-0 items-center gap-2 text-xs text-txt-secondary">
                      <SubjectTag subject={subject} className="self-center" />
                      <span className="tabular shrink-0">until {formatTime(s.end)}</span>
                      {task && (
                        <span className="min-w-0 truncate" title={`Task · ${task.title}`}>
                          · Task · {task.title}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
                {state === 'done' ? (
                  <span className="flex shrink-0 flex-col items-end gap-0.5">
                    <Badge tone="success">Done · {formatMinutes(counted)}</Badge>
                    <button type="button" onClick={() => setSkipped(s, true)} className={link}>
                      Didn't do it
                    </button>
                  </span>
                ) : state === 'current' ? (
                  <span className="flex shrink-0 flex-col items-end gap-0.5">
                    <Badge tone="accent">In progress · {formatMinutes(left)} left</Badge>
                    <button type="button" onClick={() => setSkipped(s, true)} className={link}>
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
                ) : when === 'today' ? (
                  <span className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className="text-xs text-txt-secondary">{relative(startsIn)}</span>
                    <button type="button" onClick={() => startNow(s)} className={cn(link, 'flex items-center gap-1')}>
                      <Play className="size-3" /> Start now
                    </button>
                  </span>
                ) : (
                  <span className="tabular shrink-0 text-xs leading-[22px] text-txt-secondary">{formatMinutes(plannedMinutes(s))}</span>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <button
        type="button"
        onClick={() => onAdd(day)}
        className="flex items-center gap-2 self-start rounded-md px-2 py-1 text-[13px] text-txt-tertiary hover:bg-hover hover:text-ink"
      >
        <Plus className="size-4" /> Add a session{when === 'today' ? '' : ` on ${format(fromISODate(day), 'EEE, MMM d')}`}
      </button>
    </section>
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
    <div className="flex flex-wrap items-center gap-x-3 gap-y-3 rounded-md bg-callout px-4 py-3" role="region" aria-label="Task check-in">
      <CheckSquare className="size-[18px] shrink-0 text-royal" />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium">Done with “{task.title}”?</p>
        <p className="text-xs text-txt-secondary">
          {session.title} ended at {formatTime(session.end)} · {formatMinutes(total)} spent on it so far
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
    </div>
  )
}

/* ---------- upcoming tasks ---------- */

const UPCOMING_MAX = 6

function dueBadge(t: Task, today: string): ReactNode {
  if (!t.dueDate) return null
  const cls = 'tabular w-24 shrink-0 text-right text-[13px]'
  if (t.dueDate < today) {
    const late = differenceInCalendarDays(fromISODate(today), fromISODate(t.dueDate))
    return <span className={cn(cls, 'text-danger')}>Overdue · {late}d</span>
  }
  if (t.dueDate === today) return <span className={cn(cls, 'text-ink')}>Today</span>
  if (t.dueDate === toISODate(addDays(fromISODate(today), 1))) return <span className={cn(cls, 'text-txt-secondary')}>Tomorrow</span>
  return <span className={cn(cls, 'text-txt-secondary')}>{format(fromISODate(t.dueDate), 'EEE d')}</span>
}

function UpcomingTasksCard() {
  const { data, upsert } = useData()
  const { get } = useSubjects()
  const toast = useToast()
  const [title, setTitle] = useState('')
  const today = todayISO()

  const { list, more } = useMemo(() => {
    // Overdue first, then by due date; tasks without a date last.
    const open = data.tasks
      .filter((t) => !t.done)
      .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || a.createdAt.localeCompare(b.createdAt))
    // Ticked today: kept (struck through) so a click does not make the row jump away.
    const doneToday = data.tasks
      .filter((t) => t.done && t.completedAt && toISODate(new Date(t.completedAt)) === today)
      .sort((a, b) => (a.completedAt ?? '').localeCompare(b.completedAt ?? ''))
    return { list: [...open.slice(0, UPCOMING_MAX), ...doneToday], more: Math.max(0, open.length - UPCOMING_MAX) }
  }, [data.tasks, today])

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    upsert('tasks', { id: uid('t-'), title: title.trim(), dueDate: today, done: false, createdAt: new Date().toISOString() })
    setTitle('')
  }
  const toggle = (t: Task, done: boolean) => {
    upsert('tasks', { ...t, done, completedAt: done ? new Date().toISOString() : undefined })
    if (done) toast({ title: 'Task completed', description: t.title, action: { label: 'Undo', onClick: () => upsert('tasks', t) } })
  }

  return (
    <section className="flex min-w-0 flex-col gap-3">
      <CardTitle title="Upcoming tasks" link={{ to: '/tasks', label: 'All tasks' }} />
      <form onSubmit={add} className="flex items-center gap-2 rounded-md px-2 hover:bg-subtle focus-within:bg-subtle">
        <Plus className="size-4 text-txt-tertiary" />
        <input
          aria-label="Add a task due today"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a task for today and press Enter"
          className="h-9 min-w-0 flex-1 bg-transparent text-sm placeholder:text-txt-tertiary focus:outline-none"
        />
      </form>
      {list.length === 0 ? (
        <EmptyState className="flex-1" icon={CheckSquare} title="All clear" description="No open tasks. Add one above or plan the week in Tasks." />
      ) : (
        <ul className="flex flex-col border-t border-border">
          {list.map((t) => {
            const subject = t.subjectId ? get(t.subjectId) : undefined
            return (
              <li key={t.id} className="flex min-h-10 items-center gap-3 border-b border-border px-2 py-1.5">
                <Checkbox checked={t.done} onCheckedChange={(v) => toggle(t, v === true)} aria-label={`Mark “${t.title}” as ${t.done ? 'not done' : 'done'}`} />
                <span className={cn('min-w-0 flex-1 truncate text-sm font-medium', t.done && 'font-normal text-txt-tertiary line-through')}>{t.title}</span>
                {subject && <SubjectTag subject={subject} className="hidden sm:inline-flex" />}
                {!t.done && dueBadge(t, today)}
              </li>
            )
          })}
        </ul>
      )}
      {more > 0 && (
        <Link to="/tasks?filter=upcoming" className="self-start px-2 text-[13px] text-txt-secondary hover:text-ink">
          +{more} more in Tasks
        </Link>
      )}
    </section>
  )
}
