import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { differenceInMinutes, format, parse } from 'date-fns'
import { Check, Flag, Plus, Trash2 } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/dialog'
import { Input, Select, Textarea } from '@/components/ui/input'
import { Field } from '@/components/ui/label'
import { Segmented } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast-context'
import { useData } from '@/data/hooks'
import { TRACK_LABEL, TRACKS, type Milestone, type Track } from '@/data/types'
import { fromISODate } from '@/lib/dates'
import { cn, uid } from '@/lib/utils'

const ROADMAP_MONTHS = ['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06', '2027-07']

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
  return tracks.map((t) => TRACK_LABEL[t]).join(' · ')
}

export default function RoadmapPage() {
  const { data, upsert, remove } = useData()
  const toast = useToast()
  const [track, setTrack] = useState<Track | 'all'>(data.profile.track)
  const [adding, setAdding] = useState(false)

  const visible = useMemo(
    () => data.milestones.filter((m) => track === 'all' || m.tracks.length === 0 || m.tracks.includes(track)),
    [data.milestones, track],
  )
  const done = visible.filter((m) => m.done).length
  const pct = visible.length ? Math.round((done / visible.length) * 100) : 0
  const months = [...new Set([...ROADMAP_MONTHS, ...visible.map((m) => m.month)])].sort()
  const currentMonth = format(new Date(), 'yyyy-MM')
  const firstOpen = months.find((m) => visible.some((x) => x.month === m && !x.done))

  const toggle = (m: Milestone, v: boolean) => {
    upsert('milestones', { ...m, done: v, doneAt: v ? new Date().toISOString() : undefined })
    if (v) toast({ title: `Milestone unlocked: ${m.title}`, description: 'Checked on your roadmap', tone: 'milestone' })
  }

  return (
    <div className="grid flex-1 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="flex min-w-0 flex-col gap-5">
        <PageHeader
          title="Roadmap"
          subtitle={`January → July 2027 · ${done} of ${visible.length} milestones done`}
          actions={
            <Segmented
              ariaLabel="Track"
              className="max-w-full overflow-x-auto bg-subtle"
              value={track}
              onChange={setTrack}
              options={[{ value: 'all' as const, label: 'All' }, ...TRACKS.map((t) => ({ value: t, label: TRACK_LABEL[t] }))]}
            />
          }
        />
        <div className="flex items-center gap-4">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-royal-50" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Roadmap progress">
            <div className="h-full rounded-full bg-royal transition-[width] duration-500" style={{ width: `${pct}%` }} />
          </div>
          <span className="tabular text-[15px] font-medium">{pct}%</span>
          <Badge className="hidden sm:inline-flex">Showing: {track === 'all' ? 'all tracks' : `${TRACK_LABEL[track]} track`}</Badge>
        </div>

        {visible.length === 0 ? (
          <EmptyState icon={Flag} title="No milestones" description="Add a custom milestone to start planning." />
        ) : (
          <ol className="relative flex flex-col">
            {months.map((month, i) => {
              const items = visible.filter((m) => m.month === month)
              const allDone = items.length > 0 && items.every((m) => m.done)
              const inProgress = !allDone && (month === firstOpen || month === currentMonth)
              const last = i === months.length - 1
              return (
                <li key={month} className="relative pb-6 pl-10 last:pb-0">
                  {!last && (
                    <span
                      aria-hidden
                      className={cn('absolute left-[9px] top-6 h-full w-0.5', allDone ? 'bg-royal' : 'bg-border')}
                    />
                  )}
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
                  {items.length === 0 ? (
                    <p className="text-[13px] text-txt-tertiary">No milestones for this track.</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {items.map((m) => (
                        <div
                          key={m.id}
                          className={cn(
                            'flex items-center gap-4 rounded-2xl border px-4 py-3.5 transition-colors sm:px-5',
                            m.done ? 'border-royal-200 bg-royal-50' : 'border-border bg-white',
                          )}
                        >
                          <Checkbox checked={m.done} onCheckedChange={(v) => toggle(m, v === true)} aria-label={`Mark “${m.title}” as ${m.done ? 'not done' : 'done'}`} />
                          <div className="min-w-0 flex-1">
                            <p className="text-[15px] font-medium">{m.title}</p>
                            {m.description && <p className="text-xs text-txt-secondary">{m.description}</p>}
                          </div>
                          <span className="hidden shrink-0 text-xs text-royal sm:inline">{tracksLabel(m.tracks)}</span>
                          {m.done ? <Badge tone="success">Done</Badge> : <Badge tone="neutral">{monthLabel(m.month, 'MMM')}</Badge>}
                          {m.id.startsWith('ms-custom') && (
                            <Button
                              variant="ghost"
                              size="iconSm"
                              aria-label={`Delete “${m.title}”`}
                              className="text-txt-secondary hover:text-danger"
                              onClick={() => {
                                remove('milestones', m.id)
                                toast({ title: 'Milestone removed', tone: 'error', action: { label: 'Undo', onClick: () => upsert('milestones', m) } })
                              }}
                            >
                              <Trash2 />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        )}
      </Card>
      <aside className="flex min-w-0 flex-col gap-6">
        <Countdown target={data.profile.targetDate} />
        <Card className="flex flex-col gap-4">
          <h2 className="text-lg font-medium tracking-[-0.2px]">{TRACK_LABEL[track === 'all' ? data.profile.track : track]} track focus</h2>
          {FOCUS[track === 'all' ? data.profile.track : track].map((f) => (
            <div key={f.label}>
              <p className="text-xs text-txt-secondary">{f.label}</p>
              <p className="text-[13px] font-medium">{f.value}</p>
            </div>
          ))}
          <Button variant="secondary" onClick={() => setAdding(true)}>
            <Plus /> Add custom milestone
          </Button>
        </Card>
      </aside>
      <MilestoneDialog open={adding} onOpenChange={setAdding} defaultTrack={track} />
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
    <div className="flex flex-col gap-4 rounded-4xl bg-ink p-6 text-white">
      <Flag className="size-[22px]" />
      <h2 className="text-2xl font-medium tracking-[-0.5px]">Applications open</h2>
      <div className="grid grid-cols-3 gap-2" role="timer" aria-label={`${days} days, ${hours} hours, ${mins} minutes left`}>
        {[
          [days, 'days'],
          [hours, 'hours'],
          [mins, 'min'],
        ].map(([v, l]) => (
          <div key={l} className="rounded-2xl bg-ink-soft py-3 text-center">
            <p className="tabular text-[28px] font-medium leading-none">{String(v).padStart(2, '0')}</p>
            <p className="mt-1.5 text-xs text-ink-muted">{l}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-ink-muted">Target: {format(fromISODate(target), 'MMMM d, yyyy')} · summer internships</p>
    </div>
  )
}

function MilestoneDialog({ open, onOpenChange, defaultTrack }: { open: boolean; onOpenChange: (o: boolean) => void; defaultTrack: Track | 'all' }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[480px]">
        {open && <MilestoneForm defaultTrack={defaultTrack} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function MilestoneForm({ defaultTrack, onDone }: { defaultTrack: Track | 'all'; onDone: () => void }) {
  const { upsert } = useData()
  const toast = useToast()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [month, setMonth] = useState(() => {
    const m = format(new Date(), 'yyyy-MM')
    return ROADMAP_MONTHS.includes(m) ? m : ROADMAP_MONTHS[0]
  })
  const [tracks, setTracks] = useState<Track[]>(defaultTrack === 'all' ? [] : [defaultTrack])
  const [error, setError] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return setError('Name the milestone.')
    upsert('milestones', { id: uid('ms-custom-'), title: title.trim(), description: description.trim() || undefined, month, tracks, done: false })
    toast({ title: 'Milestone added', description: `${title.trim()} · ${monthLabel(month)}` })
    onDone()
  }

  return (
    <>
      <DialogHeader title="Add custom milestone" description="It shows up on the roadmap for the selected tracks" />
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Title" htmlFor="m-title" error={error}>
          <Input id="m-title" autoFocus aria-invalid={!!error} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Finish Joshi — Quant Job Interview Q&A" />
        </Field>
        <Field label="Description (optional)" htmlFor="m-desc">
          <Textarea id="m-desc" value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[72px]" />
        </Field>
        <Field label="Month" htmlFor="m-month">
          <Select id="m-month" value={month} onChange={(e) => setMonth(e.target.value)}>
            {ROADMAP_MONTHS.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m, 'MMMM yyyy')}
              </option>
            ))}
          </Select>
        </Field>
        <fieldset>
          <legend className="mb-2 text-xs text-txt-secondary">Tracks (none = all tracks)</legend>
          <div className="flex flex-wrap gap-4">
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
        <DialogFooter>
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit">
            <Plus /> Add milestone
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}
