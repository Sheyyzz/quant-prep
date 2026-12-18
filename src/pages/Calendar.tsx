import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { CalendarPlus, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { SessionDialog, type SessionDraft } from '@/components/SessionDialog'
import { SubjectDot } from '@/components/SubjectChip'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Segmented } from '@/components/ui/tabs'
import { useData, useSubjects } from '@/data/hooks'
import type { Session } from '@/data/types'
import {
  formatMinutes,
  formatTimeRange,
  fromISODate,
  hhmmFromMinutes,
  isISODate,
  minutesOf,
  toISODate,
  weekDays,
  WEEK_OPTS,
} from '@/lib/dates'
import { cn, pluralize } from '@/lib/utils'

type View = 'month' | 'week'

const duration = (s: Session) => minutesOf(s.end) - minutesOf(s.start)
const byStart = (a: Session, b: Session) => a.start.localeCompare(b.start)

function useNow(ms = 60_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), ms)
    return () => window.clearInterval(t)
  }, [ms])
  return now
}

/** The session happening now, or the next one today. */
function highlightId(sessions: Session[], day: Date, now: Date) {
  if (!isSameDay(day, now)) return undefined
  const m = now.getHours() * 60 + now.getMinutes()
  const sorted = [...sessions].sort(byStart)
  return (sorted.find((s) => minutesOf(s.start) <= m && m < minutesOf(s.end)) ?? sorted.find((s) => minutesOf(s.start) > m))?.id
}

export default function CalendarPage() {
  const { data } = useData()
  const [params, setParams] = useSearchParams()
  const paramDate = params.get('date')
  const [view, setView] = useState<View>(() => (params.get('view') === 'week' ? 'week' : 'month'))
  const [cursor, setCursor] = useState(() => (paramDate && isISODate(paramDate) ? fromISODate(paramDate) : new Date()))
  const [selected, setSelected] = useState(cursor)
  const [dialog, setDialog] = useState<{ open: boolean; initial?: SessionDraft }>({ open: false })

  // Deep links from global search (?date=yyyy-MM-dd).
  useEffect(() => {
    if (paramDate && isISODate(paramDate)) {
      const d = fromISODate(paramDate)
      setCursor(d)
      setSelected(d)
      setParams({}, { replace: true })
    }
  }, [paramDate, setParams])

  const byDate = useMemo(() => {
    const m = new Map<string, Session[]>()
    for (const s of data.sessions) m.set(s.date, [...(m.get(s.date) ?? []), s])
    for (const list of m.values()) list.sort(byStart)
    return m
  }, [data.sessions])

  const range =
    view === 'month'
      ? { from: startOfMonth(cursor), to: endOfMonth(cursor) }
      : { from: startOfWeek(cursor, WEEK_OPTS), to: endOfWeek(cursor, WEEK_OPTS) }
  const inRange = data.sessions.filter((s) => s.date >= toISODate(range.from) && s.date <= toISODate(range.to))
  const plannedMin = inRange.reduce((n, s) => n + duration(s), 0)
  const subtitle =
    view === 'month'
      ? `${format(cursor, 'MMMM yyyy')} · ${pluralize(inRange.length, 'session')} planned`
      : `Week of ${format(range.from, 'MMM d')} – ${format(range.to, isSameMonth(range.from, range.to) ? 'd, yyyy' : 'MMM d, yyyy')} · ${formatMinutes(plannedMin)} planned`

  const step = (dir: 1 | -1) => {
    const next = view === 'month' ? addMonths(cursor, dir) : addWeeks(cursor, dir)
    setCursor(next)
    setSelected(view === 'month' ? startOfMonth(next) : startOfWeek(next, WEEK_OPTS))
  }
  const goToday = () => {
    setCursor(new Date())
    setSelected(new Date())
  }
  const openNew = (initial: SessionDraft = { date: toISODate(selected) }) => setDialog({ open: true, initial })
  const openEdit = (s: Session) => setDialog({ open: true, initial: s })

  return (
    <Card className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Calendar"
        subtitle={subtitle}
        actions={
          <>
            <Button variant="secondary" size="icon" aria-label={`Previous ${view}`} onClick={() => step(-1)}>
              <ChevronLeft />
            </Button>
            <Button variant="secondary" onClick={goToday}>
              Today
            </Button>
            <Button variant="secondary" size="icon" aria-label={`Next ${view}`} onClick={() => step(1)}>
              <ChevronRight />
            </Button>
            <Segmented
              ariaLabel="Calendar view"
              className="bg-subtle"
              value={view}
              onChange={(v) => setView(v)}
              options={[
                { value: 'month', label: 'Month' },
                { value: 'week', label: 'Week' },
              ]}
            />
            <Button onClick={() => openNew()}>
              <Plus /> New session
            </Button>
          </>
        }
      />
      {view === 'month' ? (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
          <MonthGrid
            cursor={cursor}
            selected={selected}
            byDate={byDate}
            onSelect={setSelected}
            onEdit={openEdit}
            onCreate={(d) => openNew({ date: toISODate(d) })}
          />
          <DayPanel day={selected} sessions={byDate.get(toISODate(selected)) ?? []} onEdit={openEdit} onCreate={() => openNew()} />
        </div>
      ) : (
        <WeekGrid
          cursor={cursor}
          byDate={byDate}
          onEdit={openEdit}
          onCreate={(date, start) => openNew({ date, start, end: hhmmFromMinutes(minutesOf(start) + 60) })}
        />
      )}
      <SessionDialog open={dialog.open} initial={dialog.initial} onOpenChange={(open) => setDialog((d) => ({ ...d, open }))} />
    </Card>
  )
}

function MonthGrid({
  cursor,
  selected,
  byDate,
  onSelect,
  onEdit,
  onCreate,
}: {
  cursor: Date
  selected: Date
  byDate: Map<string, Session[]>
  onSelect: (d: Date) => void
  onEdit: (s: Session) => void
  onCreate: (d: Date) => void
}) {
  const { get } = useSubjects()
  const start = startOfWeek(startOfMonth(cursor), WEEK_OPTS)
  const end = endOfWeek(endOfMonth(cursor), WEEK_OPTS)
  const days: Date[] = []
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d)

  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-3xl border border-border">
      <div className="grid grid-cols-7 border-b border-border bg-subtle">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
          <div key={d} className="px-2 py-2 text-xs tracking-[0.1px] text-txt-secondary sm:px-3">
            {d}
          </div>
        ))}
      </div>
      <div className="grid flex-1 grid-cols-7" style={{ gridAutoRows: 'minmax(72px, 1fr)' }}>
        {days.map((d, i) => {
          const iso = toISODate(d)
          const list = byDate.get(iso) ?? []
          const inMonth = isSameMonth(d, cursor)
          const sel = isSameDay(d, selected)
          return (
            <div
              key={iso}
              role="button"
              tabIndex={0}
              aria-label={`${format(d, 'EEEE, MMMM d')}: ${pluralize(list.length, 'session')}`}
              aria-pressed={sel}
              onClick={() => onSelect(d)}
              onDoubleClick={() => onCreate(d)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(d)
                }
              }}
              className={cn(
                'group flex min-h-[72px] min-w-0 cursor-pointer flex-col gap-1 border-border p-1.5 text-left outline-none transition-colors focus-visible:bg-royal-50 sm:min-h-[104px] sm:p-2',
                i % 7 !== 6 && 'border-r',
                i < days.length - 7 && 'border-b',
                sel ? 'bg-royal-50' : 'hover:bg-subtle/70',
              )}
            >
              <span
                className={cn(
                  'grid size-6 place-items-center rounded-full text-[13px] font-medium',
                  isToday(d) ? 'bg-royal text-white' : inMonth ? 'text-ink' : 'text-txt-tertiary',
                )}
              >
                {format(d, 'd')}
              </span>
              {/* Pills on ≥sm, dots on phones */}
              <div className="hidden min-w-0 flex-col gap-1 sm:flex">
                {list.slice(0, 2).map((s) => {
                  const c = get(s.subjectId).color
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onEdit(s)
                      }}
                      title={`${s.title} · ${formatTimeRange(s.start, s.end)}`}
                      className="flex min-w-0 items-center gap-1.5 rounded-full py-0.5 pl-1.5 pr-2 text-left text-xs text-ink hover:brightness-95"
                      style={{ background: `${c}1F` }}
                    >
                      <span className="h-3 w-[3px] shrink-0 rounded-full" style={{ background: c }} />
                      <span className="truncate">{s.title}</span>
                    </button>
                  )
                })}
                {list.length > 2 && <span className="px-1.5 text-xs text-royal">+{list.length - 2} more</span>}
              </div>
              <div className="flex flex-wrap gap-0.5 sm:hidden">
                {list.slice(0, 4).map((s) => (
                  <SubjectDot key={s.id} color={get(s.subjectId).color} className="size-1.5" />
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function DayPanel({
  day,
  sessions,
  onEdit,
  onCreate,
}: {
  day: Date
  sessions: Session[]
  onEdit: (s: Session) => void
  onCreate: () => void
}) {
  const { subjects, get } = useSubjects()
  const now = useNow()
  const hl = highlightId(sessions, day, now)
  const total = sessions.reduce((n, s) => n + duration(s), 0)
  return (
    <aside className="flex min-w-0 flex-col gap-3">
      <div>
        <h2 className="text-lg font-medium tracking-[-0.2px]">{format(day, 'EEEE, MMM d')}</h2>
        <p className="mt-1 text-xs text-txt-secondary">
          {pluralize(sessions.length, 'session')}
          {total > 0 && ` · ${formatMinutes(total)} planned`}
        </p>
      </div>
      {sessions.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border">
          <EmptyState
            icon={CalendarPlus}
            title="Nothing planned"
            description="Plan a study block for this day."
            action={
              <Button variant="secondary" size="sm" onClick={onCreate}>
                <Plus /> Add session
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {sessions.map((s) => {
            const subject = get(s.subjectId)
            const accent = s.id === hl
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onEdit(s)}
                className={cn(
                  'flex flex-col items-start gap-2 rounded-2xl p-4 text-left transition-transform hover:-translate-y-0.5',
                  accent ? 'bg-royal text-white' : 'border border-border bg-white shadow-card',
                )}
              >
                <span className="flex items-center gap-2 text-[13px] font-medium">
                  <SubjectDot color={accent ? '#fff' : subject.color} />
                  {s.title}
                </span>
                <span className={cn('text-xs', accent ? 'text-white' : 'text-txt-secondary')}>{formatTimeRange(s.start, s.end)}</span>
                <span className={cn('text-xs', accent ? 'text-white' : 'text-royal')}>{subject.name}</span>
              </button>
            )
          })}
        </div>
      )}
      <div className="rounded-2xl bg-subtle p-3">
        <p className="mb-2 text-xs font-medium">Subjects</p>
        <div className="flex flex-wrap gap-x-3 gap-y-1.5">
          {subjects.map((s) => (
            <span key={s.id} className="flex items-center gap-1.5 text-xs text-txt-secondary">
              <SubjectDot color={s.color} />
              {s.name}
            </span>
          ))}
        </div>
      </div>
    </aside>
  )
}

const HOUR_H = 52

function WeekGrid({
  cursor,
  byDate,
  onEdit,
  onCreate,
}: {
  cursor: Date
  byDate: Map<string, Session[]>
  onEdit: (s: Session) => void
  onCreate: (date: string, start: string) => void
}) {
  const { get } = useSubjects()
  const now = useNow()
  const days = weekDays(cursor)
  const weekSessions = days.flatMap((d) => byDate.get(toISODate(d)) ?? [])
  const startH = Math.min(8, ...weekSessions.map((s) => Math.floor(minutesOf(s.start) / 60)))
  const endH = Math.max(20, ...weekSessions.map((s) => Math.ceil(minutesOf(s.end) / 60)))
  const hours = Array.from({ length: endH - startH }, (_, i) => startH + i)
  const nowMin = now.getHours() * 60 + now.getMinutes()

  return (
    <div className="min-w-0 overflow-x-auto rounded-3xl border border-border scrollbar-thin">
      <div className="min-w-[760px]">
        <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-border">
          <div className="bg-subtle" />
          {days.map((d) => (
            <div key={d.toISOString()} className={cn('flex items-center justify-center gap-2 border-l border-border py-3', isToday(d) && 'bg-royal-50')}>
              <span className="text-xs text-txt-secondary">{format(d, 'EEE')}</span>
              <span
                className={cn(
                  'grid size-7 place-items-center rounded-full text-[15px] font-medium',
                  isToday(d) && 'bg-royal text-white',
                )}
              >
                {format(d, 'd')}
              </span>
            </div>
          ))}
        </div>
        <div className="relative grid grid-cols-[56px_repeat(7,minmax(0,1fr))]">
          <div className="bg-subtle">
            {hours.map((h) => (
              <div key={h} className="px-2 pt-1 text-xs text-txt-tertiary" style={{ height: HOUR_H }}>
                {format(new Date(2000, 0, 1, h), 'h a').toLowerCase()}
              </div>
            ))}
          </div>
          {days.map((d) => {
            const iso = toISODate(d)
            const list = byDate.get(iso) ?? []
            const hl = highlightId(list, d, now)
            // Side-by-side lanes for overlapping sessions.
            const laneEnds: number[] = []
            const placed = list.map((s) => {
              let lane = laneEnds.findIndex((e) => e <= minutesOf(s.start))
              if (lane === -1) lane = laneEnds.length
              laneEnds[lane] = minutesOf(s.end)
              return { s, lane }
            })
            const lanes = Math.max(1, laneEnds.length)
            return (
              <div key={iso} className={cn('relative border-l border-border', isToday(d) && 'bg-royal-50/60')}>
                {hours.map((h) => (
                  <button
                    key={h}
                    type="button"
                    aria-label={`New session ${format(d, 'EEE MMM d')} at ${h}:00`}
                    onClick={() => onCreate(iso, hhmmFromMinutes(h * 60))}
                    className="block w-full border-b border-border transition-colors last:border-b-0 hover:bg-royal-50"
                    style={{ height: HOUR_H }}
                  />
                ))}
                {placed.map(({ s, lane }) => {
                  const c = get(s.subjectId).color
                  const top = ((minutesOf(s.start) - startH * 60) / 60) * HOUR_H
                  const height = Math.max((duration(s) / 60) * HOUR_H - 4, 22)
                  const solid = s.id === hl
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onEdit(s)}
                      className={cn(
                        'absolute flex flex-col overflow-hidden rounded-lg border-l-[3px] px-2 py-1.5 text-left transition-[filter] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal/40',
                        solid ? 'text-white' : 'text-ink',
                      )}
                      style={{
                        top: top + 2,
                        height,
                        left: `calc(${(lane / lanes) * 100}% + 4px)`,
                        width: `calc(${100 / lanes}% - 8px)`,
                        borderColor: c,
                        background: solid ? c : `${c}24`,
                      }}
                    >
                      <span className="truncate text-xs font-medium">{s.title}</span>
                      {height > 40 && (
                        <span className={cn('truncate text-[11px]', solid ? 'text-white/85' : 'text-txt-secondary')}>
                          {formatTimeRange(s.start, s.end)}
                        </span>
                      )}
                    </button>
                  )
                })}
                {isToday(d) && nowMin >= startH * 60 && nowMin <= endH * 60 && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-danger"
                    style={{ top: ((nowMin - startH * 60) / 60) * HOUR_H }}
                  >
                    <span className="absolute -left-1 -top-[3px] size-2 rounded-full bg-danger" />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
