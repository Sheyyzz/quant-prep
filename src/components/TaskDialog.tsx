import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { Plus, Check } from 'lucide-react'
import { useData, useSubjects } from '@/data/hooks'
import { PRIORITIES, PRIORITY_LABEL, type Priority, type Task } from '@/data/types'
import { formatMinutes, formatTimeRange, fromISODate, todayISO } from '@/lib/dates'
import { countedMinutes, durationInput, parseDuration, plannedMinutes, sessionState } from '@/lib/time'
import { cn, uid } from '@/lib/utils'
import { Badge } from './ui/badge'
import { SubjectChip } from './SubjectChip'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from './ui/dialog'
import { Input } from './ui/input'
import { Field } from './ui/label'
import { Segmented } from './ui/tabs'
import { useToast } from './ui/toast-context'

export function TaskDialog({
  open,
  onOpenChange,
  initial,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  initial?: Partial<Task>
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[520px]">
        {open && <TaskForm initial={initial} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function TaskForm({ initial, onDone }: { initial?: Partial<Task>; onDone: () => void }) {
  const { upsert } = useData()
  const { subjects } = useSubjects()
  const toast = useToast()
  const editing = !!initial?.id
  const [title, setTitle] = useState(initial?.title ?? '')
  const [subjectId, setSubjectId] = useState<string | undefined>(initial?.subjectId ?? subjects[0]?.id)
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? todayISO())
  const [priority, setPriority] = useState<Priority>(initial?.priority ?? 'medium')
  const [estimate, setEstimate] = useState(durationInput(initial?.estimateMin))
  const [error, setError] = useState('')
  const [estimateError, setEstimateError] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return setError('Describe the task.')
    const estimateMin = parseDuration(estimate)
    if (estimate.trim() && !estimateMin) return setEstimateError('Use a duration like 3h, 1h30 or 45m.')
    const task: Task = {
      id: initial?.id ?? uid('t-'),
      title: title.trim(),
      subjectId,
      dueDate: dueDate || undefined,
      priority,
      done: initial?.done ?? false,
      createdAt: initial?.createdAt ?? new Date().toISOString(),
      completedAt: initial?.completedAt,
      estimateMin,
    }
    upsert('tasks', task)
    toast({ title: editing ? 'Task updated' : 'Task added', description: task.title })
    onDone()
  }

  return (
    <>
      <DialogHeader title={editing ? 'Edit task' : 'New task'} />
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <Field label="Task" htmlFor="t-title" error={error}>
          <Input
            id="t-title"
            autoFocus
            value={title}
            aria-invalid={!!error}
            onChange={(e) => {
              setTitle(e.target.value)
              setError('')
            }}
            placeholder="Implement a limit order book in C++"
          />
        </Field>
        <Field label="Subject">
          <div className="flex flex-wrap gap-2">
            {subjects.map((s) => (
              <SubjectChip
                key={s.id}
                size="sm"
                subject={s}
                selected={s.id === subjectId}
                onClick={() => setSubjectId(s.id === subjectId ? undefined : s.id)}
              />
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Due date" htmlFor="t-due">
            <Input id="t-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
          <Field label="Priority">
            <Segmented
              ariaLabel="Priority"
              className="h-12 w-full justify-between bg-subtle [&>button]:flex-1"
              value={priority}
              onChange={setPriority}
              options={[...PRIORITIES].reverse().map((p) => ({ value: p, label: PRIORITY_LABEL[p] }))}
            />
          </Field>
        </div>
        <Field label="Estimate (optional)" htmlFor="t-estimate" error={estimateError}>
          <Input
            id="t-estimate"
            value={estimate}
            aria-invalid={!!estimateError}
            onChange={(e) => {
              setEstimate(e.target.value)
              setEstimateError('')
            }}
            placeholder="e.g. 3h or 1h30 — compared with the time of its sessions"
          />
        </Field>
        {editing && initial?.id && <TaskSessions taskId={initial.id} onNavigate={onDone} />}
        <DialogFooter>
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit">
            {editing ? <Check /> : <Plus />} {editing ? 'Save task' : 'Add task'}
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}

/** Sessions linked to a task, newest first, with the time each one counts. */
function TaskSessions({ taskId, onNavigate }: { taskId: string; onNavigate: () => void }) {
  const { data } = useData()
  const now = new Date()
  const list = data.sessions.filter((s) => s.taskId === taskId).sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start))
  const total = list.reduce((n, s) => n + countedMinutes(s, now), 0)
  return (
    <section aria-label="Sessions for this task" className="flex flex-col gap-2">
      <p className="flex items-baseline justify-between text-[13px] font-medium">
        Sessions
        <span className="text-xs font-normal text-txt-secondary">{list.length ? `${formatMinutes(total)} done` : ''}</span>
      </p>
      {list.length === 0 ? (
        <p className="rounded-2xl bg-subtle px-4 py-3 text-xs text-txt-secondary">No session yet — use Plan or Start now, or link one from the calendar.</p>
      ) : (
        <ul className="flex max-h-48 flex-col overflow-y-auto rounded-2xl border border-border scrollbar-thin">
          {list.map((s) => {
            const state = sessionState(s, now)
            return (
              <li key={s.id} className="border-b border-border last:border-b-0">
                <Link to={`/calendar?date=${s.date}`} onClick={onNavigate} className="flex items-center gap-3 px-4 py-2.5 text-xs hover:bg-subtle">
                  <span className={cn('w-24 shrink-0 font-medium', state === 'skipped' && 'text-txt-tertiary line-through')}>
                    {format(fromISODate(s.date), 'EEE, MMM d')}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-txt-secondary">{formatTimeRange(s.start, s.end)}</span>
                  {state === 'done' && <Badge tone="success">{formatMinutes(countedMinutes(s, now))}</Badge>}
                  {state === 'current' && <Badge tone="accent">Now</Badge>}
                  {state === 'planned' && <Badge tone="neutral">Planned · {formatMinutes(plannedMinutes(s))}</Badge>}
                  {state === 'skipped' && <Badge tone="neutral">Skipped</Badge>}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
