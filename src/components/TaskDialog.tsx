import { useState, type FormEvent } from 'react'
import { Plus, Check } from 'lucide-react'
import { useData, useSubjects } from '@/data/hooks'
import { PRIORITIES, PRIORITY_LABEL, type Priority, type Task } from '@/data/types'
import { todayISO } from '@/lib/dates'
import { uid } from '@/lib/utils'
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
  const [error, setError] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return setError('Describe the task.')
    const task: Task = {
      id: initial?.id ?? uid('t-'),
      title: title.trim(),
      subjectId,
      dueDate: dueDate || undefined,
      priority,
      done: initial?.done ?? false,
      createdAt: initial?.createdAt ?? new Date().toISOString(),
      completedAt: initial?.completedAt,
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
