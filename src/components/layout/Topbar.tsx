import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { Bell, BookOpen, Calendar, CheckSquare, ChevronDown, MessageSquare, Search } from 'lucide-react'
import mark from '@/assets/mark.svg'
import { useData, useSubjects } from '@/data/hooks'
import { fromISODate } from '@/lib/dates'
import { todaysTasks } from '@/lib/stats'
import { cn, initials } from '@/lib/utils'
import { SubjectDot } from '../SubjectChip'

type Result = { key: string; kind: 'Task' | 'Session' | 'Subject'; label: string; sub: string; to: string; color?: string }

function GlobalSearch() {
  const { data } = useData()
  const { get } = useSubjects()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(0)
  const ref = useRef<HTMLDivElement>(null)

  const results = useMemo<Result[]>(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return []
    const out: Result[] = []
    for (const s of data.subjects)
      if (s.name.toLowerCase().includes(needle))
        out.push({ key: s.id, kind: 'Subject', label: s.name, sub: 'Subject', to: '/journal', color: s.color })
    for (const t of data.tasks)
      if (t.title.toLowerCase().includes(needle))
        out.push({
          key: t.id,
          kind: 'Task',
          label: t.title,
          sub: `${t.done ? 'Done' : 'Task'}${t.dueDate ? ` · due ${format(fromISODate(t.dueDate), 'MMM d')}` : ''}`,
          to: '/tasks',
          color: get(t.subjectId).color,
        })
    for (const s of data.sessions)
      if (s.title.toLowerCase().includes(needle))
        out.push({
          key: s.id,
          kind: 'Session',
          label: s.title,
          sub: `Session · ${format(fromISODate(s.date), 'EEE, MMM d')} · ${s.start}`,
          to: `/calendar?date=${s.date}`,
          color: get(s.subjectId).color,
        })
    return out.slice(0, 8)
  }, [q, data, get])

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  const go = (r: Result) => {
    navigate(r.to)
    setOpen(false)
    setQ('')
  }

  return (
    <div ref={ref} className="relative min-w-0 flex-1">
      <label className="flex h-[52px] items-center gap-2.5 rounded-2xl border border-border bg-white px-4 focus-within:border-royal focus-within:ring-2 focus-within:ring-royal/15">
        <Search className="size-[18px] shrink-0 text-txt-secondary" />
        <span className="sr-only">Search</span>
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
            setCursor(0)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setCursor((c) => Math.min(c + 1, results.length - 1))
            else if (e.key === 'ArrowUp') setCursor((c) => Math.max(c - 1, 0))
            else if (e.key === 'Enter' && results[cursor]) go(results[cursor])
            else if (e.key === 'Escape') setOpen(false)
          }}
          placeholder="What are you looking for? Tasks, sessions, subjects…"
          className="min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-txt-tertiary focus:outline-none"
        />
      </label>
      {open && q.trim() && (
        <div className="absolute inset-x-0 top-[60px] z-30 overflow-hidden rounded-3xl border border-border bg-white p-2 shadow-card">
          {results.length === 0 ? (
            <p className="px-3 py-4 text-[13px] text-txt-secondary">No results for “{q}”.</p>
          ) : (
            results.map((r, i) => {
              const Icon = r.kind === 'Task' ? CheckSquare : r.kind === 'Session' ? Calendar : BookOpen
              return (
                <button
                  key={r.key}
                  type="button"
                  onMouseEnter={() => setCursor(i)}
                  onClick={() => go(r)}
                  className={cn('flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left', i === cursor && 'bg-subtle')}
                >
                  <Icon className="size-4 shrink-0 text-txt-secondary" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{r.label}</span>
                    <span className="block truncate text-xs text-txt-secondary">{r.sub}</span>
                  </span>
                  {r.color && <SubjectDot color={r.color} />}
                </button>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}

const iconBtn =
  'relative grid size-11 shrink-0 place-items-center rounded-full border border-border bg-white text-ink transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal/30 [&_svg]:size-5'

export function Topbar() {
  const { data } = useData()
  const due = todaysTasks(data.tasks).length

  return (
    <header className="flex items-center gap-3 lg:[html[data-reader-focus]_&]:hidden">
      <Link to="/" aria-label="Quant Prep home" className="shrink-0 lg:hidden">
        <img src={mark} width={40} height={40} alt="" />
      </Link>
      <GlobalSearch />
      <Link to="/tasks?filter=today" className={cn(iconBtn, 'hidden sm:grid')} aria-label={`${due} tasks due today`} title="Today's tasks">
        <Bell strokeWidth={2} />
        {due > 0 && <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-danger ring-2 ring-white" />}
      </Link>
      <Link to="/journal" className={cn(iconBtn, 'hidden sm:grid')} aria-label="Journal" title="Journal">
        <MessageSquare strokeWidth={2} />
      </Link>
      <Link
        to="/settings"
        aria-label="Profile & settings"
        className="flex shrink-0 items-center gap-2 rounded-full border border-border bg-white py-1 pl-1 pr-3 transition-colors hover:bg-subtle"
      >
        <span className="grid size-11 place-items-center rounded-full border-2 border-white bg-royal-50 text-[13px] font-medium text-royal">
          {initials(data.profile.name)}
        </span>
        <ChevronDown className="size-[18px] text-ink" />
      </Link>
    </header>
  )
}
