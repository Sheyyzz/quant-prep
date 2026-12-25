import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { BookOpen, Calendar, CheckSquare, Play, Search } from 'lucide-react'
import { useData, useSubjects } from '@/data/hooks'
import { useLiveSession } from '@/data/live'
import { formatTime, fromISODate } from '@/lib/dates'
import { cn, initials } from '@/lib/utils'
import { LivePill } from '../LivePill'
import { SubjectDot } from '../SubjectChip'
import { useToast } from '../ui/toast-context'
import { NAV } from './nav'
import { useSidebarCollapsed } from './sidebarState'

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
        out.push({ key: s.id, kind: 'Subject', label: s.name, sub: 'Subject', to: '/calendar', color: s.color })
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
          sub: `Session · ${format(fromISODate(s.date), 'EEE, MMM d')} · ${formatTime(s.start)}`,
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
    <div ref={ref} className="relative min-w-0 flex-1 sm:max-w-[280px]">
      <label className="flex h-8 items-center gap-2 rounded-md bg-subtle px-2.5 focus-within:bg-white focus-within:ring-2 focus-within:ring-royal/20">
        <Search className="size-4 shrink-0 text-txt-tertiary" />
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
          placeholder="Search tasks, sessions, subjects…"
          className="min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-txt-tertiary focus:outline-none"
        />
      </label>
      {open && q.trim() && (
        <div className="absolute right-0 top-10 z-30 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-lg bg-white p-1 shadow-card">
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
                  className={cn('flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left', i === cursor && 'bg-hover')}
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

export function Topbar() {
  const { data } = useData()
  const { pathname } = useLocation()
  const { live, start } = useLiveSession()
  const { collapsed } = useSidebarCollapsed()
  const toast = useToast()
  const page = pathname.startsWith('/settings')
    ? 'Settings'
    : (NAV.find((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)))?.label ?? 'Quant Prep')

  const startNow = () => {
    const s = start({ title: 'Study session', subjectId: data.subjects[0]?.id ?? '' })
    if (s) toast({ title: 'Session started', description: 'It lands in your calendar — press Stop when you finish', tone: 'info' })
  }

  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex min-h-12 items-center gap-2 border-b border-transparent bg-white/95 px-4 py-2 backdrop-blur sm:gap-3 lg:[html[data-reader-focus]_&]:hidden',
        // Leave room for the sidebar's logo, which fades in at the top-left corner when the sidebar is closed.
        collapsed && 'lg:pl-16',
      )}
    >
      <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-sm sm:flex">
        <span className="text-txt-secondary">Study</span>
        <span className="text-txt-tertiary">/</span>
        <span className="truncate text-ink">{page}</span>
      </nav>
      <div className="hidden flex-1 sm:block" />
      <GlobalSearch />
      {live ? (
        <LivePill />
      ) : (
        <button
          type="button"
          onClick={startNow}
          className="flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border px-2.5 text-sm font-medium text-ink hover:bg-hover"
        >
          <Play className="size-3.5" /> <span className="hidden sm:inline">Start session</span>
        </button>
      )}
      <Link
        to="/settings"
        aria-label="Profile & settings"
        className="grid size-8 shrink-0 place-items-center rounded-md bg-callout text-xs font-medium text-ink hover:bg-hover"
      >
        {initials(data.profile.name)}
      </Link>
    </header>
  )
}
