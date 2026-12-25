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
  isSameWeek,
  isToday,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { CalendarPlus, Check, ChevronLeft, ChevronRight, PanelRightClose, PanelRightOpen, Plus, X } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { SessionDialog, type SessionDraft } from '@/components/SessionDialog'
import { SubjectDot, SubjectTag } from '@/components/SubjectChip'
import { CalendarPanel, GoalBar } from '@/components/TimeStats'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast-context'
import { useData, useSubjects } from '@/data/hooks'
import { useLiveSession } from '@/data/live'
import type { Session, Task } from '@/data/types'
import { subjectColors } from '@/lib/colors'
import {
  formatClock,
  formatMinutes,
  formatTime,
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
import { countedMinutes, doneTime, goalLabel, nextFreeSlot, rangeTotals, plannedMinutes, sessionDate, sessionState, type SessionState } from '@/lib/time'
import { cn, pluralize } from '@/lib/utils'

export type CalendarView = 'day' | '5day' | 'week' | 'month'
const VIEWS: CalendarView[] = ['day', '5day', 'week', 'month']
const VIEW_KEY = 'quant-prep:ui:calendar-view'
const PANEL_KEY = 'quant-prep:ui:calendar-panel'
const TASK_MIME = 'application/x-quant-prep-task'
const SESSION_MIME = 'application/x-quant-prep-session'
/** Pointer gestures in the time grid snap to this many minutes. */
const SNAP = 15
const DAY_END = 23 * 60 + 59
/** Sessions this long or shorter show on one line: “Title · 14:00”. */
const COMPACT_MIN = 45
/**
 * Up to this length a block has two lines: the title, then “11:00–12:00 · Task title”.
 * Longer blocks show the title (clamped to the lines that fit), the time and a “Task · …” label.
 */
const MEDIUM_MIN = 75

const byStart = (a: Session, b: Session) => a.start.localeCompare(b.start)

/** Re-renders at every minute boundary. */
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let t: number
    const tick = () => {
      setNow(new Date())
      t = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50)
    }
    t = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50)
    return () => window.clearTimeout(t)
  }, [])
  return now
}

function readView(): CalendarView {
  try {
    const v = localStorage.getItem(VIEW_KEY) as CalendarView | null
    return v && VIEWS.includes(v) ? v : 'week'
  } catch {
    return 'week'
  }
}
function readPanel(): boolean {
  try {
    return localStorage.getItem(PANEL_KEY) !== 'closed'
  } catch {
    return true
  }
}

/** The days a time-grid view shows. 5 days = today − 2 … today + 2 around the cursor. */
function gridDays(view: CalendarView, cursor: Date): Date[] {
  if (view === 'day') return [cursor]
  if (view === '5day') return [-2, -1, 0, 1, 2].map((i) => addDays(cursor, i))
  return weekDays(cursor)
}

function rangeLabel(from: Date, to: Date) {
  if (isSameDay(from, to)) return format(from, 'EEEE, MMM d, yyyy')
  if (from.getFullYear() !== to.getFullYear()) return `${format(from, 'MMM d, yyyy')} – ${format(to, 'MMM d, yyyy')}`
  return `${format(from, 'MMM d')} – ${format(to, isSameMonth(from, to) ? 'd, yyyy' : 'MMM d, yyyy')}`
}

/**
 * Neutral blocks (Figma “Calendar redesign”): only the 4 px left stripe carries the subject colour.
 * The state reads without colour: done = light grey, current = white with a stronger edge and a
 * shadow, planned = white with a thin edge, skipped = dashed.
 */
function blockStyle(state: SessionState): CSSProperties {
  if (state === 'skipped') return { background: '#FBFBFA', borderColor: '#D3D2CE', borderStyle: 'dashed' }
  if (state === 'done') return { background: '#F7F7F5', borderColor: '#E9E9E7' }
  if (state === 'current') return { background: '#FFFFFF', borderColor: '#B9B8B3', boxShadow: '0 1px 2px rgba(15,15,15,.06), 0 4px 12px rgba(15,15,15,.08)' }
  return { background: '#FFFFFF', borderColor: '#E9E9E7' }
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
const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && !!el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="dialog"]')

export default function CalendarPage() {
  const { data, upsert, remove } = useData()
  const toast = useToast()
  const now = useNow()
  const [params, setParams] = useSearchParams()
  const paramDate = params.get('date')
  const paramView = params.get('view')
  const [view, setViewState] = useState<CalendarView>(() => (paramView && VIEWS.includes(paramView as CalendarView) ? (paramView as CalendarView) : readView()))
  const [panelOpen, setPanelOpenState] = useState(readPanel)
  const [cursor, setCursor] = useState(() => (paramDate && isISODate(paramDate) ? fromISODate(paramDate) : new Date()))
  const [selected, setSelected] = useState(cursor)
  const [dialog, setDialog] = useState<{ open: boolean; initial?: SessionDraft }>({ open: false })

  const setView = useCallback((v: CalendarView) => {
    setViewState(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      /* private mode */
    }
  }, [])
  const setPanelOpen = useCallback((open: boolean) => {
    setPanelOpenState(open)
    try {
      localStorage.setItem(PANEL_KEY, open ? 'open' : 'closed')
    } catch {
      /* private mode */
    }
  }, [])

  // Deep links from global search (?date=yyyy-MM-dd) and the dashboard (?view=).
  useEffect(() => {
    if (paramDate && isISODate(paramDate)) {
      const d = fromISODate(paramDate)
      setCursor(d)
      setSelected(d)
    }
    // A deep-linked view applies to this visit only; the remembered choice stays.
    if (paramView && VIEWS.includes(paramView as CalendarView)) setViewState(paramView as CalendarView)
    if (paramDate || paramView) setParams({}, { replace: true })
  }, [paramDate, paramView, setParams])

  const byDate = useMemo(() => {
    const m = new Map<string, Session[]>()
    for (const s of data.sessions) m.set(s.date, [...(m.get(s.date) ?? []), s])
    for (const list of m.values()) list.sort(byStart)
    return m
  }, [data.sessions])

  const days = view === 'month' ? [] : gridDays(view, cursor)
  const shown =
    view === 'month' ? { from: startOfMonth(cursor), to: endOfMonth(cursor) } : { from: days[0], to: days[days.length - 1] }

  // Totals for the panel and the header mini-bar: the day (Day view), the week of the cursor (5 days,
  // Week) or the month.
  const goalH = data.profile.weeklyGoalHours ?? 0
  const stat = (() => {
    if (view === 'day') {
      const iso = toISODate(cursor)
      const planned = (byDate.get(iso) ?? []).filter((s) => !s.skipped).reduce((n, s) => n + plannedMinutes(s), 0)
      return { title: isToday(cursor) ? 'Today' : format(cursor, 'EEE, MMM d'), from: iso, to: iso, goal: planned }
    }
    if (view === 'month')
      return {
        title: format(cursor, 'MMMM yyyy'),
        from: toISODate(startOfMonth(cursor)),
        to: toISODate(endOfMonth(cursor)),
        goal: Math.round(goalH * 60 * (endOfMonth(cursor).getDate() / 7)),
      }
    const ws = startOfWeek(cursor, WEEK_OPTS)
    return {
      title: isSameWeek(cursor, now, WEEK_OPTS) ? 'This week' : `Week of ${format(ws, 'MMM d')}`,
      from: toISODate(ws),
      to: toISODate(endOfWeek(cursor, WEEK_OPTS)),
      goal: goalH * 60,
    }
  })()
  const totals = rangeTotals(data.sessions, now, stat.from, stat.to, stat.goal)

  const step = (dir: 1 | -1) => {
    const next =
      view === 'month' ? addMonths(cursor, dir) : view === 'week' ? addWeeks(cursor, dir) : addDays(cursor, dir * (view === '5day' ? 5 : 1))
    setCursor(next)
    setSelected(view === 'month' ? startOfMonth(next) : next)
  }
  const goToday = useCallback(() => {
    setCursor(new Date())
    setSelected(new Date())
  }, [])
  const openNew = useCallback(
    (initial: SessionDraft = { date: toISODate(selected) }) => setDialog({ open: true, initial }),
    [selected],
  )
  const openEdit = (s: Session) => setDialog({ open: true, initial: s })

  // Keyboard: D / 5 / W / M switch views, T = today, N = new session (not while typing).
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || dialog.open || isTyping(e.target)) return
      const k = e.key.toLowerCase()
      if (k === 'd') setView('day')
      else if (k === '5') setView('5day')
      else if (k === 'w') setView('week')
      else if (k === 'm') setView('month')
      else if (k === 't') goToday()
      else if (k === 'n') openNew()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dialog.open, setView, goToday, openNew])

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

  const subtitle = (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <span>{view === 'month' ? format(cursor, 'MMMM yyyy') : rangeLabel(shown.from, shown.to)}</span>
      {!panelOpen && (
        <span data-mini-bar className="inline-flex items-center gap-2.5 rounded-full bg-subtle py-1 pl-2.5 pr-3 text-xs text-ink">
          {totals.goalMin > 0 && <GoalBar value={totals.total / totals.goalMin} className="w-16" />}
          <span className="tabular">
            {formatMinutes(totals.total)} done{totals.goalMin > 0 && ` of ${goalLabel(totals.goalMin)}`}
          </span>
        </span>
      )}
    </span>
  )

  return (
    <div className="flex flex-1 flex-col gap-5">
      <PageHeader
        title="Calendar"
        icon={false}
        subtitle={subtitle}
        actions={
          <>
            <Button variant="secondary" size="icon" aria-label="Previous" title="Previous" onClick={() => step(-1)}>
              <ChevronLeft />
            </Button>
            <Button variant="secondary" onClick={goToday} title="Today (T)">
              Today
            </Button>
            <Button variant="secondary" size="icon" aria-label="Next" title="Next" onClick={() => step(1)}>
              <ChevronRight />
            </Button>
            <Segmented
              ariaLabel="Calendar view"
              className="bg-subtle"
              value={view}
              onChange={(v) => setView(v)}
              options={[
                { value: 'day', label: <span title="Day (D)">Day</span> },
                { value: '5day', label: <span title="5 days (5)">5 days</span> },
                { value: 'week', label: <span title="Week (W)">Week</span> },
                { value: 'month', label: <span title="Month (M)">Month</span> },
              ]}
            />
            <Button
              variant="secondary"
              size="icon"
              aria-label={panelOpen ? 'Close side panel' : 'Open side panel'}
              title={panelOpen ? 'Close side panel' : 'Open side panel'}
              aria-pressed={panelOpen}
              data-panel-toggle
              onClick={() => setPanelOpen(!panelOpen)}
            >
              {panelOpen ? <PanelRightClose /> : <PanelRightOpen />}
            </Button>
            <Button onClick={() => openNew()} title="New session (N)">
              <Plus /> New session
            </Button>
          </>
        }
      />
      <div className={cn('grid min-h-0 flex-1 grid-cols-1 gap-6', panelOpen && 'xl:grid-cols-[minmax(0,1fr)_320px]')}>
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
          <TimeGrid
            key={view}
            view={view}
            days={days}
            byDate={byDate}
            now={now}
            onEdit={openEdit}
            onCreate={(date, start, end) => openNew({ date, start: hhmmFromMinutes(start), end: hhmmFromMinutes(Math.min(end, DAY_END)) })}
            onDropTask={planTask}
            onReschedule={reschedule}
            onDelete={deleteSession}
          />
        )}
        {panelOpen && (
          <div className="flex min-w-0 flex-col gap-6">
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
            <CalendarPanel title={stat.title} totals={totals} from={stat.from} to={stat.to} now={now} onClose={() => setPanelOpen(false)} />
          </div>
        )}
      </div>
      <SessionDialog open={dialog.open} initial={dialog.initial} onOpenChange={(open) => setDialog((d) => ({ ...d, open }))} />
    </div>
  )
}

/** Due-task chip: neutral grey with the subject's dot; drag it onto a day or an hour to plan it. */
function TaskChip({ task, compact }: { task: Task; compact?: boolean }) {
  const { get } = useSubjects()
  const subject = task.subjectId ? get(task.subjectId) : undefined
  return (
    <span
      draggable
      onDragStart={(e) => onTaskDrag(e, task)}
      onClick={(e) => e.stopPropagation()}
      title={`Due: ${task.title} — drag onto a day or hour to plan it`}
      data-task-chip={task.id}
      className={cn(
        'flex min-w-0 max-w-full cursor-grab items-center gap-1.5 rounded-md bg-callout text-left text-txt-secondary hover:bg-hover hover:text-ink active:cursor-grabbing',
        compact ? 'py-0.5 pl-1.5 pr-2 text-[11px] leading-4' : 'py-1 pl-2 pr-2.5 text-xs',
      )}
    >
      <SubjectDot color={subject?.color ?? '#9B9A97'} className="size-1.5" />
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
                  isToday(d) ? 'font-semibold text-royal' : inMonth ? 'text-ink' : 'text-txt-tertiary',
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
                        'flex min-w-0 cursor-grab items-center gap-1.5 rounded border py-0.5 pl-1.5 pr-2 text-left text-xs hover:brightness-95 active:cursor-grabbing',
                        'text-ink',
                        state === 'skipped' && 'text-txt-tertiary line-through',
                      )}
                      style={blockStyle(state)}
                    >
                      <span className="h-3 w-[3px] shrink-0 rounded-full" style={{ background: state === 'skipped' ? '#C7C6C1' : subjectColors(get(s.subjectId).color).gradientY }} />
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
        <span className="text-xs text-txt-secondary">{formatTimeRange(s.start, s.end)}</span>
        <SubjectTag subject={subject} />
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
            <Badge tone="accent">In progress · {formatMinutes(left)} left</Badge>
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

const HOUR_H = 56
const HOURS_W = 56

/** A pointer gesture in the time grid. Minutes are from midnight. */
type Gesture =
  | { kind: 'create'; iso: string; anchor: number; current: number; y0: number; moved: boolean }
  | { kind: 'move'; s: Session; iso: string; start: number; grab: number; x0: number; y0: number; moved: boolean }
  | { kind: 'resize'; s: Session; end: number; y0: number; moved: boolean }

/** Pixels the pointer must travel before a press becomes a drag. */
const DRAG_PX = 4

/**
 * Hours shown: 1 h before the first visible session to 1 h after the last (8:00–20:00 when there is
 * none), always including the current hour when today is visible.
 */
function hourRange(sessions: Session[], nowMin: number | null) {
  let startH = 8
  let endH = 20
  if (sessions.length) {
    startH = Math.max(0, Math.floor(Math.min(...sessions.map((s) => minutesOf(s.start))) / 60) - 1)
    endH = Math.min(24, Math.ceil(Math.max(...sessions.map((s) => minutesOf(s.end))) / 60) + 1)
  }
  if (nowMin !== null) {
    startH = Math.min(startH, Math.max(0, Math.floor(nowMin / 60) - 1))
    endH = Math.max(endH, Math.min(24, Math.floor(nowMin / 60) + 2))
  }
  return { startH, endH }
}

function TimeGrid({
  view,
  days,
  byDate,
  now,
  onEdit,
  onCreate,
  onDropTask,
  onReschedule,
  onDelete,
}: {
  view: Exclude<CalendarView, 'month'>
  days: Date[]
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
  const scrollRef = useRef<HTMLDivElement>(null)
  /** The click that ends a drag must not open the editor. */
  const swallowClick = useRef(false)
  const today = todayISO()
  const isDay = view === 'day'
  const todayVisible = days.some((d) => toISODate(d) === today)
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const visible = days.flatMap((d) => byDate.get(toISODate(d)) ?? [])
  const { startH, endH } = hourRange(visible, todayVisible ? nowMin : null)
  const hours = Array.from({ length: endH - startH }, (_, i) => startH + i)
  const dueByDay = days.map((d) => dueOn(data.tasks, toISODate(d), today))
  const minMin = startH * 60
  const maxMin = Math.min(endH * 60, DAY_END)
  const spentByTask = useMemo(() => doneTime(data.sessions, now).byTask, [data.sessions, now])
  const cols = { gridTemplateColumns: `${HOURS_W}px repeat(${days.length}, minmax(0, 1fr))` }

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
  const topOf = (min: number) => ((min - minMin) / 60) * HOUR_H

  // On load (and when the visible days change), scroll to the current time when today is visible.
  const daysKey = days.map(toISODate).join()
  const scrolledFor = useRef('')
  useEffect(() => {
    const el = scrollRef.current
    if (!el || scrolledFor.current === daysKey) return
    scrolledFor.current = daysKey
    if (!todayVisible) {
      el.scrollTop = 0
      return
    }
    const header = el.querySelector<HTMLElement>('[data-grid-head]')?.offsetHeight ?? 0
    el.scrollTop = Math.max(0, header + topOf(nowMin) - (el.clientHeight - header) / 3)
  })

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

  const dragged = gesture && gesture.kind !== 'create' && gesture.moved ? gesture.s.id : null
  const showNow = todayVisible && nowMin >= minMin && nowMin <= endH * 60
  const tint = (d: Date) => !isDay && isToday(d)

  return (
    <div
      data-time-grid={view}
      className={cn(
        'flex h-[calc(100dvh-222px)] min-h-[480px] min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-white',
        gesture && 'select-none',
      )}
    >
      <div ref={scrollRef} data-grid-scroll className="min-h-0 flex-1 overflow-auto scrollbar-thin">
        <div style={{ minWidth: isDay ? undefined : days.length * 96 + HOURS_W }}>
          <div data-grid-head className="sticky top-0 z-30 grid border-b border-border bg-white" style={cols}>
            <div />
            {days.map((d, i) => (
              <div key={d.toISOString()} className={cn('flex min-w-0 flex-col gap-0.5 border-l border-border px-3 pb-3 pt-3.5', tint(d) && 'bg-royal-50/60')}>
                <span className={cn('text-[11px] font-medium uppercase tracking-[0.06em]', isToday(d) ? 'text-royal' : 'text-txt-secondary')}>{format(d, 'EEE')}</span>
                <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className={cn('tabular text-[22px] font-semibold leading-7', isToday(d) ? 'text-royal' : 'text-ink')}>{format(d, 'd')}</span>
                  {(isDay ? dueByDay[i] : dueByDay[i].slice(0, 1)).map((t) => (
                    <TaskChip key={t.id} task={t} compact />
                  ))}
                  {!isDay && dueByDay[i].length > 1 && (
                    <span className="text-[11px] text-txt-secondary" title={dueByDay[i].slice(1).map((t) => t.title).join('\n')}>
                      +{dueByDay[i].length - 1}
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
          <div
            ref={bodyRef}
            className={cn('relative grid', gesture?.kind === 'move' && gesture.moved && 'cursor-grabbing', gesture?.kind === 'resize' && 'cursor-ns-resize')}
            style={cols}
          >
            <div className="relative">
              {hours.map((h) => (
                <div key={h} className="tabular relative pr-2 text-right text-[11px] text-txt-tertiary" style={{ height: HOUR_H }}>
                  <span className={cn('absolute right-2', h > startH ? '-top-[7px]' : 'top-1')}>{h}:00</span>
                </div>
              ))}
              {showNow && (
                <span
                  data-now-label
                  className="tabular absolute right-1.5 z-20 -translate-y-1/2 rounded bg-danger px-1 text-[10px] font-semibold leading-4 text-white"
                  style={{ top: topOf(nowMin) }}
                >
                  {formatClock(now)}
                </span>
              )}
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
                  className={cn('relative cursor-crosshair border-l border-border', tint(d) && 'bg-royal-50/40')}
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
                          'block w-full cursor-crosshair border-b border-border/70 transition-colors last:border-b-0',
                          !gesture && 'hover:bg-subtle',
                          over === key && 'bg-royal-100',
                        )}
                        style={{ height: HOUR_H }}
                      />
                    )
                  })}
                  {/* The now line passes behind the blocks. */}
                  {showNow && isToday(d) && (
                    <div aria-hidden data-now-line className="pointer-events-none absolute inset-x-0 z-[5] h-px bg-danger" style={{ top: topOf(nowMin) }}>
                      <span className="absolute -left-1 -top-[3.5px] size-2 rounded-full bg-danger" />
                    </div>
                  )}
                  {placed.map(({ s, lane }) => {
                    const subject = get(s.subjectId)
                    const colors = subjectColors(subject.color)
                    const state = sessionState(s, now)
                    const startMin = minutesOf(s.start)
                    const end = gesture?.kind === 'resize' && gesture.s.id === s.id ? gesture.end : minutesOf(s.end)
                    const top = topOf(startMin)
                    const height = Math.max(((end - startMin) / 60) * HOUR_H - 4, 22)
                    const compact = end - startMin <= COMPACT_MIN
                    const medium = !compact && end - startMin <= MEDIUM_MIN
                    const wide = isDay && lanes === 1
                    const locked = live?.id === s.id // the running timer session follows the clock
                    const task = s.taskId ? data.tasks.find((t) => t.id === s.taskId) : undefined
                    const range = formatTimeRange(s.start, hhmmFromMinutes(end))
                    const left = Math.max(1, Math.ceil((sessionDate(s.date, s.end).getTime() - now.getTime()) / 60000))
                    const pct = Math.min(100, Math.max(0, ((now.getTime() - sessionDate(s.date, s.start).getTime()) / ((end - startMin) * 60000 || 1)) * 100))
                    const spent = task ? spentByTask.get(task.id) ?? 0 : 0
                    // Full blocks: as many title lines as fit above the time line and the task label.
                    const titleLines = Math.max(1, Math.floor((height - 14 - 18 - (task ? 22 : 0) - (wide && s.notes ? 20 : 0)) / 16))
                    const meta = (
                      <>
                        {state === 'done' && (
                          <>
                            <Check className="-mt-px mr-1 inline size-3 align-middle" strokeWidth={2.5} aria-hidden />
                            Done · {range}
                          </>
                        )}
                        {state === 'current' && <>In progress · {formatMinutes(left)} left</>}
                        {state === 'planned' && range}
                        {state === 'skipped' && <>Skipped · {range}</>}
                      </>
                    )
                    return (
                      <div
                        key={s.id}
                        className={cn('group absolute z-10', dragged === s.id && 'opacity-30')}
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
                          title={`${s.title} · ${range}${state === 'skipped' ? ' · skipped' : ''} — drag to move, Delete to remove`}
                          className={cn(
                            'relative flex size-full flex-col items-start overflow-hidden rounded-lg border pl-3 pr-2 text-left text-ink transition-[filter] hover:brightness-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal/40',
                            compact ? 'justify-center py-0.5' : medium ? 'justify-center py-1' : 'py-1.5',
                            locked ? 'cursor-pointer' : 'cursor-grab',
                          )}
                          style={blockStyle(state)}
                        >
                          <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: state === 'skipped' ? '#C7C6C1' : colors.gradientY }} />
                          {compact ? (
                            <span className="w-full truncate text-[13px] leading-4">
                              <span className={cn('font-semibold', state === 'skipped' && 'text-txt-tertiary line-through')}>{s.title}</span>
                              <span className="tabular text-txt-secondary"> · {formatTime(s.start)}</span>
                            </span>
                          ) : medium ? (
                            <>
                              <span className={cn('w-full truncate font-semibold leading-4', view === 'week' ? 'text-xs' : 'text-[13px]', state === 'skipped' && 'text-txt-tertiary line-through')}>
                                {s.title}
                              </span>
                              <span data-meta className="tabular mt-0.5 block w-full truncate text-[11px] leading-4 text-txt-secondary">
                                {meta}
                                {task && state !== 'skipped' && <span title={`Task · ${task.title}`}> · {task.title}</span>}
                              </span>
                            </>
                          ) : (
                            <>
                              <span
                                className={cn('max-w-full overflow-hidden font-semibold leading-4 [hyphens:auto] [overflow-wrap:break-word]', view === 'week' ? 'text-xs' : 'text-[13px]', state === 'skipped' && 'text-txt-tertiary line-through')}
                                style={{ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: titleLines }}
                              >
                                {s.title}
                              </span>
                              <span data-meta className="tabular mt-0.5 block max-w-full truncate text-[11px] leading-4 text-txt-secondary">
                                {meta}
                              </span>
                              {task && (
                                <span
                                  title={`Task · ${task.title}`}
                                  className="mt-1 max-w-full truncate rounded bg-callout px-1.5 text-[11px] leading-[18px] text-txt-secondary"
                                  style={state === 'done' ? { background: '#EDEDEB' } : undefined}
                                >
                                  Task · {task.title}
                                  {wide && (spent > 0 || task.estimateMin) ? ` · ${formatMinutes(spent)}${task.estimateMin ? ` / ${formatMinutes(task.estimateMin)}` : ''}` : ''}
                                </span>
                              )}
                              {wide && s.notes && <span className="mt-1 line-clamp-2 text-xs text-txt-secondary">{s.notes}</span>}
                            </>
                          )}
                          {state === 'current' && (
                            <span aria-hidden data-progress className="absolute inset-x-0 bottom-0 h-[3px] bg-callout">
                              <span className="block h-full" style={{ width: `${pct}%`, background: colors.gradient }} />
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
                            'text-txt-secondary hover:bg-white hover:text-danger',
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
                      className="pointer-events-none absolute inset-x-1 z-20 flex flex-col overflow-hidden rounded-lg border border-[#B9B8B3] bg-white py-1.5 pl-3 pr-2 shadow-card"
                      style={{
                        top: topOf(ghost.start) + 2,
                        height: Math.max(((minutesOf(ghost.s.end) - minutesOf(ghost.s.start)) / 60) * HOUR_H - 4, 22),
                      }}
                    >
                      <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: subjectColors(get(ghost.s.subjectId).color).gradientY }} />
                      <span className="truncate text-[13px] font-semibold">{ghost.s.title}</span>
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
                        height: Math.max((Math.max(Math.abs(draft.current - draft.anchor), SNAP) / 60) * HOUR_H - 4, 14),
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
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
