import { addDays, format, isSameWeek, startOfMonth, startOfWeek, endOfMonth, endOfWeek, subWeeks } from 'date-fns'
import { useData, useSubjects } from '@/data/hooks'
import { formatMinutes, todayISO, toISODate, WEEK_OPTS } from '@/lib/dates'
import { doneTime, streak } from '@/lib/time'
import { cn } from '@/lib/utils'
import { SubjectDot } from './SubjectChip'

/** Former Journal stats, now derived from calendar sessions. Shown in the Calendar side panel. */

function hm(min: number) {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${h}h ${String(m).padStart(2, '0')}m`
}

/** Week or month total vs the weekly goal, plus streak. */
export function TimeSummary({ view, anchor, now }: { view: 'month' | 'week'; anchor: Date; now: Date }) {
  const { data } = useData()
  const from = toISODate(view === 'week' ? startOfWeek(anchor, WEEK_OPTS) : startOfMonth(anchor))
  const to = toISODate(view === 'week' ? endOfWeek(anchor, WEEK_OPTS) : endOfMonth(anchor))
  const total = doneTime(data.sessions, now, { from, to }).total
  const goalH = data.profile.weeklyGoalHours
  // Monthly goal = weekly goal × weeks in the month (approx.)
  const goalMin = goalH ? Math.round(goalH * 60 * (view === 'week' ? 1 : (endOfMonth(anchor).getDate() / 7))) : 0
  const s = streak(data.sessions, now)
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-ink p-4 text-white">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] text-ink-muted">{view === 'week' ? (isSameWeek(anchor, now, WEEK_OPTS) ? 'This week' : `Week of ${format(startOfWeek(anchor, WEEK_OPTS), 'MMM d')}`) : format(anchor, 'MMMM yyyy')}</span>
        <span className="text-xs text-ink-muted">Streak · {s} {s === 1 ? 'day' : 'days'}</span>
      </div>
      <p className="tabular text-[28px] font-medium leading-none tracking-[-1px]">
        {formatMinutes(total)}
        {goalMin ? <span className="text-[15px] font-normal text-ink-muted"> / {Math.round(goalMin / 60)} h</span> : null}
      </p>
      {goalMin > 0 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-ink-soft" role="progressbar" aria-label="Goal progress" aria-valuenow={Math.round((total / goalMin) * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-royal-200" style={{ width: `${Math.min(100, (total / goalMin) * 100)}%` }} />
        </div>
      )}
    </div>
  )
}

export function SubjectBreakdown({ from, to, now }: { from?: string; to?: string; now: Date }) {
  const { data } = useData()
  const { subjects } = useSubjects()
  const mins = doneTime(data.sessions, now, { from, to }).bySubject
  const total = [...mins.values()].reduce((a, b) => a + b, 0)
  const rows = subjects.map((s) => ({ s, m: mins.get(s.id) ?? 0 })).sort((a, b) => b.m - a.m)
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[15px] font-medium">Hours by subject</h2>
      {total === 0 ? (
        <p className="text-[13px] text-txt-secondary">No done time in this range yet.</p>
      ) : (
        <>
          <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Share of hours by subject">
            {rows
              .filter((r) => r.m)
              .map((r) => (
                <div key={r.s.id} style={{ width: `${(r.m / total) * 100}%`, background: r.s.color }} />
              ))}
          </div>
          <ul className="flex flex-col gap-2">
            {rows.map((r) => (
              <li key={r.s.id} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2">
                  <SubjectDot color={r.s.color} />
                  {r.s.name}
                </span>
                <span className="tabular font-medium">{hm(r.m)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

const LEVELS = ['#F4F5FA', '#DCE3FB', '#B6C4F6', '#8098EE', '#4A68E0', '#1F3FD1']

export function Heatmap({ now, weeks = 12 }: { now: Date; weeks?: number }) {
  const { data } = useData()
  const byDate = doneTime(data.sessions, now).byDate
  const start = startOfWeek(subWeeks(now, weeks - 1), WEEK_OPTS)
  const today = todayISO()
  const level = (m: number) => (m === 0 ? 0 : m < 30 ? 1 : m < 60 ? 2 : m < 120 ? 3 : m < 180 ? 4 : 5)
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-medium">Activity</h2>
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
              className={cn('aspect-square rounded-[4px]', future && 'opacity-0')}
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
    </section>
  )
}
