import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { addDays, endOfWeek, format, startOfWeek, subDays } from 'date-fns'
import {
  ArrowUpDown,
  Calendar as CalendarIcon,
  CheckSquare,
  ChevronDown,
  Filter,
  Flag,
  LayoutGrid,
  Plus,
  Target,
  Trash2,
} from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { SubjectDot } from '@/components/SubjectChip'
import { TaskDialog } from '@/components/TaskDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Menu } from '@/components/ui/menu'
import { useToast } from '@/components/ui/toast-context'
import { useData, useSubjects } from '@/data/hooks'
import { PRIORITIES, PRIORITY_LABEL, type Priority, type Task } from '@/data/types'
import { fromISODate, todayISO, toISODate, WEEK_OPTS } from '@/lib/dates'
import { isOverdue } from '@/lib/stats'
import { doneTime } from '@/lib/time'
import { cn, uid } from '@/lib/utils'

type StatusFilter = 'all' | 'today' | 'upcoming' | 'overdue' | 'completed'
type SortKey = 'due' | 'priority' | 'created'
const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'today', label: 'Today' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'completed', label: 'Completed' },
]
const PRIO_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 }
const PRIO_TONE = { high: 'danger', medium: 'warning', low: 'neutral' } as const

function dueLabel(t: Task, today: string) {
  if (!t.dueDate) return 'No due date'
  if (t.dueDate === today) return 'Today'
  if (t.dueDate === toISODate(addDays(new Date(), 1))) return 'Tomorrow'
  return `Due ${format(fromISODate(t.dueDate), 'MMM d')}`
}

function sortTasks(list: Task[], key: SortKey) {
  return [...list].sort((a, b) => {
    if (key === 'priority') return PRIO_RANK[a.priority] - PRIO_RANK[b.priority] || (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9')
    if (key === 'created') return b.createdAt.localeCompare(a.createdAt)
    return (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || PRIO_RANK[a.priority] - PRIO_RANK[b.priority]
  })
}

export default function TasksPage() {
  const { data, upsert, remove } = useData()
  const { subjects, get } = useSubjects()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const status = (FILTERS.find((f) => f.value === params.get('filter'))?.value ?? 'all') as StatusFilter
  const setStatus = (v: StatusFilter) => setParams(v === 'all' ? {} : { filter: v }, { replace: true })
  const [subjectFilter, setSubjectFilter] = useState<string>('all')
  const [prioFilter, setPrioFilter] = useState<'all' | Priority>('all')
  const [sort, setSort] = useState<SortKey>('due')
  const [dialog, setDialog] = useState<{ open: boolean; initial?: Partial<Task> }>({ open: false })
  const [showCompleted, setShowCompleted] = useState(() => {
    try {
      return localStorage.getItem('quant-prep:ui:tasks-show-completed') === '1'
    } catch {
      return false
    }
  })
  const toggleShowCompleted = () =>
    setShowCompleted((v) => {
      try {
        localStorage.setItem('quant-prep:ui:tasks-show-completed', v ? '0' : '1')
      } catch {
        /* per-browser convenience only */
      }
      return !v
    })

  const today = todayISO()
  const { tasks } = data
  const open = tasks.filter((t) => !t.done)
  const overdueCount = tasks.filter((t) => isOverdue(t, today)).length

  const filtered = useMemo(() => {
    const base = tasks.filter(
      (t) =>
        (subjectFilter === 'all' || t.subjectId === subjectFilter) && (prioFilter === 'all' || t.priority === prioFilter),
    )
    const pick: Record<StatusFilter, (t: Task) => boolean> = {
      all: () => true,
      today: (t) => !t.done && t.dueDate === today,
      upcoming: (t) => !t.done && (!t.dueDate || t.dueDate > today),
      overdue: (t) => isOverdue(t, today),
      completed: (t) => t.done,
    }
    return sortTasks(base.filter(pick[status]), sort)
  }, [tasks, subjectFilter, prioFilter, status, sort, today])

  const groups = useMemo(() => {
    if (status !== 'all') return [{ key: status, label: FILTERS.find((f) => f.value === status)!.label, color: '#1F3FD1', items: filtered }]
    return [
      { key: 'overdue', label: 'Overdue', color: '#E5484D', items: filtered.filter((t) => isOverdue(t, today)) },
      { key: 'today', label: 'Today', color: '#1F3FD1', items: filtered.filter((t) => !t.done && t.dueDate === today) },
      { key: 'upcoming', label: 'Upcoming', color: '#A2A5B5', items: filtered.filter((t) => !t.done && (!t.dueDate || t.dueDate > today)) },
      { key: 'completed', label: 'Completed', color: '#16A34A', items: filtered.filter((t) => t.done) },
    ].filter((g) => g.items.length)
  }, [filtered, status, today])

  const toggle = (t: Task, done: boolean) => {
    upsert('tasks', { ...t, done, completedAt: done ? new Date().toISOString() : undefined })
    if (done) toast({ title: 'Task completed', description: t.title, action: { label: 'Undo', onClick: () => upsert('tasks', t) } })
  }
  const del = (t: Task) => {
    remove('tasks', t.id)
    toast({ title: 'Task deleted', description: t.title, tone: 'error', action: { label: 'Undo', onClick: () => upsert('tasks', t) } })
  }

  const subjectOptions = [
    { value: 'all', label: 'All subjects' },
    ...subjects.map((s) => ({ value: s.id, label: s.name, icon: <SubjectDot color={s.color} /> })),
  ]

  return (
    <div className="grid flex-1 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <Card className="flex min-w-0 flex-col gap-5">
        <PageHeader
          title="Tasks"
          subtitle={`${open.length} open · ${tasks.length - open.length} completed · ${overdueCount} overdue`}
          actions={
            <Button onClick={() => setDialog({ open: true, initial: { dueDate: today } })}>
              <Plus /> New task
            </Button>
          }
        />
        <QuickAdd />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="tablist" aria-label="Status" className="flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-subtle p-1 scrollbar-thin">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                role="tab"
                type="button"
                aria-selected={status === f.value}
                onClick={() => setStatus(f.value)}
                className={cn(
                  'min-h-9 shrink-0 rounded-full px-4 text-[13px] transition-colors',
                  status === f.value ? 'bg-ink text-white' : 'text-txt-secondary hover:text-ink',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <Menu
              label="Filter by subject"
              value={subjectFilter}
              onChange={setSubjectFilter}
              options={subjectOptions}
              trigger={
                <>
                  <Filter /> {subjectFilter === 'all' ? 'All subjects' : get(subjectFilter).name}
                </>
              }
            />
            <Menu
              label="Filter by priority"
              value={prioFilter}
              onChange={setPrioFilter}
              options={[{ value: 'all' as const, label: 'Any priority' }, ...PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABEL[p] }))]}
              trigger={
                <>
                  <ChevronDown /> {prioFilter === 'all' ? 'Any priority' : `${PRIORITY_LABEL[prioFilter]} priority`}
                </>
              }
            />
            <Menu
              label="Sort tasks"
              align="right"
              value={sort}
              onChange={setSort}
              options={[
                { value: 'due', label: 'Due date' },
                { value: 'priority', label: 'Priority' },
                { value: 'created', label: 'Recently added' },
              ]}
              trigger={
                <>
                  <ArrowUpDown /> Sort: {sort === 'due' ? 'Due date' : sort === 'priority' ? 'Priority' : 'Recent'}
                </>
              }
            />
          </div>
        </div>

        {groups.length === 0 ? (
          <EmptyState
            icon={CheckSquare}
            title={tasks.length === 0 ? 'No tasks yet' : 'Nothing here'}
            description={
              tasks.length === 0
                ? 'Break your prep into small tasks — they’ll show up on the dashboard on their due day.'
                : 'No task matches these filters.'
            }
            action={
              <Button size="sm" onClick={() => setDialog({ open: true, initial: { dueDate: today } })}>
                <Plus /> New task
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-5">
            {groups.map((g) => {
              // In "All", completed tasks stay folded unless the user opened them.
              const collapsible = g.key === 'completed' && status === 'all'
              const folded = collapsible && !showCompleted
              return (
              <section key={g.key} aria-label={g.label} className="flex flex-col gap-2">
                {collapsible ? (
                  <button
                    type="button"
                    aria-expanded={!folded}
                    onClick={toggleShowCompleted}
                    className="flex items-center gap-2 self-start rounded-full text-[15px] font-medium text-txt-secondary hover:text-ink"
                  >
                    <ChevronDown className={cn('size-4 transition-transform', folded && '-rotate-90')} />
                    {folded ? 'Show completed' : 'Hide completed'}
                    <span className="text-[13px] font-normal text-txt-tertiary">({g.items.length})</span>
                  </button>
                ) : (
                  <h2 className="flex items-center gap-2 text-[15px] font-medium">
                    <span className="size-2 rounded-full" style={{ background: g.color }} />
                    {g.label}
                    <span className="text-[13px] font-normal text-txt-tertiary">{g.items.length}</span>
                  </h2>
                )}
                {!folded && g.items.map((t) => (
                  <TaskRow
                    key={t.id}
                    task={t}
                    today={today}
                    onToggle={(v) => toggle(t, v)}
                    onDelete={() => del(t)}
                    onEdit={() => setDialog({ open: true, initial: t })}
                  />
                ))}
              </section>
              )
            })}
          </div>
        )}
      </Card>
      <aside className="flex min-w-0 flex-col gap-6">
        <WeekProgress />
        <FocusCard />
      </aside>
      <TaskDialog open={dialog.open} initial={dialog.initial} onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))} />
    </div>
  )
}

function TaskRow({
  task,
  today,
  onToggle,
  onDelete,
  onEdit,
}: {
  task: Task
  today: string
  onToggle: (v: boolean) => void
  onDelete: () => void
  onEdit: () => void
}) {
  const { get } = useSubjects()
  const subject = task.subjectId ? get(task.subjectId) : undefined
  const overdue = isOverdue(task, today)
  return (
    <div className="group flex items-center gap-3 rounded-2xl border border-border bg-white px-4 py-3 transition-shadow hover:shadow-card sm:gap-4 sm:px-5">
      <Checkbox checked={task.done} onCheckedChange={(v) => onToggle(v === true)} aria-label={`Mark “${task.title}” as ${task.done ? 'not done' : 'done'}`} />
      <button type="button" onClick={onEdit} className="flex min-w-0 flex-1 flex-col items-start gap-1 text-left">
        <span className={cn('w-full truncate text-[15px] font-medium', task.done && 'text-txt-tertiary line-through')}>{task.title}</span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-txt-secondary">
          {subject && (
            <span className="flex items-center gap-1.5">
              <SubjectDot color={subject.color} /> {subject.name}
            </span>
          )}
          <span className={cn('flex items-center gap-1.5', overdue && 'text-danger')}>
            <CalendarIcon className="size-3.5" /> {dueLabel(task, today)}
          </span>
        </span>
      </button>
      <Badge tone={task.done ? 'neutral' : PRIO_TONE[task.priority]} className="hidden sm:inline-flex">
        {PRIORITY_LABEL[task.priority]}
      </Badge>
      <Button variant="ghost" size="iconSm" aria-label={`Delete “${task.title}”`} onClick={onDelete} className="text-txt-secondary hover:text-danger">
        <Trash2 />
      </Button>
    </div>
  )
}

function QuickAdd() {
  const { upsert } = useData()
  const { subjects, get } = useSubjects()
  const toast = useToast()
  const [title, setTitle] = useState('')
  const [subjectId, setSubjectId] = useState<string>('')
  const [due, setDue] = useState('')
  const [priority, setPriority] = useState<Priority>('medium')
  const dateRef = useRef<HTMLInputElement>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    upsert('tasks', {
      id: uid('t-'),
      title: title.trim(),
      subjectId: subjectId || undefined,
      dueDate: due || undefined,
      priority,
      done: false,
      createdAt: new Date().toISOString(),
    })
    toast({ title: 'Task added', description: title.trim() })
    setTitle('')
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-subtle p-1.5 pl-4 focus-within:border-royal focus-within:bg-white">
      <Plus className="size-[18px] text-txt-secondary" />
      <input
        aria-label="Quick add task"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add a task and press Enter…"
        className="min-w-[160px] flex-1 bg-transparent py-2 text-[15px] placeholder:text-txt-tertiary focus:outline-none"
      />
      <div className="flex flex-wrap items-center gap-1.5">
        <Menu
          label="Quick add subject"
          value={subjectId || 'none'}
          onChange={(v) => setSubjectId(v === 'none' ? '' : v)}
          triggerClassName="border border-border bg-white"
          options={[{ value: 'none', label: 'No subject' }, ...subjects.map((s) => ({ value: s.id, label: s.name, icon: <SubjectDot color={s.color} /> }))]}
          trigger={
            subjectId ? (
              <>
                <SubjectDot color={get(subjectId).color} /> {get(subjectId).name}
              </>
            ) : (
              <>
                <LayoutGrid /> Subject
              </>
            )
          }
        />
        <label className="relative inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-border bg-white px-3 text-[13px] font-medium hover:bg-subtle">
          <CalendarIcon className="size-4" />
          {due ? format(fromISODate(due), 'MMM d') : 'Due date'}
          <input
            ref={dateRef}
            type="date"
            aria-label="Quick add due date"
            value={due}
            onChange={(e) => setDue(e.target.value)}
            onClick={() => dateRef.current?.showPicker?.()}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
        <Menu
          label="Quick add priority"
          value={priority}
          onChange={setPriority}
          align="right"
          triggerClassName="border border-border bg-white"
          options={PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABEL[p] }))}
          trigger={
            <>
              <Flag /> {PRIORITY_LABEL[priority]}
            </>
          }
        />
      </div>
    </form>
  )
}

function Donut({ pct }: { pct: number }) {
  const r = 34
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 88 88" className="size-[88px] shrink-0 -rotate-90" aria-hidden>
      <circle cx="44" cy="44" r={r} fill="none" stroke="#EEF1FD" strokeWidth="10" />
      <circle
        cx="44"
        cy="44"
        r={r}
        fill="none"
        stroke="#1F3FD1"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${(pct / 100) * c} ${c}`}
        className="transition-[stroke-dasharray] duration-500"
      />
    </svg>
  )
}

function WeekProgress() {
  const { data } = useData()
  const { subjects } = useSubjects()
  const ws = toISODate(startOfWeek(new Date(), WEEK_OPTS))
  const we = toISODate(endOfWeek(new Date(), WEEK_OPTS))
  const week = data.tasks.filter((t) => t.dueDate && t.dueDate >= ws && t.dueDate <= we)
  const done = week.filter((t) => t.done).length
  const pct = week.length ? Math.round((done / week.length) * 100) : 0
  const rows = subjects
    .map((s) => {
      const list = data.tasks.filter((t) => t.subjectId === s.id)
      return { s, total: list.length, done: list.filter((t) => t.done).length }
    })
    .filter((r) => r.total > 0)

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-lg font-medium tracking-[-0.2px]">This week</h2>
      <div className="flex items-center gap-5">
        <Donut pct={pct} />
        <div>
          <p className="tabular text-[32px] font-medium leading-[1.15] tracking-[-1px]">{pct}%</p>
          <p className="text-xs text-txt-secondary">
            {done} of {week.length} tasks done
          </p>
        </div>
      </div>
      <p className="text-xs text-txt-secondary">By subject</p>
      {rows.length === 0 ? (
        <p className="text-[13px] text-txt-secondary">Add tasks with a subject to see progress.</p>
      ) : (
        <ul className="flex flex-col gap-3.5">
          {rows.map(({ s, total, done }) => (
            <li key={s.id} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2">
                  <SubjectDot color={s.color} /> {s.name}
                </span>
                <span className="tabular text-txt-secondary">
                  {done}/{total}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full" style={{ background: `${s.color}22` }} role="progressbar" aria-label={s.name} aria-valuenow={done} aria-valuemax={total}>
                <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${(done / total) * 100}%`, background: s.color }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function FocusCard() {
  const { data } = useData()
  const { subjects } = useSubjects()
  const since = toISODate(subDays(new Date(), 30))
  const mins = doneTime(data.sessions, new Date(), { from: since }).bySubject
  const weakest = [...subjects].sort((a, b) => (mins.get(a.id) ?? 0) - (mins.get(b.id) ?? 0))[0]
  if (!weakest) return null
  return (
    <div className="flex flex-col gap-3 rounded-4xl bg-ink p-6 text-white">
      <Target className="size-[22px]" />
      <h2 className="text-lg font-medium tracking-[-0.2px]">Focus suggestion</h2>
      <p className="text-xs leading-relaxed text-ink-muted">
        {weakest.name} is your least practiced subject this month ({Math.round((mins.get(weakest.id) ?? 0) / 60)} h). Block 2 × 45 min
        before Sunday.
      </p>
      <Button asChild size="sm" className="mt-1 w-full">
        <Link to="/calendar?view=week">Schedule sessions</Link>
      </Button>
    </div>
  )
}
