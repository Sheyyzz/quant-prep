import { useEffect, useMemo, useState, type DragEvent } from 'react'
import { format } from 'date-fns'
import { ArrowDown, ArrowUp, CalendarPlus, Check, Copy, Flag, GripVertical, Pencil, Plus, RotateCcw, Tags, Trash2, Zap } from 'lucide-react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { Countdowns } from '@/components/roadmap/Countdowns'
import { FocusPanel } from '@/components/roadmap/FocusPanel'
import { MilestoneDialog } from '@/components/roadmap/MilestoneDialog'
import { TracksDialog } from '@/components/roadmap/TracksDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast-context'
import { defaultMilestones } from '@/data/defaults'
import { useData, useTracks } from '@/data/hooks'
import { sortMilestones } from '@/data/normalize'
import type { Milestone, Track } from '@/data/types'
import { fromISODate } from '@/lib/dates'
import { AUTO_LABEL, autoState } from '@/lib/milestones'
import { duplicateMilestone, monthLabel, monthSpanProgress, placeMilestone } from '@/lib/roadmap'
import { cn } from '@/lib/utils'

const MILESTONE_MIME = 'application/x-quant-prep-milestone'

function TracksLabel({ ids }: { ids: Track[] }) {
  const { tracks, get } = useTracks()
  if (!ids.length || tracks.every((t) => ids.includes(t.id))) return <>All tracks</>
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
      {ids.map((id) => {
        const t = get(id)
        return (
          <span key={id} className="inline-flex items-center gap-1">
            <span aria-hidden className="size-1.5 rounded-full" style={{ background: t.color }} />
            {t.label}
          </span>
        )
      })}
    </span>
  )
}

/** Re-renders every 10 minutes (month lines, current month). */
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 10 * 60_000)
    return () => window.clearInterval(t)
  }, [])
  return now
}

/** Where a dragged milestone would land: a month, before a given milestone or at the end. */
type DropTarget = { month: string; beforeId?: string }

export default function RoadmapPage() {
  const { data, upsert, remove, setCollection, setRoadmap } = useData()
  const { tracks, byId: trackById, get: getTrack } = useTracks()
  const toast = useToast()
  const [trackPick, setTrack] = useState<Track | 'all'>(data.profile.track)
  // A deleted track falls back to “All”.
  const track: Track | 'all' = trackPick !== 'all' && trackById.has(trackPick) ? trackPick : 'all'
  const [tracksOpen, setTracksOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [dialog, setDialog] = useState<{ open: boolean; initial?: Milestone; month?: string }>({ open: false })
  const [deleting, setDeleting] = useState<Milestone | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [newMonth, setNewMonth] = useState<string | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [drop, setDrop] = useState<DropTarget | null>(null)

  const all = useMemo(() => sortMilestones(data.milestones), [data.milestones])
  const visible = useMemo(() => all.filter((m) => track === 'all' || m.tracks.length === 0 || m.tracks.includes(track)), [all, track])
  const focusTrack = track === 'all' ? (trackById.has(data.profile.track) ? data.profile.track : (tracks[0]?.id ?? '')) : track
  const done = visible.filter((m) => m.done).length
  const pct = visible.length ? Math.round((done / visible.length) * 100) : 0
  // Months with a visible milestone, plus the months kept on purpose (empty ones included).
  const months = [...new Set([...visible.map((m) => m.month), ...data.roadmap.months])].sort()
  const now = useNow()
  const currentMonth = format(now, 'yyyy-MM')
  const firstOpen = months.find((m) => visible.some((x) => x.month === m && !x.done))
  const span = months.length ? `${monthLabel(months[0], 'MMMM yyyy')} → ${monthLabel(months[months.length - 1], 'MMMM yyyy')}` : 'No milestones'

  const toggle = (m: Milestone, v: boolean) => {
    upsert('milestones', { ...m, done: v, doneAt: v ? new Date().toISOString() : undefined })
    if (v) toast({ title: `Milestone unlocked: ${m.title}`, description: 'Checked on your roadmap', tone: 'milestone' })
  }

  /** Arrow buttons: swap with the neighbour in the same month (across all tracks). */
  const move = (m: Milestone, dir: -1 | 1) => {
    const monthList = all.filter((x) => x.month === m.month)
    const i = monthList.findIndex((x) => x.id === m.id)
    const j = i + dir
    if (j < 0 || j >= monthList.length) return
    const before = dir === -1 ? monthList[j].id : monthList[j + 1]?.id
    setCollection('milestones', placeMilestone(data.milestones, m.id, m.month, before))
  }
  const place = (id: string, target: DropTarget) => {
    const m = data.milestones.find((x) => x.id === id)
    if (!m) return
    const previous = data.milestones
    setCollection('milestones', placeMilestone(previous, id, target.month, target.beforeId))
    if (m.month !== target.month)
      toast({ title: 'Milestone moved', description: `${m.title} → ${monthLabel(target.month)}`, action: { label: 'Undo', onClick: () => setCollection('milestones', previous) } })
  }
  const duplicate = (m: Milestone) => {
    const { list, copy } = duplicateMilestone(data.milestones, m)
    setCollection('milestones', list)
    toast({ title: 'Milestone duplicated', description: copy.title, action: { label: 'Undo', onClick: () => remove('milestones', copy.id) } })
  }
  const addMonth = (month: string) => {
    if (!/^\d{4}-\d{2}$/.test(month)) return
    setRoadmap((r) => ({ ...r, months: [...new Set([...r.months, month])].sort() }))
    setNewMonth(null)
  }
  const removeMonth = (month: string) => setRoadmap((r) => ({ ...r, months: r.months.filter((m) => m !== month) }))

  // Drag and drop (edit mode): onto a milestone = before it, onto a month = at its end.
  const onDragOver = (e: DragEvent, target: DropTarget) => {
    if (!e.dataTransfer.types.includes(MILESTONE_MIME)) return
    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = 'move'
    setDrop((d) => (d?.month === target.month && d.beforeId === target.beforeId ? d : target))
  }
  const onDrop = (e: DragEvent, target: DropTarget) => {
    const id = e.dataTransfer.getData(MILESTONE_MIME)
    if (!id) return
    e.preventDefault()
    e.stopPropagation()
    setDrop(null)
    setDragId(null)
    place(id, target)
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
                options={[{ value: 'all' as const, label: 'All' }, ...tracks.map((t) => ({ value: t.id, label: t.label }))]}
              />
              <Button variant={editing ? 'primary' : 'secondary'} onClick={() => setEditing((e) => !e)} aria-pressed={editing}>
                {editing ? <Check /> : <Pencil />} {editing ? 'Done' : 'Edit'}
              </Button>
            </>
          }
        />
        {editing && (
          <div className="flex flex-col gap-2 rounded-md bg-callout p-3 pl-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] text-ink">Edit mode — drag milestones between months, edit the panels on the right.</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => setTracksOpen(true)}>
                  <Tags /> Tracks
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setNewMonth(newMonth === null ? currentMonth : null)} aria-expanded={newMonth !== null}>
                  <CalendarPlus /> Add month
                </Button>
                <Button size="sm" variant="ghost" className="text-danger hover:bg-danger-soft" onClick={() => setConfirmReset(true)}>
                  <RotateCcw /> Reset to default roadmap
                </Button>
                <Button size="sm" onClick={() => setDialog({ open: true })}>
                  <Plus /> Add milestone
                </Button>
              </div>
            </div>
            {newMonth !== null && (
              <form
                className="flex flex-wrap items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  addMonth(newMonth)
                }}
              >
                <Input type="month" aria-label="Month to add" value={newMonth} onChange={(e) => setNewMonth(e.target.value)} className="h-8 w-44 bg-white" autoFocus />
                <Button size="sm" type="submit" disabled={!/^\d{4}-\d{2}$/.test(newMonth)}>
                  Add {/^\d{4}-\d{2}$/.test(newMonth) ? monthLabel(newMonth) : 'month'}
                </Button>
                <span className="text-xs text-txt-secondary">An empty month stays on the roadmap until you remove it.</span>
              </form>
            )}
          </div>
        )}
        <div className="flex items-center gap-4">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-royal-50" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Roadmap progress">
            <div className="h-full rounded-full bg-royal transition-[width] duration-500" style={{ width: `${pct}%` }} />
          </div>
          <span className="tabular text-[15px] font-medium">{pct}%</span>
          <Badge className="hidden sm:inline-flex">Showing: {track === 'all' ? 'all tracks' : `${getTrack(track).label} track`}</Badge>
        </div>

        {months.length === 0 ? (
          <EmptyState
            icon={Flag}
            title="No milestones"
            description={data.milestones.length ? 'Nothing for this track yet.' : 'Add a milestone or start from a template.'}
            action={
              <Button size="sm" onClick={() => setDialog({ open: true })}>
                <Plus /> Add milestone
              </Button>
            }
          />
        ) : (
          <ol className="relative flex flex-col" onDragEnd={() => (setDrop(null), setDragId(null))}>
            {months.map((month, i) => {
              const items = visible.filter((m) => m.month === month)
              const monthAll = all.filter((m) => m.month === month)
              const allDone = items.length > 0 && items.every((m) => m.done)
              const inProgress = !allDone && (month === firstOpen || month === currentMonth)
              const last = i === months.length - 1
              const kept = data.roadmap.months.includes(month)
              const dropHere = drop?.month === month
              return (
                <li
                  key={month}
                  data-month={month}
                  className="relative pb-6 pl-10 last:pb-0"
                  onDragOver={editing ? (e) => onDragOver(e, { month }) : undefined}
                  onDrop={editing ? (e) => onDrop(e, { month }) : undefined}
                >
                  {!last && (
                    // The line to the next month fills up as the month goes by.
                    <span aria-hidden data-month-line className="absolute left-[9px] top-6 h-[calc(100%-1rem)] w-0.5 overflow-hidden rounded-full bg-border">
                      <span className="block w-full rounded-full bg-royal transition-[height] duration-700" style={{ height: `${monthSpanProgress(month, months[i + 1], now) * 100}%` }} />
                    </span>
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
                    {editing && (
                      <span className="ml-auto flex items-center gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setDialog({ open: true, month })}>
                          <Plus /> Milestone
                        </Button>
                        {kept && monthAll.length === 0 && (
                          <Button size="sm" variant="ghost" className="text-txt-secondary hover:text-danger" onClick={() => removeMonth(month)} aria-label={`Remove ${monthLabel(month)}`}>
                            <Trash2 /> Remove month
                          </Button>
                        )}
                      </span>
                    )}
                  </h2>
                  <div className={cn('flex flex-col border-t border-border', dropHere && !drop?.beforeId && 'rounded-b-md ring-2 ring-royal/40')}>
                    {items.length === 0 && (
                      <p className="border-b border-dashed border-border px-2 py-3 text-[13px] text-txt-tertiary">
                        {editing ? 'No milestones — drop one here or add one.' : monthAll.length ? 'Nothing for this track this month.' : 'No milestones yet.'}
                      </p>
                    )}
                    {items.map((m) => {
                      const idx = monthAll.findIndex((x) => x.id === m.id)
                      return (
                        <MilestoneRow
                          key={m.id}
                          m={m}
                          editing={editing}
                          dragging={dragId === m.id}
                          dropBefore={dropHere && drop?.beforeId === m.id}
                          canUp={idx > 0}
                          canDown={idx < monthAll.length - 1}
                          onToggle={(v) => toggle(m, v)}
                          onUp={() => move(m, -1)}
                          onDown={() => move(m, 1)}
                          onEdit={() => setDialog({ open: true, initial: m })}
                          onDuplicate={() => duplicate(m)}
                          onDelete={() => setDeleting(m)}
                          onDragStart={(e) => {
                            e.dataTransfer.setData(MILESTONE_MIME, m.id)
                            e.dataTransfer.effectAllowed = 'move'
                            setDragId(m.id)
                          }}
                          onDragOver={(e) => onDragOver(e, { month, beforeId: m.id })}
                          onDrop={(e) => onDrop(e, { month, beforeId: m.id })}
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
        <Countdowns editing={editing} />
        <FocusPanel
          trackId={focusTrack}
          editing={editing}
          footer={
            <Button variant="secondary" onClick={() => setDialog({ open: true })}>
              <Plus /> Add custom milestone
            </Button>
          }
        />
      </aside>
      <TracksDialog open={tracksOpen} onOpenChange={setTracksOpen} />
      <MilestoneDialog
        open={dialog.open}
        initial={dialog.initial}
        defaultTrack={track}
        defaultMonth={dialog.month}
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
  dragging,
  dropBefore,
  canUp,
  canDown,
  onToggle,
  onUp,
  onDown,
  onEdit,
  onDuplicate,
  onDelete,
  onDragStart,
  onDragOver,
  onDrop,
}: {
  m: Milestone
  editing: boolean
  dragging: boolean
  dropBefore: boolean
  canUp: boolean
  canDown: boolean
  onToggle: (v: boolean) => void
  onUp: () => void
  onDown: () => void
  onEdit: () => void
  onDuplicate: () => void
  onDelete: () => void
  onDragStart: (e: DragEvent) => void
  onDragOver: (e: DragEvent) => void
  onDrop: (e: DragEvent) => void
}) {
  const { data, upsert } = useData()
  const auto = autoState(m.autoProgress, data)
  const steps = m.checklist ?? []
  const stepsDone = steps.filter((c) => c.done).length
  const toggleStep = (id: string, v: boolean) => upsert('milestones', { ...m, checklist: steps.map((c) => (c.id === id ? { ...c, done: v } : c)) })
  return (
    <div
      data-milestone={m.id}
      draggable={editing}
      onDragStart={editing ? onDragStart : undefined}
      onDragOver={editing ? onDragOver : undefined}
      onDrop={editing ? onDrop : undefined}
      className={cn(
        'relative flex items-start gap-3 border-b border-border px-2 py-2 transition-colors hover:bg-subtle sm:gap-4',
        m.done && 'text-txt-secondary',
        editing && 'cursor-grab active:cursor-grabbing',
        dragging && 'opacity-40',
      )}
    >
      {dropBefore && <span aria-hidden className="absolute inset-x-0 -top-px h-0.5 bg-royal" />}
      {editing && <GripVertical aria-hidden className="mt-0.5 size-4 shrink-0 text-txt-tertiary" />}
      <Checkbox className="mt-0.5" checked={m.done} onCheckedChange={(v) => onToggle(v === true)} aria-label={`Mark “${m.title}” as ${m.done ? 'not done' : 'done'}`} />
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm font-medium', m.done && 'text-txt-tertiary line-through')}>{m.title}</p>
        {m.description && <p className="text-xs text-txt-secondary">{m.description}</p>}
        {steps.length > 0 && (
          <ul className="mt-1.5 flex flex-col gap-1" aria-label={`Checklist of ${m.title}: ${stepsDone} of ${steps.length} done`}>
            {steps.map((c) => (
              <li key={c.id}>
                <label className="flex w-fit cursor-pointer items-center gap-2 text-xs">
                  <Checkbox checked={c.done} onCheckedChange={(v) => toggleStep(c.id, v === true)} className="size-3.5" />
                  <span className={cn(c.done ? 'text-txt-tertiary line-through' : 'text-ink-soft')}>{c.text}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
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
      {steps.length > 0 && (
        <span className="tabular mt-0.5 shrink-0 text-xs text-txt-secondary">
          {stepsDone}/{steps.length}
        </span>
      )}
      {m.targetDate && !m.done && <span className="mt-0.5 hidden shrink-0 text-xs text-txt-secondary md:inline">by {format(fromISODate(m.targetDate), 'MMM d')}</span>}
      <span className="mt-0.5 hidden shrink-0 text-[11px] font-medium uppercase tracking-[0.08em] text-txt-secondary sm:inline">
        <TracksLabel ids={m.tracks} />
      </span>
      {!editing && (m.done ? <Badge tone="success">Done</Badge> : <Badge tone="neutral">{monthLabel(m.month, 'MMM')}</Badge>)}
      {editing && (
        <div className="-my-1 flex shrink-0 items-center">
          <Button variant="ghost" size="iconSm" aria-label={`Move “${m.title}” up`} disabled={!canUp} onClick={onUp}>
            <ArrowUp />
          </Button>
          <Button variant="ghost" size="iconSm" aria-label={`Move “${m.title}” down`} disabled={!canDown} onClick={onDown}>
            <ArrowDown />
          </Button>
          <Button variant="ghost" size="iconSm" aria-label={`Duplicate “${m.title}”`} onClick={onDuplicate}>
            <Copy />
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
