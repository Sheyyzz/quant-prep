import { useEffect, useMemo, useRef, useState } from 'react'
import { useSubjects } from '@/data/hooks'
import type { Session } from '@/data/types'
import { formatTimeRange, minutesOf } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { SubjectDot } from './SubjectChip'

const ROW_H = 132
const CARD_MIN_W = 150

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(560)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

function hourLabel(h: number) {
  const suffix = h < 12 || h === 24 ? 'am' : 'pm'
  const v = h % 12 === 0 ? 12 : h % 12
  return `${v} ${suffix}`
}

/** Horizontal hour grid with session cards (Dashboard “Timeline grid”). */
export function DayTimeline({
  sessions,
  isToday,
  onSelect,
}: {
  sessions: Session[]
  isToday: boolean
  onSelect: (s: Session) => void
}) {
  const { get } = useSubjects()
  const [ref, width] = useWidth<HTMLDivElement>()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(t)
  }, [])
  const nowMin = now.getHours() * 60 + now.getMinutes()

  const sorted = useMemo(() => [...sessions].sort((a, b) => a.start.localeCompare(b.start)), [sessions])

  // Visible range: 9 am – 5 pm by default, widened to fit sessions.
  const startH = Math.min(9, ...sorted.map((s) => Math.floor(minutesOf(s.start) / 60)))
  const endH = Math.max(17, ...sorted.map((s) => Math.ceil(minutesOf(s.end) / 60)))
  const hours = Array.from({ length: endH - startH + 1 }, (_, i) => startH + i)
  const inner = Math.max(width - 20, 200)
  const x = (min: number) => 10 + ((min - startH * 60) / ((endH - startH) * 60)) * inner

  // Lane assignment so cards never overlap.
  const placed = useMemo(() => {
    const laneEnds: number[] = []
    return sorted.map((s) => {
      const left = Math.min(x(minutesOf(s.start)) - 10, width - CARD_MIN_W)
      const w = Math.max(x(minutesOf(s.end)) - x(minutesOf(s.start)), CARD_MIN_W)
      let lane = laneEnds.findIndex((end) => end + 8 <= left)
      if (lane === -1) lane = laneEnds.length
      laneEnds[lane] = left + w
      return { s, left: Math.max(0, left), w, lane }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sorted, width, startH, endH])

  const lanes = Math.max(2, ...placed.map((p) => p.lane + 1))
  const height = 44 + lanes * ROW_H
  const accentId =
    (isToday && (sorted.find((s) => minutesOf(s.start) <= nowMin && nowMin < minutesOf(s.end)) ?? sorted.find((s) => minutesOf(s.start) > nowMin))?.id) ||
    undefined
  const showNow = isToday && nowMin >= startH * 60 && nowMin <= endH * 60

  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-1 scrollbar-thin">
      <div ref={ref} className="relative min-w-[520px]" style={{ height }}>
        {hours.map((h, i) => (
          <div key={h} className="absolute top-0" style={{ left: x(h * 60) - 10 }}>
            <span className={cn('block whitespace-nowrap text-xs tracking-[0.1px] text-txt-secondary', i === hours.length - 1 && '-translate-x-1/2')}>
              {hourLabel(h)}
            </span>
          </div>
        ))}
        {hours.map((h) => (
          <div
            key={`l${h}`}
            aria-hidden
            className="absolute bottom-0 top-7 border-l border-dashed border-[#D5D8E4]"
            style={{ left: x(h * 60) }}
          />
        ))}
        {showNow && (
          <>
            <div aria-hidden className="absolute bottom-0 top-7 border-l border-dashed border-ink" style={{ left: x(nowMin) }} />
            <span
              className="absolute -top-1 z-10 -translate-x-1/2 rounded-full bg-ink px-2.5 py-1 text-xs tracking-[0.1px] text-white tabular"
              style={{ left: x(nowMin) }}
            >
              {String(now.getHours()).padStart(2, '0')}:{String(now.getMinutes()).padStart(2, '0')}
            </span>
          </>
        )}
        {placed.map(({ s, left, w, lane }) => {
          const subject = get(s.subjectId)
          const accent = s.id === accentId
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelect(s)}
              className={cn(
                'absolute flex flex-col items-start gap-2 rounded-2xl p-4 text-left transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal/40',
                accent ? 'bg-royal text-white' : 'bg-white text-ink shadow-card',
              )}
              style={{ left, width: Math.min(w, 220), top: 44 + lane * ROW_H }}
            >
              <span className="flex w-full items-center gap-2">
                <SubjectDot color={accent ? '#fff' : subject.color} />
                <span className="line-clamp-2 text-[13px] font-medium leading-[1.4]">{s.title}</span>
              </span>
              <span className={cn('text-xs tracking-[0.1px]', accent ? 'text-white' : 'text-txt-secondary')}>
                {formatTimeRange(s.start, s.end)}
              </span>
              <span className={cn('text-xs tracking-[0.1px]', accent ? 'text-white' : 'text-royal')}>{subject.name}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
