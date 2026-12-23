import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { differenceInMinutes, format, parse } from 'date-fns'
import { ArrowDown, ArrowUp, Check, Flag, Pencil, Plus, RotateCcw, Trash2, Zap } from 'lucide-react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/dialog'
import { Input, Select, Textarea } from '@/components/ui/input'
import { Field } from '@/components/ui/label'
import { Segmented } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast-context'
import { defaultMilestones } from '@/data/defaults'
import { useData } from '@/data/hooks'
import { sortMilestones } from '@/data/normalize'
import { TRACK_LABEL, TRACKS, type AutoProgress, type Milestone, type Track } from '@/data/types'
import { fromISODate, isISODate } from '@/lib/dates'
import { AUTO_LABEL, autoState } from '@/lib/milestones'
import { cn, uid } from '@/lib/utils'

const FOCUS: Record<Track, { label: string; value: string }[]> = {
  trader: [
    { label: 'Core', value: 'Probability, mental math, market making' },
    { label: 'Books', value: 'Green Book, Heard on the Street, Natenberg' },
    { label: 'Speed', value: 'Zetamac 50+' },
    { label: 'Practice', value: '10 mock interviews' },
  ],
  dev: [
    { label: 'Core', value: 'C++, data structures, systems & networking' },
    { label: 'Books', value: 'Effective Modern C++, CLRS (selected chapters)' },
    { label: 'Practice', value: 'NeetCode 150, low-latency side project' },
    { label: 'Interviews', value: 'Live coding mocks ×5' },
  ],
  researcher: [
    { label: 'Core', value: 'Probability, statistics, ML, stochastic calculus' },
    { label: 'Books', value: 'Green Book, Shreve I, ESL' },
    { label: 'Speed', value: 'Zetamac 50+' },
    { label: 'Practice', value: 'Kaggle notebook + research write-up' },
  ],
  cyber: [
    { label: 'Core', value: 'Web security, networking, Linux, scripting' },
    { label: 'Labs', value: 'PortSwigger Web Security Academy' },
    { label: 'Competitions', value: 'CTFs on CTFtime, write-ups' },
    { label: 'Practice', value: 'NeetCode 150 + mock interviews' },
  ],
}

const monthLabel = (m: string, fmt = 'MMM yyyy') => format(parse(m, 'yyyy-MM', new Date()), fmt)

function tracksLabel(tracks: Track[]) {
  if (!tracks.length || tracks.length === TRACKS.length) return 'All tracks'
  return tracks.map((t) => TRACK_LABEL[t]).join(' / ')
}

/** Renumbers a month's milestones 0..n in the given order. */
function renumber(list: Milestone[]): Milestone[] {
  return list.map((m, i) => ({ ...m, order: i }))
}

export default function RoadmapPage() {
  const { data, upsert, remove, setCollection } = useData()
  const toast = useToast()
  const [track, setTrack] = useState<Track | 'all'>(data.profile.track)
  const [editing, setEditing] = useState(false)
  const [dialog, setDialog] = useState<{ open: boolean; initial?: Milestone }>({ open: false })
  const [deleting, setDeleting] = useState<Milestone | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)

  const all = useMemo(() => sortMilestones(data.milestones), [data.milestones])
  const visible = useMemo(
    () => all.filter((m) => track === 'all' || m.tracks.length === 0 || m.tracks.includes(track)),
    [all, track],
  )
  const done = visible.filter((m) => m.done).length
  const pct = visible.length ? Math.round((done / visible.length) * 100) : 0
  const months = [...new Set(visible.map((m) => m.month))].sort()
  const currentMonth = format(new Date(), 'yyyy-MM')
  const firstOpen = months.find((m) => visible.some((x) => x.month === m && !x.done))
  const span = months.length ? `${monthLabel(months[0], 'MMMM yyyy')} → ${monthLabel(months[months.length - 1], 'MMMM yyyy')}` : 'No milestones'

  const toggle = (m: Milestone, v: boolean) => {
    upsert('milestones', { ...m, done: v, doneAt: v ? new Date().toISOString() : undefined })
    if (v) toast({ title: `Milestone unlocked: ${m.title}`, description: 'Checked on your roadmap', tone: 'milestone' })
  }

  /** Swap with the neighbour in the same month (all tracks, so hidden items keep their place). */
  const move = (m: Milestone, dir: -1 | 1) => {
    const monthList = all.filter((x) => x.month === m.month)
    const i = monthList.findIndex((x) => x.id === m.id)
    const j = i + dir
    if (j < 0 || j >= monthList.length) return
    const reordered = monthList.slice()
    ;[reordered[i], reordered[j]] = [reordered[j], reordered[i]]
    const updated = new Map(renumber(reordered).map((x) => [x.id, x]))
    setCollection(
      'milestones',
      data.milestones.map((x) => updated.get(x.id) ?? x),
    )
  }

  return (
    <div className="grid flex-1 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-5">
        <PageHeader
          title="Roadmap"
          subtitle={`${span} · ${done} of ${visible.length} milestones done`}
          actions={
            <>
              <Segmented
                ariaLabel="Track"
                className="max-w-full overflow-x-auto bg-subtle"
                value={track}
                onChange={setTrack}
                options={[{ value: 'all' as const, label: 'All' }, ...TRACKS.map((t) => ({ value: t, label: TRACK_LABEL[t] }))]}
              />
              <Button variant={editing ? 'primary' : 'secondary'} onClick={() => setEditing((e) => !e)} aria-pressed={editing}>
                {editing ? <Check /> : <Pencil />} {editing ? 'Done' : 'Edit'}
              </Button>
            </>
          }
        />
        {editing && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-callout p-3 pl-4">
            <p className="text-[13px] text-ink">Edit mode — add, edit, reorder or delete milestones.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="ghost" className="text-danger hover:bg-danger-soft" onClick={() => setConfirmReset(true)}>
                <RotateCcw /> Reset to default roadmap
              </Button>
              <Button size="sm" onClick={() => setDialog({ open: true })}>
                <Plus /> Add milestone
              </Button>
            </div>
          </div>
        )}
        <div className="flex items-center gap-4">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-royal-50" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Roadmap progress">
            <div className="h-full rounded-full bg-royal transition-[width] duration-500" style={{ width: `${pct}%` }} />
          </div>
          <span className="tabular text-[15px] font-medium">{pct}%</span>
          <Badge className="hidden sm:inline-flex">Showing: {track === 'all' ? 'all tracks' : `${TRACK_LABEL[track]} track`}</Badge>
        </div>

        {visible.length === 0 ? (
          <EmptyState
            icon={Flag}
            title="No milestones"
            description={data.milestones.length ? 'Nothing for this track yet.' : 'Add a milestone or reset to the default roadmap.'}
            action={
              <Button size="sm" onClick={() => setDialog({ open: true })}>
                <Plus /> Add milestone
              </Button>
            }
          />
        ) : (
          <ol className="relative flex flex-col">
            {months.map((month, i) => {
              const items = visible.filter((m) => m.month === month)
              const monthAll = all.filter((m) => m.month === month)
              const allDone = items.every((m) => m.done)
              const inProgress = !allDone && (month === firstOpen || month === currentMonth)
              const last = i === months.length - 1
              return (
                <li key={month} className="relative pb-6 pl-10 last:pb-0">
                  {!last && <span aria-hidden className={cn('absolute left-[9px] top-6 h-full w-0.5', allDone ? 'bg-royal' : 'bg-border')} />}
                  <span
                    aria-hidden
                    className={cn(
                      'absolute left-0 top-0.5 grid size-5 place-items-center rounded-full border-2 bg-white',
                      allDone ? 'border-royal bg-royal text-white' : inProgress ? 'border-royal' : 'border-[#C9CCDA]',
                    )}
                  >
                    {allDone && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  <h2 className="mb-3 flex items-center gap-3 text-[15px] font-medium">
                    {monthLabel(month)}
                    {inProgress && <Badge>In progress</Badge>}
                  </h2>
                  <div className="flex flex-col border-t border-border">
                    {items.map((m) => {
                      const idx = monthAll.findIndex((x) => x.id === m.id)
                      return (
                        <MilestoneRow
                          key={m.id}
                          m={m}
                          editing={editing}
                          canUp={idx > 0}
                          canDown={idx < monthAll.length - 1}
                          onToggle={(v) => toggle(m, v)}
                          onUp={() => move(m, -1)}
                          onDown={() => move(m, 1)}
                          onEdit={() => setDialog({ open: true, initial: m })}
                          onDelete={() => setDeleting(m)}
                        />
                      )
                    })}
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </div>
      <aside className="flex min-w-0 flex-col gap-6">
        <Countdown target={data.profile.targetDate} />
        <section className="flex flex-col gap-4 rounded-lg bg-subtle p-5">
          <h2 className="text-[15px] font-semibold">{TRACK_LABEL[track === 'all' ? data.profile.track : track]} track focus</h2>
          {FOCUS[track === 'all' ? data.profile.track : track].map((f) => (
            <div key={f.label}>
              <p className="text-xs text-txt-secondary">{f.label}</p>
              <p className="text-[13px] font-medium">{f.value}</p>
            </div>
          ))}
          <Button variant="secondary" onClick={() => setDialog({ open: true })}>
            <Plus /> Add custom milestone
          </Button>
        </section>
      </aside>
      <MilestoneDialog
        open={dialog.open}
        initial={dialog.initial}
        defaultTrack={track}
        onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this milestone?"
        description={deleting ? `“${deleting.title}” (${monthLabel(deleting.month)}) will be removed from your roadmap.` : undefined}
        confirmLabel="Delete milestone"
        onConfirm={() => {
          if (!deleting) return
          const m = deleting
          remove('milestones', m.id)
          toast({ title: 'Milestone deleted', tone: 'error', action: { label: 'Undo', onClick: () => upsert('milestones', m) } })
        }}
      />
      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset to the default roadmap?"
        description="Your custom milestones, edits, order and checks are replaced by the default January → July 2027 list."
        confirmLabel="Reset roadmap"
        onConfirm={() => {
          const previous = data.milestones
          setCollection('milestones', defaultMilestones())
          toast({ title: 'Roadmap reset', action: { label: 'Undo', onClick: () => setCollection('milestones', previous) } })
        }}
      />
    </div>
  )
}

function MilestoneRow({
  m,
  editing,
  canUp,
  canDown,
  onToggle,
  onUp,
  onDown,
  onEdit,
  onDelete,
}: {
  m: Milestone
  editing: boolean
  canUp: boolean
  canDown: boolean
  onToggle: (v: boolean) => void
  onUp: () => void
  onDown: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const { data } = useData()
  const auto = autoState(m.autoProgress, data)
  return (
    <div
      className={cn(
        'flex items-center gap-3 border-b border-border px-2 py-2 transition-colors hover:bg-subtle sm:gap-4',
        m.done && 'text-txt-secondary',
      )}
    >
      <Checkbox checked={m.done} onCheckedChange={(v) => onToggle(v === true)} aria-label={`Mark “${m.title}” as ${m.done ? 'not done' : 'done'}`} />
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm font-medium', m.done && 'text-txt-tertiary line-through')}>{m.title}</p>
        {m.description && <p className="text-xs text-txt-secondary">{m.description}</p>}
        {auto && !m.done && (
          <div className="mt-2 flex items-center gap-2" title={AUTO_LABEL[m.autoProgress ?? 'none']}>
            <Zap className="size-3.5 shrink-0 text-royal" aria-hidden />
            <div className="h-1.5 w-full max-w-[200px] overflow-hidden rounded-full bg-callout">
              <div className="h-full rounded-full bg-royal" style={{ width: `${auto.ratio * 100}%` }} />
            </div>
            <span className="tabular whitespace-nowrap text-xs text-txt-secondary">{auto.label}</span>
          </div>
        )}
      </div>
      {m.targetDate && !m.done && (
        <span className="hidden shrink-0 text-xs text-txt-secondary md:inline">by {format(fromISODate(m.targetDate), 'MMM d')}</span>
      )}
      <span className="hidden shrink-0 text-[11px] font-medium uppercase tracking-[0.08em] text-txt-secondary sm:inline">{tracksLabel(m.tracks)}</span>
      {!editing && (m.done ? <Badge tone="success">Done</Badge> : <Badge tone="neutral">{monthLabel(m.month, 'MMM')}</Badge>)}
      {editing && (
        <div className="flex shrink-0 items-center">
          <Button variant="ghost" size="iconSm" aria-label={`Move “${m.title}” up`} disabled={!canUp} onClick={onUp}>
            <ArrowUp />
          </Button>
          <Button variant="ghost" size="iconSm" aria-label={`Move “${m.title}” down`} disabled={!canDown} onClick={onDown}>
            <ArrowDown />
          </Button>
          <Button variant="ghost" size="iconSm" aria-label={`Edit “${m.title}”`} onClick={onEdit}>
            <Pencil />
          </Button>
          <Button variant="ghost" size="iconSm" aria-label={`Delete “${m.title}”`} className="text-txt-secondary hover:text-danger" onClick={onDelete}>
            <Trash2 />
          </Button>
        </div>
      )}
    </div>
  )
}

function Countdown({ target }: { target: string }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(t)
  }, [])
  const total = Math.max(0, differenceInMinutes(fromISODate(target), now))
  const days = Math.floor(total / 1440)
  const hours = Math.floor((total % 1440) / 60)
  const mins = total % 60
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-5">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold">
        <Flag className="size-4" /> Applications open
      </h2>
      <div className="grid grid-cols-3 gap-2" role="timer" aria-label={`${days} days, ${hours} hours, ${mins} minutes left`}>
        {[
          [days, 'days'],
          [hours, 'hours'],
          [mins, 'min'],
        ].map(([v, l]) => (
          <div key={l} className="rounded-md bg-subtle py-3 text-center">
            <p className="tabular text-[28px] font-semibold leading-none">{String(v).padStart(2, '0')}</p>
            <p className="mt-1.5 text-xs text-txt-secondary">{l}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-txt-secondary">Target: {format(fromISODate(target), 'MMMM d, yyyy')} · summer internships</p>
    </div>
  )
}

function MilestoneDialog({
  open,
  initial,
  defaultTrack,
  onOpenChange,
}: {
  open: boolean
  initial?: Milestone
  defaultTrack: Track | 'all'
  onOpenChange: (o: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[520px]">
        {open && <MilestoneForm initial={initial} defaultTrack={defaultTrack} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

const AUTO_OPTIONS: AutoProgress[] = ['none', 'zetamac:35', 'zetamac:50', 'neetcode:50', 'neetcode:150', 'book:green-book']

function MilestoneForm({ initial, defaultTrack, onDone }: { initial?: Milestone; defaultTrack: Track | 'all'; onDone: () => void }) {
  const { data, upsert } = useData()
  const toast = useToast()
  const editing = !!initial
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [month, setMonth] = useState(initial?.month ?? '2027-01')
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? '')
  const [tracks, setTracks] = useState<Track[]>(initial ? initial.tracks : defaultTrack === 'all' ? [] : [defaultTrack])
  const [auto, setAuto] = useState<AutoProgress>(initial?.autoProgress ?? 'none')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const allTracks = tracks.length === 0

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!title.trim()) errs.title = 'Name the milestone.'
    if (!/^\d{4}-\d{2}$/.test(month)) errs.month = 'Pick a month.'
    if (targetDate && !isISODate(targetDate)) errs.targetDate = 'Invalid date.'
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
      autoProgress: auto,
    }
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
            {TRACKS.map((t) => (
              <label key={t} className="flex items-center gap-2 text-[13px]">
                <Checkbox
                  checked={tracks.includes(t)}
                  onCheckedChange={(v) => setTracks((xs) => (v === true ? [...xs, t] : xs.filter((x) => x !== t)))}
                />
                {TRACK_LABEL[t]}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Auto-complete" htmlFor="m-auto">
          <Select id="m-auto" value={auto} onChange={(e) => setAuto(e.target.value as AutoProgress)}>
            {(AUTO_OPTIONS.includes(auto) ? AUTO_OPTIONS : [...AUTO_OPTIONS, auto]).map((a) => (
              <option key={a} value={a}>
                {AUTO_LABEL[a] ?? a}
              </option>
            ))}
          </Select>
        </Field>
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
