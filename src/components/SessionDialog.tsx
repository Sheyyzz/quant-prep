import { useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { Check, Trash2 } from 'lucide-react'
import { useData, useSubjects } from '@/data/hooks'
import type { Session } from '@/data/types'
import { formatTimeRange, fromISODate, hhmmFromMinutes, isHHmm, isISODate, minutesOf, todayISO } from '@/lib/dates'
import { uid } from '@/lib/utils'
import { ConfirmDialog } from './ConfirmDialog'
import { SubjectChip } from './SubjectChip'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from './ui/dialog'
import { Checkbox } from './ui/checkbox'
import { Input, Textarea } from './ui/input'
import { Field } from './ui/label'
import { useToast } from './ui/toast-context'

export type SessionDraft = Partial<Session>

export function SessionDialog({
  open,
  onOpenChange,
  initial,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** With an `id` → edit mode. */
  initial?: SessionDraft
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* Remount the form each time it opens so it starts from `initial`. */}
        {open && <SessionForm initial={initial} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function SessionForm({ initial, onDone }: { initial?: SessionDraft; onDone: () => void }) {
  const { data, upsert, remove } = useData()
  const { subjects } = useSubjects()
  const toast = useToast()
  const editing = !!initial?.id
  const [title, setTitle] = useState(initial?.title ?? '')
  const [subjectId, setSubjectId] = useState(initial?.subjectId ?? subjects[0]?.id ?? '')
  const [date, setDate] = useState(initial?.date ?? todayISO())
  const [start, setStart] = useState(initial?.start ?? '10:00')
  const [end, setEnd] = useState(initial?.end ?? hhmmFromMinutes(minutesOf(initial?.start ?? '10:00') + 90))
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [skipped, setSkipped] = useState(initial?.skipped ?? false)
  // A deleted task leaves its sessions unlinked.
  const [taskId, setTaskId] = useState(initial?.taskId && data.tasks.some((t) => t.id === initial.taskId) ? initial.taskId : '')
  const tasks = data.tasks.filter((t) => !t.done || t.id === taskId)
  const pickTask = (id: string) => {
    const prev = data.tasks.find((t) => t.id === taskId)
    const t = data.tasks.find((x) => x.id === id)
    setTaskId(id)
    if (!t) return
    if (!title.trim() || title === prev?.title) setTitle(t.title)
    if (t.subjectId && subjects.some((s) => s.id === t.subjectId)) setSubjectId(t.subjectId)
  }
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [confirmDelete, setConfirmDelete] = useState(false)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!title.trim()) errs.title = 'Give the session a title.'
    if (!isISODate(date)) errs.date = 'Pick a date.'
    if (!isHHmm(start)) errs.start = 'Invalid time.'
    if (!isHHmm(end)) errs.end = 'Invalid time.'
    else if (isHHmm(start) && minutesOf(end) <= minutesOf(start)) errs.end = 'End must be after start.'
    if (!subjectId) errs.subject = 'Choose a subject.'
    setErrors(errs)
    if (Object.keys(errs).length) return

    const session: Session = {
      id: initial?.id ?? uid('s-'),
      title: title.trim(),
      subjectId,
      date,
      start,
      end,
      notes: notes.trim() || undefined,
      taskId: taskId || undefined,
      source: initial?.source,
      skipped: skipped || undefined,
    }
    upsert('sessions', session)
    toast({
      title: editing ? 'Session updated' : 'Session saved',
      description: `${format(fromISODate(date), 'EEE, MMM d')} · ${formatTimeRange(start, end)}`,
      action: editing
        ? undefined
        : { label: 'Undo', onClick: () => remove('sessions', session.id) },
    })
    onDone()
  }

  return (
    <>
      <DialogHeader
        title={editing ? 'Edit session' : 'New session'}
        description={editing ? 'Update or remove this study block' : 'Plan a study block in your calendar'}
      />
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <Field label="Task (optional)" htmlFor="s-task">
          <select
            id="s-task"
            value={taskId}
            onChange={(e) => pickTask(e.target.value)}
            className="h-12 w-full rounded-2xl border border-border bg-subtle px-4 text-[15px] text-ink focus:border-royal focus:bg-white focus:outline-none focus:ring-2 focus:ring-royal/15"
          >
            <option value="">No task — free study block</option>
            {tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
                {t.done ? ' (done)' : t.dueDate ? ` · due ${format(fromISODate(t.dueDate), 'MMM d')}` : ''}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Title" htmlFor="s-title" error={errors.title}>
          <Input
            id="s-title"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Green Book ch. 5 — Brainteasers"
            aria-invalid={!!errors.title}
          />
        </Field>
        <Field label="Subject" error={errors.subject}>
          <div className="flex flex-wrap gap-2">
            {subjects.map((s) => (
              <SubjectChip key={s.id} subject={s} selected={s.id === subjectId} onClick={() => setSubjectId(s.id)} />
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1.3fr_1fr_1fr]">
          <Field label="Date" htmlFor="s-date" error={errors.date} className="col-span-2 sm:col-span-1">
            <Input id="s-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Start" htmlFor="s-start" error={errors.start}>
            <Input id="s-start" type="time" step={300} value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="End" htmlFor="s-end" error={errors.end}>
            <Input id="s-end" aria-invalid={!!errors.end} type="time" step={300} value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        <Field label="Notes" htmlFor="s-notes">
          <Textarea id="s-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Problems 5.1 – 5.20, time-box 4 min each" />
        </Field>
        {editing && (
          <label className="flex items-center gap-3 text-xs text-txt-secondary">
            <Checkbox checked={skipped} onCheckedChange={(v) => setSkipped(v === true)} />
            Didn't do it — leave it out of my study time
          </label>
        )}
        <DialogFooter className={editing ? 'justify-between' : undefined}>
          {editing && (
            <Button variant="danger" onClick={() => setConfirmDelete(true)} className="mr-auto">
              <Trash2 /> Delete
            </Button>
          )}
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onDone}>
              Cancel
            </Button>
            <Button type="submit">
              <Check /> {editing ? 'Save changes' : 'Save session'}
            </Button>
          </div>
        </DialogFooter>
      </form>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this session?"
        description={`“${initial?.title ?? ''}” will be removed from your calendar. This can’t be undone.`}
        confirmLabel="Delete session"
        onConfirm={() => {
          if (initial?.id) remove('sessions', initial.id)
          toast({ title: 'Session deleted', tone: 'error' })
          onDone()
        }}
      />
    </>
  )
}
