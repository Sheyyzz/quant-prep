import { useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { Check, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/dialog'
import { Input, Textarea } from '@/components/ui/input'
import { Field } from '@/components/ui/label'
import { useToast } from '@/components/ui/toast-context'
import { useData, useTracks } from '@/data/hooks'
import type { ChecklistItem, Milestone, Track } from '@/data/types'
import { isISODate } from '@/lib/dates'
import { formatRule, parseRule, ruleIsValid, type Rule } from '@/lib/milestones'
import { RuleEditor } from './RuleEditor'
import { monthLabel } from '@/lib/roadmap'
import { uid } from '@/lib/utils'

export function MilestoneDialog({
  open,
  initial,
  defaultTrack,
  defaultMonth,
  onOpenChange,
}: {
  open: boolean
  initial?: Milestone
  defaultTrack: Track | 'all'
  /** Month for a new milestone (e.g. the empty month it was added from). */
  defaultMonth?: string
  onOpenChange: (o: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[520px]">
        {open && <MilestoneForm initial={initial} defaultTrack={defaultTrack} defaultMonth={defaultMonth} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}


function MilestoneForm({ initial, defaultTrack, defaultMonth, onDone }: { initial?: Milestone; defaultTrack: Track | 'all'; defaultMonth?: string; onDone: () => void }) {
  const { data, upsert } = useData()
  const { tracks: roadmapTracks } = useTracks()
  const toast = useToast()
  const editing = !!initial
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [month, setMonth] = useState(initial?.month ?? defaultMonth ?? format(new Date(), 'yyyy-MM'))
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? '')
  const [tracks, setTracks] = useState<Track[]>(initial ? initial.tracks : defaultTrack === 'all' ? [] : [defaultTrack])
  const [rule, setRule] = useState<Rule>(() => parseRule(initial?.autoProgress))
  const [taskIds, setTaskIds] = useState<string[]>(initial?.taskIds ?? [])
  const [checklist, setChecklist] = useState<ChecklistItem[]>(initial?.checklist ?? [])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const allTracks = tracks.length === 0

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!title.trim()) errs.title = 'Name the milestone.'
    if (!/^\d{4}-\d{2}$/.test(month)) errs.month = 'Pick a month.'
    if (targetDate && !isISODate(targetDate)) errs.targetDate = 'Invalid date.'
    if (!ruleIsValid(rule)) errs.rule = 'Complete the auto-complete rule.'
    setErrors(errs)
    if (Object.keys(errs).length) return

    const monthChanged = !initial || initial.month !== month
    const order = monthChanged
      ? Math.max(-1, ...data.milestones.filter((m) => m.month === month).map((m) => m.order)) + 1
      : initial.order
    const next: Milestone = {
      id: initial?.id ?? uid('ms-custom-'),
      title: title.trim(),
      description: description.trim() || undefined,
      month,
      tracks,
      order,
      done: initial?.done ?? false,
      doneAt: initial?.doneAt,
      targetDate: targetDate || undefined,
      // 'none' is stored explicitly so a deliberate choice survives normalization.
      autoProgress: formatRule(rule),
      checklist: checklist.filter((c) => c.text.trim()).map((c) => ({ ...c, text: c.text.trim() })),
      taskIds: taskIds.length ? taskIds : undefined,
    }
    if (!next.checklist?.length) next.checklist = undefined
    upsert('milestones', next)
    toast({ title: editing ? 'Milestone updated' : 'Milestone added', description: `${next.title} · ${monthLabel(month)}` })
    onDone()
  }

  return (
    <>
      <DialogHeader
        title={editing ? 'Edit milestone' : 'Add milestone'}
        description={editing ? 'Change the month to move it' : 'It shows up on the roadmap for the selected tracks'}
      />
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Title" htmlFor="m-title" error={errors.title}>
          <Input id="m-title" autoFocus aria-invalid={!!errors.title} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Finish Joshi — Quant Job Interview Q&A" />
        </Field>
        <Field label="Description (optional)" htmlFor="m-desc">
          <Textarea id="m-desc" value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[72px]" />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Month" htmlFor="m-month" error={errors.month}>
            <Input id="m-month" type="month" aria-invalid={!!errors.month} value={month} onChange={(e) => setMonth(e.target.value)} />
          </Field>
          <Field label="Target date (optional)" htmlFor="m-target" error={errors.targetDate}>
            <Input id="m-target" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
          </Field>
        </div>
        <fieldset>
          <legend className="mb-2 text-xs text-txt-secondary">Tracks</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-3">
            <label className="flex items-center gap-2 text-[13px] font-medium">
              <Checkbox checked={allTracks} onCheckedChange={(v) => v === true && setTracks([])} />
              All tracks
            </label>
            {roadmapTracks.map((t) => (
              <label key={t.id} className="flex items-center gap-2 text-[13px]">
                <Checkbox
                  checked={tracks.includes(t.id)}
                  onCheckedChange={(v) => setTracks((xs) => (v === true ? [...xs, t.id] : xs.filter((x) => x !== t.id)))}
                />
                <span aria-hidden className="size-2 rounded-full" style={{ background: t.color }} />
                {t.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-xs text-txt-secondary">Checklist (optional)</legend>
          {checklist.map((c, i) => (
            <div key={c.id} className="flex items-center gap-2">
              <Checkbox
                checked={c.done}
                aria-label={`Step ${i + 1} done`}
                onCheckedChange={(v) => setChecklist((l) => l.map((x) => (x.id === c.id ? { ...x, done: v === true } : x)))}
              />
              <Input
                aria-label={`Step ${i + 1}`}
                value={c.text}
                autoFocus={!c.text}
                placeholder="e.g. Chapter 1"
                onChange={(e) => setChecklist((l) => l.map((x) => (x.id === c.id ? { ...x, text: e.target.value } : x)))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    setChecklist((l) => [...l, { id: uid('ck-'), text: '', done: false }])
                  }
                }}
                className="h-8 flex-1"
              />
              <Button variant="ghost" size="iconSm" aria-label={`Delete step ${i + 1}`} className="text-txt-secondary hover:text-danger" onClick={() => setChecklist((l) => l.filter((x) => x.id !== c.id))}>
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button size="sm" variant="secondary" className="self-start" onClick={() => setChecklist((l) => [...l, { id: uid('ck-'), text: '', done: false }])}>
            <Plus /> Add step
          </Button>
        </fieldset>
        <RuleEditor rule={rule} onChange={setRule} taskIds={taskIds} onTaskIds={setTaskIds} steps={checklist.filter((c) => c.text.trim()).length} />
        {errors.rule && <p className="text-xs text-danger">{errors.rule}</p>}
        <DialogFooter>
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit">
            {editing ? <Check /> : <Plus />} {editing ? 'Save milestone' : 'Add milestone'}
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}
