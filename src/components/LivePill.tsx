import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Square } from 'lucide-react'
import { liveEnd, useLiveSession } from '@/data/live'
import { useData } from '@/data/hooks'
import { formatMinutes, minutesOf } from '@/lib/dates'
import { countedMinutes, sessionDate } from '@/lib/time'
import { useToast } from './ui/toast-context'

/** Global indicator + Stop for the session started with "▶ Start now". Keeps its end ~1 h ahead. */
export function LivePill() {
  const { live, stop, staleId, clearStale } = useLiveSession()
  const { upsert } = useData()
  const toast = useToast()
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    if (!live) return
    const t = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(t)
  }, [live])

  // Push the default end forward while the app stays open.
  useEffect(() => {
    if (!live) return
    const left = sessionDate(live.date, live.end).getTime() - now.getTime()
    if (left < 10 * 60_000) {
      const end = liveEnd(now)
      if (minutesOf(end) > minutesOf(live.end)) upsert('sessions', { ...live, end })
    }
  }, [live, now, upsert])

  // The live session ended on its own (tab closed past its default end, or it was edited).
  useEffect(() => {
    if (staleId) clearStale()
  }, [staleId, clearStale])

  if (!live) return null
  const elapsed = countedMinutes(live, now)
  return (
    <div className="flex shrink-0 items-center gap-2 rounded-full bg-ink py-1 pl-3 pr-1 text-white" role="status" aria-label="Session in progress">
      <span className="relative flex size-2.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-70" />
        <span className="relative inline-flex size-2.5 rounded-full bg-success" />
      </span>
      <Link to={`/calendar?date=${live.date}`} className="hidden max-w-[180px] truncate text-[13px] font-medium sm:block">
        {live.title}
      </Link>
      <span className="tabular text-[13px] text-ink-muted">{elapsed < 1 ? 'just started' : formatMinutes(elapsed)}</span>
      <button
        type="button"
        onClick={() => {
          stop(live)
          toast(
            elapsed < 1
              ? { title: 'Session discarded', description: 'It lasted less than a minute', tone: 'info' }
              : { title: 'Session stopped', description: `${live.title} · ${formatMinutes(elapsed)} in your calendar` },
          )
        }}
        className="flex h-8 items-center gap-1.5 rounded-full bg-white/10 px-3 text-[13px] hover:bg-white/20"
      >
        <Square className="size-3 fill-current" /> Stop
      </button>
    </div>
  )
}
