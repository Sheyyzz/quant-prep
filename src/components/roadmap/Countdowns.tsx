import { useEffect, useState } from 'react'
import { differenceInMinutes, format } from 'date-fns'
import { Eye, EyeOff, Flag, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useData } from '@/data/hooks'
import type { RoadmapCountdown } from '@/data/types'
import { fromISODate, isISODate, todayISO } from '@/lib/dates'
import { uid } from '@/lib/utils'

/** The countdowns of the roadmap side panel; in edit mode their title, date and subtitle are edited in place. */
export function Countdowns({ editing }: { editing: boolean }) {
  const { data, setRoadmap } = useData()
  const { countdowns, showCountdowns } = data.roadmap
  const set = (fn: (list: RoadmapCountdown[]) => RoadmapCountdown[]) => setRoadmap((r) => ({ ...r, countdowns: fn(r.countdowns) }))
  const setShown = (v: boolean) => setRoadmap((r) => ({ ...r, showCountdowns: v }))

  if (!showCountdowns && !editing) return null
  if (!showCountdowns)
    return (
      <section className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-border px-4 py-3 text-[13px] text-txt-secondary" aria-label="Countdowns (hidden)">
        Countdowns hidden
        <Button size="sm" variant="ghost" onClick={() => setShown(true)}>
          <Eye /> Show
        </Button>
      </section>
    )

  return (
    <div className="flex flex-col gap-3" data-countdowns>
      {countdowns.map((c) => (
        <CountdownCard
          key={c.id}
          c={c}
          editing={editing}
          onChange={(p) => set((l) => l.map((x) => (x.id === c.id ? { ...x, ...p } : x)))}
          onDelete={() => set((l) => l.filter((x) => x.id !== c.id))}
        />
      ))}
      {editing && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => set((l) => [...l, { id: uid('cd-'), title: 'New countdown', date: data.profile.targetDate || todayISO() }])}>
            <Plus /> Add countdown
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setShown(false)}>
            <EyeOff /> Hide countdowns
          </Button>
        </div>
      )}
    </div>
  )
}

function CountdownCard({ c, editing, onChange, onDelete }: { c: RoadmapCountdown; editing: boolean; onChange: (p: Partial<RoadmapCountdown>) => void; onDelete: () => void }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(t)
  }, [])
  const valid = isISODate(c.date)
  const total = valid ? Math.max(0, differenceInMinutes(fromISODate(c.date), now)) : 0
  const days = Math.floor(total / 1440)
  const hours = Math.floor((total % 1440) / 60)
  const mins = total % 60
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border p-5" aria-label={c.title || 'Countdown'}>
      {editing ? (
        <div className="flex items-center gap-2">
          <Flag className="size-4 shrink-0" aria-hidden />
          <Input aria-label="Countdown title" value={c.title} onChange={(e) => onChange({ title: e.target.value })} className="h-8 flex-1 text-[15px] font-semibold" placeholder="Applications open" />
          <Button variant="ghost" size="iconSm" aria-label={`Delete ${c.title || 'countdown'}`} className="text-txt-secondary hover:text-danger" onClick={onDelete}>
            <Trash2 />
          </Button>
        </div>
      ) : (
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <Flag className="size-4" aria-hidden /> {c.title}
        </h2>
      )}
      <div className="grid grid-cols-3 gap-2" role="timer" aria-label={`${days} days, ${hours} hours, ${mins} minutes left`}>
        {(
          [
            [days, 'days'],
            [hours, 'hours'],
            [mins, 'min'],
          ] as const
        ).map(([v, l]) => (
          <div key={l} className="rounded-md bg-subtle py-3 text-center">
            <p className="tabular text-[28px] font-semibold leading-none">{String(v).padStart(2, '0')}</p>
            <p className="mt-1.5 text-xs text-txt-secondary">{l}</p>
          </div>
        ))}
      </div>
      {editing ? (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-2">
          <Input aria-label="Countdown date" type="date" value={c.date} onChange={(e) => e.target.value && onChange({ date: e.target.value })} className="h-8 text-xs" />
          <Input aria-label="Countdown subtitle" value={c.subtitle ?? ''} placeholder="Subtitle (optional)" onChange={(e) => onChange({ subtitle: e.target.value || undefined })} className="h-8 text-xs" />
        </div>
      ) : (
        <p className="text-xs text-txt-secondary">
          {valid ? `Target: ${format(fromISODate(c.date), 'MMMM d, yyyy')}` : 'No date'}
          {c.subtitle ? ` · ${c.subtitle}` : ''}
        </p>
      )}
    </section>
  )
}
