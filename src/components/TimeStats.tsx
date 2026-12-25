import type { ReactNode } from 'react'
import { Flame, X } from 'lucide-react'
import { useData, useSubjects } from '@/data/hooks'
import { subjectColors } from '@/lib/colors'
import { formatHM, formatMinutes } from '@/lib/dates'
import { doneTime, goalLabel, streak, type RangeTotals } from '@/lib/time'
import { cn, pluralize } from '@/lib/utils'

/** The blue → violet gradient of goal bars (Figma “Calendar redesign”). */
export const GOAL_GRADIENT = 'linear-gradient(90deg, #1F3FD1, #8B5CF6)'

/** Thin goal bar in the blue → violet gradient. */
export function GoalBar({ value, className, label = 'Goal progress' }: { value: number; className?: string; label?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)))
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('block h-1.5 overflow-hidden rounded-full bg-callout', className)}
    >
      <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: GOAL_GRADIENT }} />
    </span>
  )
}

/**
 * Calendar side panel: total vs goal for the range (week, day or month), streak, sessions done and
 * hours by subject — one bar per subject, in the subject's gradient.
 */
export function CalendarPanel({
  title,
  totals,
  from,
  to,
  now,
  onClose,
  children,
}: {
  title: string
  totals: RangeTotals
  from: string
  to: string
  now: Date
  onClose: () => void
  children?: ReactNode
}) {
  const { data } = useData()
  const { subjects } = useSubjects()
  const s = streak(data.sessions, now)
  const mins = doneTime(data.sessions, now, { from, to }).bySubject
  const rows = subjects
    .map((sub) => ({ sub, m: mins.get(sub.id) ?? 0 }))
    .filter((r) => r.m > 0)
    .sort((a, b) => b.m - a.m)
  const max = Math.max(1, ...rows.map((r) => r.m))
  return (
    <aside aria-label="Calendar summary" data-calendar-panel className="flex min-w-0 flex-col gap-5 rounded-xl border border-border bg-white p-5">
      {children}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          title="Close panel"
          className="grid size-7 place-items-center rounded-md text-txt-secondary hover:bg-hover hover:text-ink"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="flex flex-col gap-3">
        <p className="tabular text-[34px] font-semibold leading-none tracking-[-1px]" data-panel-total>
          {formatMinutes(totals.total)}
          {totals.goalMin > 0 && <span className="text-[13px] font-normal tracking-normal text-txt-secondary"> / {goalLabel(totals.goalMin)}</span>}
        </p>
        {totals.goalMin > 0 && <GoalBar value={totals.total / totals.goalMin} />}
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-txt-secondary">
          <span className="flex items-center gap-1">
            <Flame className="size-3.5 text-[#E58A00]" aria-hidden /> Streak {pluralize(s, 'day')}
          </span>
          <span>{pluralize(totals.sessionsDone, 'session')} done</span>
        </p>
      </div>
      <section className="flex flex-col gap-3">
        <h3 className="text-[13px] font-semibold">Hours by subject</h3>
        {rows.length === 0 ? (
          <p className="text-[13px] text-txt-secondary">No done time in this range yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {rows.map((r) => (
              <li key={r.sub.id} className="flex flex-col gap-1.5" data-subject-row={r.sub.id}>
                <span className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="min-w-0 truncate" title={r.sub.name}>
                    {r.sub.name}
                  </span>
                  <span className="tabular shrink-0 text-txt-secondary">{formatHM(r.m)}</span>
                </span>
                <span className="block h-1 overflow-hidden rounded-full bg-callout" aria-hidden>
                  <span className="block h-full rounded-full" style={{ width: `${(r.m / max) * 100}%`, background: subjectColors(r.sub.color).gradient }} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  )
}
