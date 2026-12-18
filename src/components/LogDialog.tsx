import { useState, type FormEvent } from 'react'
import { Check } from 'lucide-react'
import { useData, useSubjects } from '@/data/hooks'
import type { LogEntry } from '@/data/types'
import { formatMinutes, isISODate, todayISO } from '@/lib/dates'
import { uid } from '@/lib/utils'
import { DurationSelect } from './LogFields'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from './ui/dialog'
import { Input, Select } from './ui/input'
import { Field } from './ui/label'
import { useToast } from './ui/toast-context'

/** Create (no `entry.id`) or edit a journal entry. */
export function LogDialog({
  open,
  entry,
  onOpenChange,
}: {
  open: boolean
  entry?: Partial<LogEntry>
  onOpenChange: (o: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[480px]">{open && <LogForm entry={entry} onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  )
}

function LogForm({ entry, onDone }: { entry?: Partial<LogEntry>; onDone: () => void }) {
  const { upsert } = useData()
  const { subjects, get } = useSubjects()
  const toast = useToast()
  const editing = !!entry?.id
  const [date, setDate] = useState(entry?.date ?? todayISO())
  const [minutes, setMinutes] = useState(entry?.minutes ?? 60)
  const [subjectId, setSubjectId] = useState(entry?.subjectId ?? subjects[0]?.id ?? '')
  const [note, setNote] = useState(entry?.note ?? '')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!isISODate(date) || !subjectId) return
    upsert('logs', { ...entry, id: entry?.id ?? uid('l-'), date, minutes, subjectId, note: note.trim() || undefined })
    toast({ title: editing ? 'Entry updated' : 'Session logged', description: `${formatMinutes(minutes)} · ${get(subjectId).name}` })
    onDone()
  }

  return (
    <>
      <DialogHeader
        title={editing ? 'Edit entry' : 'Log study time'}
        description={editing ? 'Changes update your hours and charts' : 'Add a study session to the journal'}
      />
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" htmlFor="log-date">
            <Input id="log-date" type="date" value={date} max={editing ? undefined : todayISO()} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Duration" htmlFor="log-dur">
            <DurationSelect id="log-dur" value={minutes} onChange={setMinutes} />
          </Field>
        </div>
        <Field label="Subject" htmlFor="log-sub">
          <Select id="log-sub" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Note (optional)" htmlFor="log-note">
          <Input id="log-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you work on?" autoFocus={!editing} />
        </Field>
        <DialogFooter>
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit">
            <Check /> {editing ? 'Save' : 'Log session'}
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}
