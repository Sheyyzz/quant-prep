import { useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { addDays, endOfWeek, format, isThisWeek, startOfMonth, startOfWeek, subWeeks } from 'date-fns'
import { BookOpen, Check, Clock, Pencil, Plus, Trash2, X } from 'lucide-react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { DurationSelect } from '@/components/LogFields'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { SubjectDot } from '@/components/SubjectChip'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/dialog'
import { Input, Select } from '@/components/ui/input'
import { Field } from '@/components/ui/label'
import { Segmented } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast-context'
import { useData, useSubjects } from '@/data/hooks'
import type { LogEntry } from '@/data/types'
import { formatMinutes, fromISODate, isISODate, todayISO, toISODate, WEEK_OPTS } from '@/lib/dates'
import { hoursSince, minutesByDate, minutesBySubject, streak, thisWeekStartISO } from '@/lib/stats'
import { cn, uid } from '@/lib/utils'

type Range = 'week' | 'month' | 'all'

function fmtH(min: number) {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${h}h ${String(m).padStart(2, '0')}m`
}

export default function JournalPage() {
  const { data, upsert, remove } = useData()
  const { get } = useSubjects()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const subjectFilter = params.get('subject') ?? ''
  const [range, setRange] = useState<Range>('week')
  const [editing, setEditing] = useState<LogEntry | null>(null)
  const [deleting, setDeleting] = useState<LogEntry | null>(null)

  const from =
    range === 'week' ? thisWeekStartISO() : range === 'month' ? toISODate(startOfMonth(new Date())) : ''
  const logs = useMemo(
    () =>
      data.logs
        .filter((l) => l.date >= from && (!subjectFilter || l.subjectId === subjectFilter))
        .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)),
    [data.logs, from, subjectFilter],
  )

  const groups = useMemo(() => {
    const m = new Map<string, LogEntry[]>()
    for (const l of logs) {
      const k = toISODate(startOfWeek(fromISODate(l.date), WEEK_OPTS))
      m.set(k, [...(m.get(k) ?? []), l])
    }
    return [...m.entries()].map(([k, items]) => {
      const s = fromISODate(k)
      const e = endOfWeek(s, WEEK_OPTS)
      const prefix = isThisWeek(s, WEEK_OPTS) ? 'This week' : k === toISODate(startOfWeek(subWeeks(new Date(), 1), WEEK_OPTS)) ? 'Last week' : 'Week'
      return {
        key: k,
        label: `${prefix} · ${format(s, 'MMM d')} – ${format(e, s.getMonth() === e.getMonth() ? 'd' : 'MMM d')}`,
        total: items.reduce((n, l) => n + l.minutes, 0),
        items,
      }
    })
  }, [logs])

  const subtitle = 'Every logged session feeds your stats and charts'

  return (
    <div className="grid flex-1 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <Card className="flex min-w-0 flex-col gap-5">
        <PageHeader
          title="Journal"
          subtitle={subtitle}
          actions={
            <Segmented
              ariaLabel="Range"
              className="bg-subtle"
              value={range}
              onChange={setRange}
              options={[
                { value: 'week', label: 'Week' },
                { value: 'month', label: 'Month' },
                { value: 'all', label: 'All' },
              ]}
            />
          }
        />
        <LogForm />
        {subjectFilter && (
          <div className="flex items-center gap-2 text-[13px] text-txt-secondary">
            Filtered by
            <button
              type="button"
              onClick={() => setParams({}, { replace: true })}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-3 py-1 font-medium text-ink hover:bg-subtle"
            >
              <SubjectDot color={get(subjectFilter).color} />
              {get(subjectFilter).name}
              <X className="size-3.5" aria-label="Clear subject filter" />
            </button>
          </div>
        )}
        {groups.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title={data.logs.length ? 'Nothing logged in this range' : 'Your journal is empty'}
            description="Log each study session — durations power the weekly chart and total hours."
          />
        ) : (
          <div className="flex flex-col gap-5">
            {groups.map((g) => (
              <section key={g.key} className="flex flex-col gap-2" aria-label={g.label}>
                <div className="flex items-center justify-between text-[13px]">
                  <h2 className="font-medium">{g.label}</h2>
                  <span className="text-xs text-txt-secondary">{formatMinutes(g.total)}</span>
                </div>
                {g.items.map((l) => {
                  const s = get(l.subjectId)
                  const d = fromISODate(l.date)
                  return (
                    <div key={l.id} className="flex items-center gap-3 rounded-2xl border border-border bg-white px-3 py-3 sm:gap-4 sm:px-5">
                      <div className="w-10 shrink-0 text-center">
                        <p className="text-xs text-txt-secondary">{format(d, 'EEE')}</p>
                        <p className="tabular text-[15px] font-medium">{format(d, 'd')}</p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 text-[15px] font-medium">
                          <SubjectDot color={s.color} /> {s.name}
                        </p>
                        {l.note && <p className="truncate text-xs text-txt-secondary">{l.note}</p>}
                      </div>
                      <span className="tabular flex shrink-0 items-center gap-1.5 text-[13px] font-medium">
                        <Clock className="size-4" /> {fmtH(l.minutes)}
                      </span>
                      <Button variant="ghost" size="iconSm" aria-label="Edit entry" onClick={() => setEditing(l)}>
                        <Pencil />
                      </Button>
                      <Button variant="ghost" size="iconSm" aria-label="Delete entry" className="text-txt-secondary hover:text-danger" onClick={() => setDeleting(l)}>
                        <Trash2 />
                      </Button>
                    </div>
                  )
                })}
              </section>
            ))}
          </div>
        )}
      </Card>
      <aside className="flex min-w-0 flex-col gap-6">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-3xl bg-ink p-5 text-white">
            <p className="text-[15px]">This week</p>
            <p className="mt-4 flex items-baseline gap-2">
              <span className="tabular text-[40px] font-medium leading-[1.15] tracking-[-1px]">
                {+hoursSince(data.logs, thisWeekStartISO()).toFixed(1)}
              </span>
              <span className="text-xs text-ink-muted">
                {data.profile.weeklyGoalHours ? `/ ${data.profile.weeklyGoalHours} h` : 'hours'}
              </span>
            </p>
          </div>
          <div className="rounded-3xl bg-white p-5">
            <p className="text-[15px]">Streak</p>
            <p className="mt-4 flex items-baseline gap-2">
              <span className="tabular text-[40px] font-medium leading-[1.15] tracking-[-1px]">{streak(data.logs)}</span>
              <span className="text-xs text-txt-secondary">days</span>
            </p>
          </div>
        </div>
        <SubjectBreakdown logs={logs} />
        <Heatmap logs={data.logs} />
      </aside>
      <LogEditDialog entry={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this entry?"
        description={
          deleting
            ? `${get(deleting.subjectId).name} · ${formatMinutes(deleting.minutes)} on ${format(fromISODate(deleting.date), 'EEE, MMM d')} will be removed and your hours updated.`
            : undefined
        }
        confirmLabel="Delete entry"
        onConfirm={() => {
          if (!deleting) return
          const entry = deleting
          remove('logs', entry.id)
          toast({ title: 'Entry deleted', tone: 'error', action: { label: 'Undo', onClick: () => upsert('logs', entry) } })
        }}
      />
    </div>
  )
}

function LogForm() {
  const { upsert } = useData()
  const { subjects } = useSubjects()
  const toast = useToast()
  const [date, setDate] = useState(todayISO())
  const [minutes, setMinutes] = useState(90)
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? '')
  const [note, setNote] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!isISODate(date) || !subjectId) return
    upsert('logs', { id: uid('l-'), date, minutes, subjectId, note: note.trim() || undefined })
    toast({ title: 'Session logged', description: `${formatMinutes(minutes)} · ${subjects.find((s) => s.id === subjectId)?.name ?? ''}` })
    setNote('')
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-3xl bg-subtle p-4 sm:p-5">
      <p className="flex items-center gap-2 text-[15px] font-medium">
        <Plus className="size-[18px] text-royal" /> Log a study session
      </p>
      <div className="grid grid-cols-2 items-end gap-3 md:grid-cols-[1fr_1fr_1.2fr_2fr_auto]">
        <Field label="Date" htmlFor="j-date">
          <Input id="j-date" type="date" className="bg-white" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Duration" htmlFor="j-dur">
          <div className="[&_select]:bg-white">
            <DurationSelect id="j-dur" value={minutes} onChange={setMinutes} />
          </div>
        </Field>
        <Field label="Subject" htmlFor="j-sub">
          <Select id="j-sub" className="bg-white" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Note (optional)" htmlFor="j-note">
          <Input id="j-note" className="bg-white" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you work on?" />
        </Field>
        <Button type="submit" className="col-span-2 min-h-12 md:col-span-1">
          <Check /> Log
        </Button>
      </div>
    </form>
  )
}

function LogEditDialog({ entry, onClose }: { entry: LogEntry | null; onClose: () => void }) {
  return (
    <Dialog open={!!entry} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-[480px]">{entry && <LogEditForm entry={entry} onDone={onClose} />}</DialogContent>
    </Dialog>
  )
}

function LogEditForm({ entry, onDone }: { entry: LogEntry; onDone: () => void }) {
  const { upsert } = useData()
  const { subjects } = useSubjects()
  const toast = useToast()
  const [date, setDate] = useState(entry.date)
  const [minutes, setMinutes] = useState(entry.minutes)
  const [subjectId, setSubjectId] = useState(entry.subjectId)
  const [note, setNote] = useState(entry.note ?? '')
  return (
    <>
      <DialogHeader title="Edit entry" description="Changes update your hours and charts" />
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!isISODate(date)) return
          upsert('logs', { ...entry, date, minutes, subjectId, note: note.trim() || undefined })
          toast({ title: 'Entry updated' })
          onDone()
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" htmlFor="e-date">
            <Input id="e-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Duration" htmlFor="e-dur">
            <DurationSelect id="e-dur" value={minutes} onChange={setMinutes} />
          </Field>
        </div>
        <Field label="Subject" htmlFor="e-sub">
          <Select id="e-sub" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Note" htmlFor="e-note">
          <Input id="e-note" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <DialogFooter>
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit">
            <Check /> Save
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}

function SubjectBreakdown({ logs }: { logs: LogEntry[] }) {
  const { subjects } = useSubjects()
  const mins = minutesBySubject(logs)
  const total = [...mins.values()].reduce((a, b) => a + b, 0)
  const rows = subjects.map((s) => ({ s, m: mins.get(s.id) ?? 0 })).sort((a, b) => b.m - a.m)
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-lg font-medium tracking-[-0.2px]">Hours by subject</h2>
      {total === 0 ? (
        <p className="text-[13px] text-txt-secondary">No hours in this range yet.</p>
      ) : (
        <>
          <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Share of hours by subject">
            {rows
              .filter((r) => r.m)
              .map((r) => (
                <div key={r.s.id} style={{ width: `${(r.m / total) * 100}%`, background: r.s.color }} />
              ))}
          </div>
          <ul className="flex flex-col gap-2.5">
            {rows.map((r) => (
              <li key={r.s.id} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2">
                  <SubjectDot color={r.s.color} />
                  {r.s.name}
                </span>
                <span className="tabular font-medium">{fmtH(r.m)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}

const LEVELS = ['#F4F5FA', '#DCE3FB', '#B6C4F6', '#8098EE', '#4A68E0', '#1F3FD1']

function Heatmap({ logs }: { logs: LogEntry[] }) {
  const byDate = minutesByDate(logs)
  const weeks = 12
  const start = startOfWeek(subWeeks(new Date(), weeks - 1), WEEK_OPTS)
  const today = todayISO()
  const level = (m: number) => (m === 0 ? 0 : m < 30 ? 1 : m < 60 ? 2 : m < 120 ? 3 : m < 180 ? 4 : 5)
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium tracking-[-0.2px]">Activity</h2>
        <span className="text-xs text-txt-secondary">last {weeks} weeks</span>
      </div>
      <div className="grid grid-flow-col gap-1" style={{ gridTemplateRows: 'repeat(7, minmax(0, 1fr))' }} role="img" aria-label="Study activity heatmap">
        {Array.from({ length: weeks * 7 }, (_, i) => {
          const d = addDays(start, i)
          const iso = toISODate(d)
          const m = byDate.get(iso) ?? 0
          const future = iso > today
          return (
            <div
              key={iso}
              title={future ? undefined : `${format(d, 'EEE, MMM d')} · ${m ? formatMinutes(m) : 'no study'}`}
              className={cn('aspect-square rounded-[5px]', future && 'opacity-0')}
              style={{ background: LEVELS[level(m)] }}
            />
          )
        })}
      </div>
      <div className="flex items-center gap-1 text-xs text-txt-tertiary">
        Less
        {LEVELS.map((c) => (
          <span key={c} className="size-2.5 rounded-[3px]" style={{ background: c }} />
        ))}
        More
      </div>
    </Card>
  )
}
