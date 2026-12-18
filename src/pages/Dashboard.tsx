import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { addWeeks, format, isSameDay, isToday, isWeekend, subDays } from 'date-fns'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CalendarPlus, ChevronLeft, ChevronRight, PenSquare, Plus, Search } from 'lucide-react'
import decor from '@/assets/decor.svg'
import { ContinueReadingCard } from '@/components/ContinueReadingCard'
import { EmptyState } from '@/components/EmptyState'
import { SessionDialog, type SessionDraft } from '@/components/SessionDialog'
import { StatCard } from '@/components/StatCard'
import { SubjectChip } from '@/components/SubjectChip'
import { DayTimeline } from '@/components/DayTimeline'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { useData, useSubjects } from '@/data/hooks'
import { TRACK_LABEL } from '@/data/types'
import { daysUntil, formatMinutes, fromISODate, toISODate, weekDays, weekRangeLabel } from '@/lib/dates'
import {
  completedSince,
  hoursSince,
  isOverdue,
  streak,
  thisWeekStartISO,
  todaysTasks,
  totalHours,
  weeklyHours,
} from '@/lib/stats'
import { cn, initials, pluralize } from '@/lib/utils'

function fmtHours(h: number) {
  return Number.isInteger(h) ? String(h) : h.toFixed(1)
}

type ChartPoint = { day: string; hours: number | null; minutes: number; isToday: boolean }

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: ChartPoint }[] }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="rounded-xl bg-ink px-3 py-2 text-xs tracking-[0.1px] text-white">
      {p.day} · {p.minutes ? formatMinutes(p.minutes) : 'no study'}
    </div>
  )
}

function BandCursor(props: { points?: { x: number; y: number }[]; height?: number; top?: number }) {
  const x = props.points?.[0]?.x
  if (x === undefined) return null
  return <rect x={x - 24} y={props.top ?? 0} width={48} height={props.height ?? 0} rx={10} fill="url(#qp-band)" />
}

function HoursChart() {
  const { data } = useData()
  const points = useMemo<ChartPoint[]>(
    () =>
      weeklyHours(data.logs).map((d) => ({
        day: format(fromISODate(d.iso), 'EEE'),
        // Future days stay blank instead of dropping the curve to zero.
        hours: d.iso > toISODate(new Date()) ? null : d.hours,
        minutes: d.minutes,
        isToday: isToday(fromISODate(d.iso)),
      })),
    [data.logs],
  )
  const max = Math.max(4, Math.ceil(Math.max(...points.map((p) => p.hours ?? 0))))
  const todayLabel = points.find((p) => p.isToday)?.day

  const empty = points.every((p) => !p.minutes)

  return (
    <div className="relative h-[260px] min-h-[220px] w-full flex-1" role="img" aria-label="Hours studied per day this week">
      {empty && (
        <div className="absolute inset-0 z-10 grid place-items-center">
          <p className="rounded-full bg-white px-4 py-2 text-[13px] text-txt-secondary shadow-card">
            No hours logged this week — <Link to="/journal" className="font-medium text-royal hover:underline">log a session</Link>
          </p>
        </div>
      )}
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 12, right: 16, bottom: 0, left: -18 }}>
          <defs>
            <linearGradient id="qp-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1F3FD1" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#1F3FD1" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="qp-band" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1F3FD1" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#1F3FD1" stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#E3E5EE" />
          <XAxis
            dataKey="day"
            axisLine={false}
            tickLine={false}
            interval={0}
            padding={{ left: 8, right: 8 }}
            tick={({ x, y, payload }) => (
              <text
                x={x}
                y={Number(y) + 12}
                textAnchor="middle"
                fontSize={12}
                fontWeight={payload.value === todayLabel ? 500 : 400}
                fill={payload.value === todayLabel ? '#121216' : '#A2A5B5'}
              >
                {payload.value}
              </text>
            )}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            domain={[0, max]}
            allowDecimals={false}
            tickCount={max + 1}
            tick={{ fontSize: 12, fill: '#A2A5B5' }}
            tickFormatter={(v) => `${v}h`}
          />
          <Tooltip content={<ChartTooltip />} cursor={<BandCursor />} />
          <Area
            type="monotone"
            dataKey="hours"
            stroke="#1F3FD1"
            strokeWidth={2.5}
            fill="url(#qp-area)"
            activeDot={{ r: 6, fill: '#fff', stroke: '#1F3FD1', strokeWidth: 2 }}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

function StatisticsCard() {
  const { data } = useData()
  const today = todaysTasks(data.tasks)
  const overdue = today.filter((t) => isOverdue(t)).length
  const completed = data.tasks.filter((t) => t.done).length
  const completedWeek = completedSince(data.tasks, subDays(new Date(), 7))
  const hours = totalHours(data.logs)
  const weekHours = hoursSince(data.logs, thisWeekStartISO())

  return (
    <Card className="flex min-w-0 flex-col gap-4">
      <CardHeader title="Statistics" meta={`This week · ${weekRangeLabel(new Date())}`} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          dark
          label="Today's tasks"
          value={today.length}
          caption={overdue ? `${overdue} overdue` : 'on track'}
          to="/tasks?filter=today"
        />
        <StatCard label="Completed tasks" value={completed} caption={`+${completedWeek} wk`} to="/tasks?filter=completed" />
        <StatCard label="Total hours" value={fmtHours(+hours.toFixed(1))} caption={`+${fmtHours(+weekHours.toFixed(1))} h`} to="/journal" />
      </div>
      <HoursChart />
    </Card>
  )
}

function SubjectsCard() {
  const { subjects } = useSubjects()
  const [q, setQ] = useState('')
  const shown = subjects.filter((s) => s.name.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <Card className="flex min-w-0 flex-1 flex-col gap-4">
      <CardHeader title="Subjects">
        <Link to="/settings#subjects" className="text-[13px] text-txt-secondary hover:text-ink">
          Manage
        </Link>
      </CardHeader>
      <label className="flex h-12 items-center gap-2.5 rounded-2xl border border-border bg-subtle px-4 focus-within:border-royal focus-within:bg-white">
        <Search className="size-[18px] text-txt-secondary" />
        <span className="sr-only">Find a subject</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Find a subject to study…"
          className="min-w-0 flex-1 bg-transparent text-[15px] placeholder:text-txt-tertiary focus:outline-none"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {shown.map((s) => (
          <Link key={s.id} to={`/journal?subject=${s.id}`}>
            <SubjectChip subject={s} className="hover:bg-subtle" />
          </Link>
        ))}
        {shown.length === 0 && <p className="text-[13px] text-txt-secondary">No subject matches “{q}”.</p>}
      </div>
    </Card>
  )
}

function MilestoneCard() {
  const { data } = useData()
  const target = data.profile.targetDate
  const days = daysUntil(target)
  return (
    <div className="relative flex min-h-[240px] w-full flex-col justify-between gap-3 overflow-hidden rounded-4xl bg-ink p-6 text-white sm:w-[260px] sm:shrink-0">
      <img src={decor} alt="" aria-hidden width={260} height={200} className="pointer-events-none absolute bottom-[-40px] left-0 w-full" />
      <div className="relative flex flex-col items-start gap-1.5">
        <Badge>Next milestone</Badge>
        <p className="text-2xl font-medium leading-[1.15] tracking-[-0.5px]">
          Applications
          <br />
          open
        </p>
      </div>
      <p className="relative flex items-baseline gap-1.5">
        <span className="tabular text-[44px] font-medium leading-[1.15] tracking-[-1.5px]">{days}</span>
        <span className="text-[13px] text-ink-muted">
          {days === 1 ? 'day' : 'days'} · {format(fromISODate(target), 'MMM d, yyyy')}
        </span>
      </p>
      <Button asChild variant="secondary" className="relative w-full">
        <Link to="/roadmap">Open roadmap</Link>
      </Button>
    </div>
  )
}

function ProfileCard() {
  const { data } = useData()
  const { profile } = data
  const [weekOffset, setWeekOffset] = useState(0)
  const [selected, setSelected] = useState(() => new Date())
  const [dialog, setDialog] = useState<{ open: boolean; initial?: SessionDraft }>({ open: false })
  const days = weekDays(addWeeks(new Date(), weekOffset))
  const selIso = toISODate(selected)
  const daySessions = data.sessions.filter((s) => s.date === selIso)
  const totalMin = daySessions.reduce((sum, s) => {
    const [sh, sm] = s.start.split(':').map(Number)
    const [eh, em] = s.end.split(':').map(Number)
    return sum + (eh * 60 + em - (sh * 60 + sm))
  }, 0)
  const days_ = streak(data.logs)

  const shiftWeek = (delta: number) => {
    const next = weekOffset + delta
    setWeekOffset(next)
    setSelected(next === 0 ? new Date() : weekDays(addWeeks(new Date(), next))[0])
  }

  return (
    <Card className="flex min-w-0 flex-col gap-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[32px] font-medium leading-[1.15] tracking-[-1px]">Profile</h2>
        <Button asChild variant="ghost" size="icon" aria-label="Edit profile">
          <Link to="/settings">
            <PenSquare />
          </Link>
        </Button>
      </div>

      <div className="flex items-center gap-5">
        <div className="grid size-[72px] shrink-0 place-items-center rounded-full border-2 border-royal bg-royal-50 text-2xl font-medium tracking-[-0.5px] text-royal sm:size-[88px]">
          {initials(profile.name)}
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="truncate text-lg font-medium tracking-[-0.2px]">{profile.name}</p>
            <Badge>{TRACK_LABEL[profile.track]} track</Badge>
          </div>
          {profile.goal && <InfoRow label="Target" value={profile.goal} />}
          {profile.school && <InfoRow label="School" value={profile.school} />}
          <InfoRow label="Streak" value={days_ ? `${pluralize(days_, 'day')} in a row` : 'Log a session to start one'} />
        </div>
      </div>

      <div className="flex items-center justify-between gap-1 rounded-3xl bg-ink p-3 sm:p-4">
        <button
          type="button"
          onClick={() => shiftWeek(-1)}
          aria-label="Previous week"
          className="grid size-9 shrink-0 place-items-center rounded-full text-white hover:bg-ink-soft"
        >
          <ChevronLeft className="size-[18px]" />
        </button>
        {days.map((d) => {
          const active = isSameDay(d, selected)
          const muted = !active && isWeekend(d)
          const hasSessions = data.sessions.some((s) => s.date === toISODate(d))
          return (
            <button
              key={d.toISOString()}
              type="button"
              onClick={() => setSelected(d)}
              aria-pressed={active}
              aria-label={format(d, 'EEEE, MMM d')}
              className="group flex min-w-0 flex-col items-center gap-2"
            >
              <span
                className={cn(
                  'relative grid size-9 place-items-center rounded-full text-[15px] font-medium transition-colors sm:size-11',
                  active ? 'bg-white text-ink' : 'bg-ink-soft group-hover:bg-[#33333d]',
                  muted ? 'text-ink-muted' : !active && 'text-white',
                )}
              >
                {format(d, 'd')}
                {hasSessions && !active && <span className="absolute bottom-1 size-1 rounded-full bg-royal-200" />}
              </span>
              <span className={cn('text-xs tracking-[0.1px]', active ? 'text-white' : 'text-ink-muted')}>{format(d, 'EEE')}</span>
            </button>
          )
        })}
        <button
          type="button"
          onClick={() => shiftWeek(1)}
          aria-label="Next week"
          className="grid size-9 shrink-0 place-items-center rounded-full text-white hover:bg-ink-soft"
        >
          <ChevronRight className="size-[18px]" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[15px] font-medium">
            {format(selected, 'EEEE, MMM d')} · {pluralize(daySessions.length, 'session')}
            {totalMin > 0 && <span className="font-normal text-txt-secondary"> · {formatMinutes(totalMin)}</span>}
          </p>
          <Button size="sm" onClick={() => setDialog({ open: true, initial: { date: selIso } })}>
            <Plus /> Add session
          </Button>
        </div>
        {daySessions.length === 0 ? (
          <EmptyState
            icon={CalendarPlus}
            title={isToday(selected) ? 'Nothing planned today' : 'Nothing planned'}
            description="Add a session to see it on the timeline. Tip: block your Zetamac drill first thing."
            action={
              <Button variant="secondary" size="sm" onClick={() => setDialog({ open: true, initial: { date: selIso } })}>
                <Plus /> Add session
              </Button>
            }
          />
        ) : (
          <DayTimeline
            sessions={daySessions}
            isToday={isToday(selected)}
            onSelect={(s) => setDialog({ open: true, initial: s })}
          />
        )}
      </div>
      <SessionDialog open={dialog.open} initial={dialog.initial} onOpenChange={(open) => setDialog((d) => ({ ...d, open }))} />
    </Card>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex min-w-0 gap-1.5 text-[13px] leading-[1.4]">
      <span className="shrink-0 font-medium">{label}:</span>
      <span className="truncate text-txt-secondary">{value}</span>
    </p>
  )
}

export default function Dashboard() {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,640fr)_minmax(0,632fr)]">
      <div className="flex min-w-0 flex-col gap-6">
        <StatisticsCard />
        <ContinueReadingCard />
        <div className="flex flex-col gap-6 sm:flex-row">
          <SubjectsCard />
          <MilestoneCard />
        </div>
      </div>
      <ProfileCard />
    </div>
  )
}
