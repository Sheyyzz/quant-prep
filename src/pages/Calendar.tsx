import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { CalendarPlus, ChevronLeft, ChevronRight, GripVertical, Plus, X } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { SessionDialog, type SessionDraft } from '@/components/SessionDialog'
import { SubjectDot } from '@/components/SubjectChip'
import { Heatmap, SubjectBreakdown, TimeSummary } from '@/components/TimeStats'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Segmented } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast-context'
import { useData, useSubjects } from '@/data/hooks'
import { useLiveSession } from '@/data/live'
import type { Session, Task } from '@/data/types'
import {
  formatMinutes,
  formatTimeRange,
  fromISODate,
  hhmmFromMinutes,
  isISODate,
  minutesOf,
  todayISO,
  toISODate,
  weekDays,
  WEEK_OPTS,
} from '@/lib/dates'
import { countedMinutes, nextFreeSlot, plannedMinutes, sessionDate, sessionState, type SessionState } from '@/lib/time'
import { cn, pluralize } from '@/lib/utils'

type View = 'month' | 'week'
const TASK_MIME = 'application/x-quant-prep-task'
const SESSION_MIME = 'application/x-quant-prep-session'
/** Pointer gestures in the week grid snap to this many minutes. */
const SNAP = 15
const DAY_END = 23 * 60 + 59

const byStart = (a: Session, b: Session) => a.start.localeCompare(b.start)

function useNow(ms = 60_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), ms)
    return () => window.clearInterval(t)
  }, [ms])
  return now
}

/** Past = solid, future = tinted, current = filled up to now, skipped = muted. */
function blockStyle(s: Session, state: SessionState, color: string, now: Date): CSSProperties {
  if (state === 'skipped') return { background: '#F1F2F6', borderColor: '#C9CBD6' }
  if (state === 'done') return { background: color, borderColor: color }
  if (state === 'current') {
    const start = sessionDate(s.date, s.start).getTime()
    const pct = Math.round(((now.getTime() - start) / (plannedMinutes(s) * 60000 || 1)) * 100)
    return { background: `linear-gradient(to bottom, ${color}66 ${pct}%, ${color}1F ${pct}%)`, borderColor: color }
  }
  return { background: `${color}1F`, borderColor: color }
}

/** Open tasks due on a given day, plus overdue ones on today. */
function dueOn(tasks: Task[], iso: string, today: string) {
  return tasks.filter((t) => !t.done && t.dueDate && (t.dueDate === iso || (iso === today && t.dueDate < today)))
}

function onTaskDrag(e: DragEvent, t: Task) {
  e.dataTransfer.setData(TASK_MIME, t.id)
  e.dataTransfer.effectAllowed = 'copy'
}
const acceptsTask = (e: DragEvent) => e.dataTransfer.types.includes(TASK_MIME)
const acceptsSession = (e: DragEvent) => e.dataTransfer.types.includes(SESSION_MIME)
const isDeleteKey = (e: KeyboardEvent) => e.key === 'Delete' || e.key === 'Backspace'

export default function CalendarPage() {
  const { data, upsert, remove } = useData()
  const toast = useToast()
  const now = useNow()
  const [params, setParams] = useSearchParams()
  const paramDate = params.get('date')
  const [view, setView] = useState<View>(() => (params.get('view') === 'month' ? 'month' : 'week'))
  const [cursor, setCursor] = useState(() => (paramDate && isISODate(paramDate) ? fromISODate(paramDate) : new Date()))
  const [selected, setSelected] = useState(cursor)
  const [dialog, setDialog] = useState<{ open: boolean; initial?: SessionDraft }>({ open: false })

  // Deep links from global search (?date=yyyy-MM-dd) and the dashboard (?view=).
  useEffect(() => {
    if (paramDate && isISODate(paramDate)) {
      const d = fromISODate(paramDate)
      setCursor(d)
      setSelected(d)
    }
    if (paramDate || params.get('view')) setParams({}, { replace: true })
  }, [paramDate, params, setParams])

  const byDate = useMemo(() => {
    const m = new Map<string, Session[]>()
    for (const s of data.sessions) m.set(s.date, [...(m.get(s.date) ?? []), s])
    for (const list of m.values()) list.sort(byStart)
    return m
  }, [data.sessions])

  const range =
    view === 'month'
      ? { from: startOfMonth(cursor), to: endOfMonth(cursor) }
      : { from: startOfWeek(cursor, WEEK_OPTS), to: endOfWeek(cursor, WEEK_OPTS) }
  const fromIso = toISODate(range.from)
  const toIso = toISODate(range.to)
  const inRange = data.sessions.filter((s) => s.date >= fromIso && s.date <= toIso && !s.skipped)
  const plannedMin = inRange.reduce((n, s) => n + plannedMinutes(s), 0)
  const doneMin = inRange.reduce((n, s) => n + countedMinutes(s, now), 0)
  const subtitle =
    view === 'month'
      ? `${format(cursor, 'MMMM yyyy')} · ${pluralize(inRange.length, 'session')} · ${formatMinutes(doneMin)} done of ${formatMinutes(plannedMin)}`
      : `Week of ${format(range.from, 'MMM d')} – ${format(range.to, isSameMonth(range.from, range.to) ? 'd, yyyy' : 'MMM d, yyyy')} · ${formatMinutes(doneMin)} done of ${formatMinutes(plannedMin)}`

  const step = (dir: 1 | -1) => {
    const next = view === 'month' ? addMonths(cursor, dir) : addWeeks(cursor, dir)
    setCursor(next)
    setSelected(view === 'month' ? startOfMonth(next) : startOfWeek(next, WEEK_OPTS))
  }
  const goToday = () => {
    setCursor(new Date())
    setSelected(new Date())
  }
  const openNew = (initial: SessionDraft = { date: toISODate(selected) }) => setDialog({ open: true, initial })
  const openEdit = (s: Session) => setDialog({ open: true, initial: s })
  /** Move or resize: new date and minutes, with Undo. */
  const reschedule = useCallback(
    (s: Session, date: string, startMin: number, endMin: number, verb: 'moved' | 'resized' = 'moved') => {
      const next: Session = { ...s, date, start: hhmmFromMinutes(startMin), end: hhmmFromMinutes(Math.min(endMin, DAY_END)) }
      if (next.date === s.date && next.start === s.start && next.end === s.end) return
      upsert('sessions', next)
      toast({
        title: `Session ${verb}`,
        description: `${format(fromISODate(date), 'EEE, MMM d')} · ${formatTimeRange(next.start, next.end)}`,
        action: { label: 'Undo', onClick: () => upsert('sessions', s) },
      })
    },
    [upsert, toast],
  )
  /** No confirmation: deleting is one click and Undo brings it back. */
  const deleteSession = useCallback(
    (s: Session) => {
      remove('sessions', s.id)
      toast({ title: 'Session deleted', description: s.title, tone: 'error', action: { label: 'Undo', onClick: () => upsert('sessions', s) } })
    },
    [remove, upsert, toast],
  )
  const moveToDay = (id: string, date: string) => {
    const s = data.sessions.find((x) => x.id === id)
    if (s) reschedule(s, date, minutesOf(s.start), minutesOf(s.end))
  }
  /** Linked session for a task: on `date` (next free hour that day) or at `startMin`. */
  const planTask = (taskId: string, date: string, startMin?: number) => {
    const t = data.tasks.find((x) => x.id === taskId)
    if (!t) return
    const len = 60
    const slot =
      startMin !== undefined
        ? { date, start: hhmmFromMinutes(startMin), end: hhmmFromMinutes(Math.min(startMin + len, 23 * 60 + 59)) }
        : nextFreeSlot(data.sessions, date === todayISO() ? now : fromISODate(date), len, { onlyThatDay: true })
    openNew({ ...slot, title: t.title, subjectId: t.subjectId, taskId: t.id })
  }

  const stats = (
    <div className="flex flex-col gap-4">
      <TimeSummary view={view} anchor={cursor} now={now} />
      <SubjectBreakdown from={fromIso} to={toIso} now={now} />
      <Heatmap now={now} />
    </div>
  )

  return (
    <Card className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Calendar"
        subtitle={subtitle}
        actions={
          <>
            <Button variant="secondary" size="icon" aria-label={`Previous ${view}`} onClick={() => step(-1)}>
              <ChevronLeft />
            </Button>
            <Button variant="secondary" onClick={goToday}>
              Today
            </Button>
            <Button variant="secondary" size="icon" aria-label={`Next ${view}`} onClick={() => step(1)}>
              <ChevronRight />
            </Button>
            <Segmented
              ariaLabel="Calendar view"
              className="bg-subtle"
              value={view}
              onChange={(v) => setView(v)}
              options={[
                { value: 'month', label: 'Month' },
                { value: 'week', label: 'Week' },
              ]}
            />
            <Button onClick={() => openNew()}>
              <Plus /> New session
            </Button>
          </>
        }
      />
      <p className="-mt-3 text-xs text-txt-tertiary">
        Drag across the week grid to create a session, drag a session to move it, pull its bottom edge to resize it, and press Delete (or ×) to remove it. Anything in the past counts as study time.
      </p>
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        {view === 'month' ? (
          <MonthGrid
            cursor={cursor}
            selected={selected}
            byDate={byDate}
            now={now}
            onSelect={setSelected}
            onEdit={openEdit}
            onCreate={(d) => openNew({ date: toISODate(d) })}
            onDropTask={planTask}
            onDropSession={moveToDay}
            onDelete={deleteSession}
          />
        ) : (
          <WeekGrid
            cursor={cursor}
            byDate={byDate}
            now={now}
            onEdit={openEdit}
            onCreate={(date, start, end) => openNew({ date, start: hhmmFromMinutes(start), end: hhmmFromMinutes(Math.min(end, DAY_END)) })}
            onDropTask={planTask}
            onReschedule={reschedule}
            onDelete={deleteSession}
          />
        )}
        <aside className="flex min-w-0 flex-col gap-6">
          {view === 'month' && (
            <DayPanel
              day={selected}
              sessions={byDate.get(toISODate(selected)) ?? []}
              now={now}
              onEdit={openEdit}
              onDelete={deleteSession}
              onCreate={() => openNew()}
              onPlan={(t) => planTask(t.id, toISODate(selected))}
            />
          )}
          {stats}
        </aside>
      </div>
      <SessionDialog open={dialog.open} initial={dialog.initial} onOpenChange={(open) => setDialog((d) => ({ ...d, open }))} />
    </Card>
  )
}

function TaskChip({ task, compact }: { task: Task; compact?: boolean }) {
  const { get } = useSubjects()
  const c = get(task.subjectId).color
  return (
    <span
      draggable
      onDragStart={(e) => onTaskDrag(e, task)}
      onClick={(e) => e.stopPropagation()}
      title={`Due: ${task.title} — drag onto a day or hour to plan it`}
      data-task-chip={task.id}
      className={cn(
        'flex min-w-0 cursor-grab items-center gap-1 rounded-full border border-dashed bg-white text-left text-ink active:cursor-grabbing',
        compact ? 'py-0 pl-1 pr-1.5 text-[11px]' : 'py-0.5 pl-1 pr-2 text-xs',
      )}
      style={{ borderColor: c }}
    >
      <GripVertical className="size-3 shrink-0 text-txt-tertiary" />
      <span className="truncate">{task.title}</span>
    </span>
  )
}

function MonthGrid({
  cursor,
  selected,
  byDate,
  now,
  onSelect,
  onEdit,
  onCreate,
  onDropTask,
  onDropSession,
  onDelete,
}: {
  cursor: Date
  selected: Date
  byDate: Map<string, Session[]>
  now: Date
  onSelect: (d: Date) => void
  onEdit: (s: Session) => void
  onCreate: (d: Date) => void
  onDropTask: (taskId: string, date: string) => void
  onDropSession: (sessionId: string, date: string) => void
  onDelete: (s: Session) => void
}) {
  const { data } = useData()
  const { get } = useSubjects()
  const [over, setOver] = useState<string | null>(null)
  const today = todayISO()
  const start = startOfWeek(startOfMonth(cursor), WEEK_OPTS)
  const end = endOfWeek(endOfMonth(cursor), WEEK_OPTS)
  const days: Date[] = []
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d)

  return (
    <div className="flex min-w-0 flex-col self-start overflow-hidden rounded-3xl border border-border xl:min-h-[640px]">
      <div className="grid grid-cols-7 border-b border-border bg-subtle">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
          <div key={d} className="px-2 py-2 text-xs tracking-[0.1px] text-txt-secondary sm:px-3">
            {d}
          </div>
        ))}
      </div>
      <div className="grid flex-1 grid-cols-7" style={{ gridAutoRows: 'minmax(72px, 1fr)' }}>
        {days.map((d, i) => {
          const iso = toISODate(d)
          const list = byDate.get(iso) ?? []
          const due = dueOn(data.tasks, iso, today)
          const inMonth = isSameMonth(d, cursor)
          const sel = isSameDay(d, selected)
          const shown = Math.max(0, 2 - Math.min(1, due.length))
          const hidden = list.length - shown + Math.max(0, due.length - 1)
          return (
            <div
              key={iso}
              role="button"
              tabIndex={0}
              aria-label={`${format(d, 'EEEE, MMMM d')}: ${pluralize(list.length, 'session')}${due.length ? `, ${pluralize(due.length, 'task')} due` : ''}`}
              aria-pressed={sel}
              data-date={iso}
              onClick={() => onSelect(d)}
              onDoubleClick={() => onCreate(d)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(d)
                }
              }}
              onDragOver={(e) => {
                if (!acceptsTask(e) && !acceptsSession(e)) return
                e.preventDefault()
                setOver(iso)
              }}
              onDragLeave={() => setOver((o) => (o === iso ? null : o))}
              onDrop={(e) => {
                const taskId = e.dataTransfer.getData(TASK_MIME)
                const sessionId = e.dataTransfer.getData(SESSION_MIME)
                setOver(null)
                if (!taskId && !sessionId) return
                e.preventDefault()
                onSelect(d)
                if (sessionId) onDropSession(sessionId, iso)
                else onDropTask(taskId, iso)
              }}
              className={cn(
                'group flex min-h-[72px] min-w-0 cursor-pointer flex-col gap-1 border-border p-1.5 text-left outline-none transition-colors focus-visible:bg-royal-50 sm:min-h-[104px] sm:p-2',
                i % 7 !== 6 && 'border-r',
                i < days.length - 7 && 'border-b',
                sel ? 'bg-royal-50' : 'hover:bg-subtle/70',
                over === iso && 'bg-royal-100 ring-2 ring-inset ring-royal',
              )}
            >
              <span
                className={cn(
                  'grid size-6 place-items-center rounded-full text-[13px] font-medium',
                  isToday(d) ? 'bg-royal text-white' : inMonth ? 'text-ink' : 'text-txt-tertiary',
                )}
              >
                {format(d, 'd')}
              </span>
              {/* Pills on ≥sm, dots on phones */}
              <div className="hidden min-w-0 flex-col gap-1 sm:flex">
                {due.slice(0, 1).map((t) => (
                  <TaskChip key={t.id} task={t} compact />
                ))}
                {list.slice(0, shown).map((s) => {
                  const c = get(s.subjectId).color
                  const state = sessionState(s, now)
                  return (
                    <button
                      key={s.id}
                      type="button"
                      data-state={state}
                      data-session={s.id}
                      draggable
                      onDragStart={(e) => {
                        e.stopPropagation()
                        e.dataTransfer.setData(SESSION_MIME, s.id)
                        e.dataTransfer.effectAllowed = 'move'
                      }}
                      onClick={(e) => {
                        e.stopPropagation()
                        onEdit(s)
                      }}
                      onKeyDown={(e) => {
                        if (!isDeleteKey(e)) return
                        e.preventDefault()
                        e.stopPropagation()
                        onDelete(s)
                      }}
                      title={`${s.title} · ${formatTimeRange(s.start, s.end)}${state === 'skipped' ? ' · skipped' : ''}`}
                      className={cn(
                        'flex min-w-0 cursor-grab items-center gap-1.5 rounded-full py-0.5 pl-1.5 pr-2 text-left text-xs hover:brightness-95 active:cursor-grabbing',
                        state === 'done' ? 'text-white' : 'text-ink',
                        state === 'skipped' && 'text-txt-tertiary line-through',
                      )}
                      style={state === 'done' ? { background: c } : state === 'skipped' ? { background: '#F1F2F6' } : { background: `${c}1F` }}
                    >
                      <span className="h-3 w-[3px] shrink-0 rounded-full" style={{ background: state === 'done' ? '#fff' : state === 'skipped' ? '#C9CBD6' : c }} />
                      <span className="truncate">{s.title}</span>
                    </button>
                  )
                })}
                {hidden > 0 && <span className="px-1.5 text-xs text-royal">+{hidden} more</span>}
              </div>
              <div className="flex flex-wrap gap-0.5 sm:hidden">
                {list.slice(0, 4).map((s) => (
                  <SubjectDot key={s.id} color={s.skipped ? '#C9CBD6' : get(s.subjectId).color} className="size-1.5" />
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function SessionCard({ s, now, onEdit, onDelete }: { s: Session; now: Date; onEdit: (s: Session) => void; onDelete: (s: Session) => void }) {
  const { data, upsert } = useData()
  const { get } = useSubjects()
  const toast = useToast()
  const subject = get(s.subjectId)
  const state = sessionState(s, now)
  const task = s.taskId ? data.tasks.find((t) => t.id === s.taskId) : undefined
  const left = Math.max(1, Math.ceil((sessionDate(s.date, s.end).getTime() - now.getTime()) / 60000))
  const setSkipped = (skipped: boolean) => {
    upsert('sessions', { ...s, skipped: skipped || undefined })
    if (skipped)
      toast({
        title: 'Left out of your study time',
        description: s.title,
        tone: 'info',
        action: { label: 'Undo', onClick: () => upsert('sessions', { ...s, skipped: undefined }) },
      })
  }
  const link = 'text-xs text-txt-secondary underline-offset-2 hover:text-ink hover:underline'
  return (
    <div
      data-state={state}
      className={cn(
        'group relative flex flex-col gap-2 rounded-2xl border border-border bg-white p-4 shadow-card',
        state === 'current' && 'border-royal-200 bg-royal-50',
        state === 'skipped' && 'opacity-70 shadow-none',
      )}
    >
      <button
        type="button"
        aria-label={`Delete “${s.title}”`}
        title="Delete"
        onClick={() => onDelete(s)}
        className="absolute right-2 top-2 grid size-7 place-items-center rounded-full text-txt-tertiary opacity-0 transition-opacity hover:bg-subtle hover:text-danger focus-visible:opacity-100 group-hover:opacity-100"
      >
        <X className="size-4" />
      </button>
      <button type="button" onClick={() => onEdit(s)} className="flex flex-col items-start gap-1.5 pr-6 text-left">
        <span className={cn('flex items-center gap-2 text-[13px] font-medium', state === 'skipped' && 'text-txt-tertiary line-through')}>
          <SubjectDot color={state === 'skipped' ? '#C9CBD6' : subject.color} />
          {s.title}
        </span>
        <span className="text-xs text-txt-secondary">
          {formatTimeRange(s.start, s.end)} · <span className="text-royal">{subject.name}</span>
        </span>
        {task && <span className="text-xs text-txt-tertiary">Task · {task.title}</span>}
      </button>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {state === 'done' && (
          <>
            <Badge tone="success">Done · {formatMinutes(countedMinutes(s, now))}</Badge>
            <button type="button" className={link} onClick={() => setSkipped(true)}>
              Didn't do it
            </button>
            <button type="button" className={link} onClick={() => onEdit(s)}>
              Adjust time
            </button>
          </>
        )}
        {state === 'current' && (
          <>
            <Badge tone="accent">Now · {formatMinutes(left)} left</Badge>
            <button type="button" className={link} onClick={() => setSkipped(true)}>
              Didn't do it
            </button>
          </>
        )}
        {state === 'skipped' && (
          <>
            <Badge tone="neutral">Skipped</Badge>
            <button type="button" className={link} onClick={() => setSkipped(false)}>
              Undo
            </button>
          </>
        )}
        {state === 'planned' && <span className="text-xs text-txt-tertiary">Planned · {formatMinutes(plannedMinutes(s))}</span>}
      </div>
    </div>
  )
}

function DayPanel({
  day,
  sessions,
  now,
  onEdit,
  onDelete,
  onCreate,
  onPlan,
}: {
  day: Date
  sessions: Session[]
  now: Date
  onEdit: (s: Session) => void
  onDelete: (s: Session) => void
  onCreate: () => void
  onPlan: (t: Task) => void
}) {
  const { data } = useData()
  const iso = toISODate(day)
  const due = dueOn(data.tasks, iso, todayISO())
  const done = sessions.reduce((n, s) => n + countedMinutes(s, now), 0)
  const planned = sessions.filter((s) => !s.skipped).reduce((n, s) => n + plannedMinutes(s), 0)
  return (
    <section className="flex min-w-0 flex-col gap-3" aria-label="Selected day">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-medium tracking-[-0.2px]">{format(day, 'EEEE, MMM d')}</h2>
          <p className="mt-1 text-xs text-txt-secondary">
            {pluralize(sessions.length, 'session')}
            {planned > 0 && ` · ${formatMinutes(done)} done of ${formatMinutes(planned)}`}
          </p>
        </div>
        {sessions.length > 0 && (
          <Button variant="ghost" size="sm" onClick={onCreate}>
            <Plus /> Add
          </Button>
        )}
      </div>
      {due.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl bg-subtle p-3">
          <p className="text-xs font-medium">Due {iso === todayISO() ? 'today' : 'this day'}</p>
          {due.map((t) => {
            const linked = data.sessions.some((s) => s.taskId === t.id && !s.skipped && sessionState(s, now) !== 'done')
            return (
              <div key={t.id} className="flex items-center gap-2">
                <TaskChip task={t} />
                <span className="ml-auto shrink-0 text-[11px] text-txt-tertiary">{linked ? 'planned' : ''}</span>
                <Button size="sm" variant="secondary" className="h-8 shrink-0 px-3" onClick={() => onPlan(t)} aria-label={`Plan a session for ${t.title}`}>
                  Plan
                </Button>
              </div>
            )
          })}
        </div>
      )}
      {sessions.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border">
          <EmptyState
            icon={CalendarPlus}
            title="Nothing planned"
            description="Plan a study block for this day."
            action={
              <Button variant="secondary" size="sm" onClick={onCreate}>
                <Plus /> Add session
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {sessions.map((s) => (
            <SessionCard key={s.id} s={s} now={now} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </div>
      )}
    </section>
  )
}

const HOUR_H = 52

/** A pointer gesture in the week grid. Minutes are from midnight. */
type Gesture =
  | { kind: 'create'; iso: string; anchor: number; current: number; y0: number; moved: boolean }
  | { kind: 'move'; s: Session; iso: string; start: number; grab: number; x0: number; y0: number; moved: boolean }
  | { kind: 'resize'; s: Session; end: number; y0: number; moved: boolean }

/** Pixels the pointer must travel before a press becomes a drag. */
const DRAG_PX = 4

function WeekGrid({
  cursor,
  byDate,
  now,
  onEdit,
  onCreate,
  onDropTask,
  onReschedule,
  onDelete,
}: {
  cursor: Date
  byDate: Map<string, Session[]>
  now: Date
  onEdit: (s: Session) => void
  onCreate: (date: string, startMin: number, endMin: number) => void
  onDropTask: (taskId: string, date: string, startMin?: number) => void
  onReschedule: (s: Session, date: string, startMin: number, endMin: number, verb?: 'moved' | 'resized') => void
  onDelete: (s: Session) => void
}) {
  const { data } = useData()
  const { get } = useSubjects()
  const [over, setOver] = useState<string | null>(null)
  const { live } = useLiveSession()
  const [gesture, setGesture] = useState<Gesture | null>(null)
  const gestureRef = useRef<Gesture | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  /** The click that ends a drag must not open the editor. */
  const swallowClick = useRef(false)
  const today = todayISO()
  const days = weekDays(cursor)
  const weekSessions = days.flatMap((d) => byDate.get(toISODate(d)) ?? [])
  const startH = Math.min(8, ...weekSessions.map((s) => Math.floor(minutesOf(s.start) / 60)))
  const endH = Math.max(20, ...weekSessions.map((s) => Math.ceil(minutesOf(s.end) / 60)))
  const hours = Array.from({ length: endH - startH }, (_, i) => startH + i)
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const dueByDay = days.map((d) => dueOn(data.tasks, toISODate(d), today))
  const minMin = startH * 60
  const maxMin = Math.min(endH * 60, DAY_END)

  const set = (g: Gesture | null) => {
    gestureRef.current = g
    setGesture(g)
  }
  /** Minute under the pointer, unsnapped. */
  const rawMinute = useCallback(
    (clientY: number) => {
      const top = bodyRef.current?.getBoundingClientRect().top ?? 0
      return minMin + ((clientY - top) / HOUR_H) * 60
    },
    [minMin],
  )
  const clamp = useCallback((m: number, lo = minMin, hi = maxMin) => Math.min(hi, Math.max(lo, m)), [minMin, maxMin])
  const snap = (m: number) => Math.round(m / SNAP) * SNAP
  const dayAt = (clientX: number) => {
    for (const col of bodyRef.current?.querySelectorAll<HTMLElement>('[data-day]') ?? []) {
      const r = col.getBoundingClientRect()
      if (clientX >= r.left && clientX < r.right) return col.dataset.day ?? null
    }
    return null
  }

  // While a gesture is live, follow the pointer anywhere on the page.
  const active = gesture !== null
  useEffect(() => {
    if (!active) return
    const onMove = (e: PointerEvent) => {
      const g = gestureRef.current
      if (!g) return
      const moved = g.moved || Math.abs(e.clientY - g.y0) > DRAG_PX || (g.kind === 'move' && Math.abs(e.clientX - g.x0) > DRAG_PX)
      if (!moved) return
      const raw = rawMinute(e.clientY)
      if (g.kind === 'create') set({ ...g, moved, current: clamp(snap(raw)) })
      else if (g.kind === 'resize') set({ ...g, moved, end: clamp(snap(raw), minutesOf(g.s.start) + SNAP) })
      else {
        const len = minutesOf(g.s.end) - minutesOf(g.s.start)
        set({ ...g, moved, iso: dayAt(e.clientX) ?? g.iso, start: clamp(snap(raw - g.grab), minMin, maxMin - len) })
      }
    }
    const onUp = () => {
      const g = gestureRef.current
      set(null)
      if (!g) return
      if (g.kind === 'create') {
        if (!g.moved) return onCreate(g.iso, g.anchor, g.anchor + 60)
        const from = Math.min(g.anchor, g.current)
        const to = Math.max(g.anchor, g.current)
        onCreate(g.iso, from, Math.max(to, from + SNAP))
        return
      }
      if (!g.moved) return // a plain click: the block's onClick opens the editor
      swallowClick.current = true
      window.setTimeout(() => (swallowClick.current = false), 0)
      if (g.kind === 'resize') onReschedule(g.s, g.s.date, minutesOf(g.s.start), g.end, 'resized')
      else onReschedule(g.s, g.iso, g.start, g.start + minutesOf(g.s.end) - minutesOf(g.s.start))
    }
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') set(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('keydown', onKey)
    }
  }, [active, rawMinute, clamp, maxMin, minMin, onCreate, onReschedule])

  /** Mouse and pen drag; touch keeps scrolling and taps. */
  const canDrag = (e: ReactPointerEvent) => e.button === 0 && e.pointerType !== 'touch'
  const startCreate = (e: ReactPointerEvent, iso: string) => {
    if (!canDrag(e)) return
    e.preventDefault()
    const m = clamp(Math.floor(rawMinute(e.clientY) / SNAP) * SNAP, minMin, maxMin - SNAP)
    set({ kind: 'create', iso, anchor: m, current: m, y0: e.clientY, moved: false })
  }
  const startMove = (e: ReactPointerEvent, s: Session) => {
    if (!canDrag(e)) return
    e.preventDefault()
    e.stopPropagation()
    set({ kind: 'move', s, iso: s.date, start: minutesOf(s.start), grab: rawMinute(e.clientY) - minutesOf(s.start), x0: e.clientX, y0: e.clientY, moved: false })
  }
  const startResize = (e: ReactPointerEvent, s: Session) => {
    if (!canDrag(e)) return
    e.preventDefault()
    e.stopPropagation()
    set({ kind: 'resize', s, end: minutesOf(s.end), y0: e.clientY, moved: false })
  }

  const topOf = (min: number) => ((min - minMin) / 60) * HOUR_H
  const dragged = gesture && gesture.kind !== 'create' && gesture.moved ? gesture.s.id : null

  return (
    <div className={cn('min-w-0 self-start overflow-x-auto rounded-3xl border border-border scrollbar-thin', gesture && 'select-none')}>
      <div className="min-w-[760px]">
        <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-border">
          <div className="bg-subtle" />
          {days.map((d, i) => (
            <div key={d.toISOString()} className={cn('flex min-w-0 flex-col gap-1.5 border-l border-border px-1.5 py-3', isToday(d) && 'bg-royal-50')}>
              <span className="flex items-center justify-center gap-2">
                <span className="text-xs text-txt-secondary">{format(d, 'EEE')}</span>
                <span className={cn('grid size-7 place-items-center rounded-full text-[15px] font-medium', isToday(d) && 'bg-royal text-white')}>
                  {format(d, 'd')}
                </span>
              </span>
              {dueByDay[i].map((t) => (
                <TaskChip key={t.id} task={t} compact />
              ))}
            </div>
          ))}
        </div>
        <div ref={bodyRef} className={cn('relative grid grid-cols-[56px_repeat(7,minmax(0,1fr))]', gesture?.kind === 'move' && gesture.moved && 'cursor-grabbing', gesture?.kind === 'resize' && 'cursor-ns-resize')}>
          <div className="bg-subtle">
            {hours.map((h) => (
              <div key={h} className="px-2 pt-1 text-xs text-txt-tertiary" style={{ height: HOUR_H }}>
                {format(new Date(2000, 0, 1, h), 'h a').toLowerCase()}
              </div>
            ))}
          </div>
          {days.map((d) => {
            const iso = toISODate(d)
            const list = byDate.get(iso) ?? []
            // Side-by-side lanes for overlapping sessions.
            const laneEnds: number[] = []
            const placed = list.map((s) => {
              let lane = laneEnds.findIndex((e) => e <= minutesOf(s.start))
              if (lane === -1) lane = laneEnds.length
              laneEnds[lane] = minutesOf(s.end)
              return { s, lane }
            })
            const lanes = Math.max(1, laneEnds.length)
            const ghost = gesture?.kind === 'move' && gesture.moved && gesture.iso === iso ? gesture : null
            const draft = gesture?.kind === 'create' && gesture.moved && gesture.iso === iso ? gesture : null
            return (
              <div
                key={iso}
                data-day={iso}
                onPointerDown={(e) => startCreate(e, iso)}
                className={cn('relative cursor-crosshair border-l border-border', isToday(d) && 'bg-royal-50/60')}
              >
                {hours.map((h) => {
                  const key = `${iso}-${h}`
                  return (
                    <button
                      key={h}
                      type="button"
                      aria-label={`New session ${format(d, 'EEE MMM d')} at ${h}:00`}
                      data-slot={key}
                      // Mouse presses are handled as a drag on the column; this covers the keyboard.
                      onClick={(e) => e.detail === 0 && onCreate(iso, h * 60, h * 60 + 60)}
                      onDragOver={(e) => {
                        if (!acceptsTask(e)) return
                        e.preventDefault()
                        setOver(key)
                      }}
                      onDragLeave={() => setOver((o) => (o === key ? null : o))}
                      onDrop={(e) => {
                        const id = e.dataTransfer.getData(TASK_MIME)
                        setOver(null)
                        if (!id) return
                        e.preventDefault()
                        onDropTask(id, iso, h * 60)
                      }}
                      className={cn(
                        'block w-full cursor-crosshair border-b border-border transition-colors last:border-b-0',
                        !gesture && 'hover:bg-royal-50',
                        over === key && 'bg-royal-100',
                      )}
                      style={{ height: HOUR_H }}
                    />
                  )
                })}
                {placed.map(({ s, lane }) => {
                  const c = get(s.subjectId).color
                  const state = sessionState(s, now)
                  const end = gesture?.kind === 'resize' && gesture.s.id === s.id ? gesture.end : minutesOf(s.end)
                  const top = topOf(minutesOf(s.start))
                  const height = Math.max(((end - minutesOf(s.start)) / 60) * HOUR_H - 4, 22)
                  const locked = live?.id === s.id // the running timer session follows the clock
                  return (
                    <div
                      key={s.id}
                      className={cn('group absolute', dragged === s.id && 'opacity-30')}
                      style={{ top: top + 2, height, left: `calc(${(lane / lanes) * 100}% + 4px)`, width: `calc(${100 / lanes}% - 8px)` }}
                    >
                      <button
                        type="button"
                        data-state={state}
                        data-session={s.id}
                        onPointerDown={(e) => (locked ? e.stopPropagation() : startMove(e, s))}
                        onClick={() => !swallowClick.current && onEdit(s)}
                        onKeyDown={(e) => {
                          if (!isDeleteKey(e)) return
                          e.preventDefault()
                          onDelete(s)
                        }}
                        title={`${s.title} · ${formatTimeRange(s.start, hhmmFromMinutes(end))}${state === 'skipped' ? ' · skipped' : ''} — drag to move, Delete to remove`}
                        className={cn(
                          'flex size-full flex-col overflow-hidden rounded-lg border-l-[3px] px-2 py-1.5 pr-5 text-left transition-[filter] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal/40',
                          locked ? 'cursor-pointer' : 'cursor-grab',
                          state === 'done' ? 'text-white' : 'text-ink',
                          state === 'skipped' && 'text-txt-tertiary',
                        )}
                        style={blockStyle(s, state, c, now)}
                      >
                        <span className={cn('truncate text-xs font-medium', state === 'skipped' && 'line-through')}>{s.title}</span>
                        {height > 40 && (
                          <span className={cn('tabular truncate text-[11px]', state === 'done' ? 'text-white/85' : 'text-txt-secondary')}>
                            {state === 'skipped' ? 'Skipped' : formatTimeRange(s.start, hhmmFromMinutes(end))}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete “${s.title}”`}
                        title="Delete"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => onDelete(s)}
                        className={cn(
                          'absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100',
                          state === 'done' ? 'text-white hover:bg-white/20' : 'text-txt-secondary hover:bg-white hover:text-danger',
                          gesture && 'hidden',
                        )}
                      >
                        <X className="size-3.5" />
                      </button>
                      {!locked && (
                        <span
                          aria-hidden
                          onPointerDown={(e) => startResize(e, s)}
                          className="absolute inset-x-2 -bottom-1 h-2.5 cursor-ns-resize rounded-full after:absolute after:inset-x-1/3 after:top-1 after:h-0.5 after:rounded-full after:bg-current after:opacity-0 after:content-[''] group-hover:after:opacity-40"
                        />
                      )}
                    </div>
                  )
                })}
                {ghost && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-1 z-20 flex flex-col overflow-hidden rounded-lg border-l-[3px] px-2 py-1.5 shadow-card"
                    style={{
                      top: topOf(ghost.start) + 2,
                      height: Math.max(((minutesOf(ghost.s.end) - minutesOf(ghost.s.start)) / 60) * HOUR_H - 4, 22),
                      background: `${get(ghost.s.subjectId).color}33`,
                      borderColor: get(ghost.s.subjectId).color,
                    }}
                  >
                    <span className="truncate text-xs font-medium">{ghost.s.title}</span>
                    <span className="tabular truncate text-[11px] text-txt-secondary">
                      {formatTimeRange(hhmmFromMinutes(ghost.start), hhmmFromMinutes(ghost.start + minutesOf(ghost.s.end) - minutesOf(ghost.s.start)))}
                    </span>
                  </div>
                )}
                {draft && (
                  <div
                    aria-hidden
                    data-draft
                    className="pointer-events-none absolute inset-x-1 z-20 flex flex-col overflow-hidden rounded-lg border border-dashed border-royal bg-royal-50/90 px-2 py-1.5"
                    style={{
                      top: topOf(Math.min(draft.anchor, draft.current)) + 2,
                      height: Math.max(((Math.max(Math.abs(draft.current - draft.anchor), SNAP)) / 60) * HOUR_H - 4, 14),
                    }}
                  >
                    <span className="tabular truncate text-[11px] font-medium text-royal">
                      {formatTimeRange(
                        hhmmFromMinutes(Math.min(draft.anchor, draft.current)),
                        hhmmFromMinutes(Math.max(Math.max(draft.anchor, draft.current), Math.min(draft.anchor, draft.current) + SNAP)),
                      )}
                    </span>
                  </div>
                )}
                {isToday(d) && nowMin >= startH * 60 && nowMin <= endH * 60 && (
                  <div
                    aria-hidden
                    data-now-line
                    className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-danger"
                    style={{ top: ((nowMin - startH * 60) / 60) * HOUR_H }}
                  >
                    <span className="absolute -left-1 -top-[3px] size-2 rounded-full bg-danger" />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
