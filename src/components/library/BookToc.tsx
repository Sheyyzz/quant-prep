import { useEffect, useState } from 'react'
import { Check, ChevronRight, Eye, SkipForward } from 'lucide-react'
import { bookStats, flatProblems, nextStatus, STATUS_LABEL, statusMap, type BookIndex, type Status } from '@/data/books'
import type { BookProgress } from '@/data/types'
import { formatMinutes } from '@/lib/dates'
import { cn } from '@/lib/utils'

export function StatusIcon({ status, className }: { status: Status; className?: string }) {
  const base = cn('grid size-5 shrink-0 place-items-center rounded-full border', className)
  if (status === 'solved') return <span className={cn(base, 'border-success bg-success text-white')}><Check className="size-3" strokeWidth={3} /></span>
  if (status === 'review') return <span className={cn(base, 'border-warning bg-[#FDF3E3] text-warning')}><Eye className="size-3" /></span>
  if (status === 'skipped') return <span className={cn(base, 'border-[#C9CCDA] bg-subtle text-txt-tertiary')}><SkipForward className="size-3" /></span>
  return <span className={cn(base, 'border-[#C9CCDA] bg-white')} />
}

export function BookToc({
  book,
  progress,
  currentChapterId,
  onOpenProblem,
  onSetStatus,
}: {
  book: BookIndex
  progress?: BookProgress
  currentChapterId?: string
  onOpenProblem: (problemId: string) => void
  onSetStatus: (problemId: string, status: Status) => void
}) {
  const stats = bookStats(book, progress)
  const map = statusMap(progress)
  const problems = flatProblems(book)
  const [open, setOpen] = useState<Set<string>>(() => new Set([currentChapterId ?? book.chapters[0].id]))
  // Follow the reader: open the chapter being read.
  useEffect(() => {
    if (currentChapterId) setOpen((s) => (s.has(currentChapterId) ? s : new Set(s).add(currentChapterId)))
  }, [currentChapterId])
  const pct = stats.total ? Math.round((stats.solved / stats.total) * 100) : 0
  const toggle = (id: string) =>
    setOpen((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-medium tracking-[-0.2px]">Contents</h2>
          <span className="tabular text-[13px] text-txt-secondary">
            {stats.solved}/{stats.total} sections
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-royal-50" role="progressbar" aria-label="Book progress" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-royal transition-[width] duration-500" style={{ width: `${pct}%` }} />
          </div>
          <span className="tabular text-[13px] font-medium">{pct}%</span>
        </div>
        <p className="text-xs text-txt-secondary">Reading time · {formatMinutes(Math.round((progress?.readingSeconds ?? 0) / 60))}</p>
      </div>
      <div className="-mr-2 flex max-h-[60vh] min-h-0 flex-1 flex-col gap-1 overflow-y-auto pr-2 scrollbar-thin xl:max-h-none">
        {book.chapters.map((c) => {
          const cs = stats.byChapter.find((x) => x.chapter.id === c.id)!
          const isOpen = open.has(c.id)
          return (
            <section key={c.id} className="rounded-2xl border border-border">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggle(c.id)}
                className={cn('flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left hover:bg-subtle', c.id === currentChapterId && 'bg-royal-50/60')}
              >
                <ChevronRight className={cn('size-4 shrink-0 text-txt-secondary transition-transform', isOpen && 'rotate-90')} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">
                    {c.id}. {c.title}
                  </span>
                  <span className="mt-1 flex items-center gap-2">
                    <span className="h-1 flex-1 overflow-hidden rounded-full bg-royal-50">
                      <span className="block h-full rounded-full bg-royal" style={{ width: `${cs.total ? (cs.solved / cs.total) * 100 : 0}%` }} />
                    </span>
                    <span className="tabular text-[11px] text-txt-secondary">
                      {cs.solved}/{cs.total}
                    </span>
                  </span>
                </span>
              </button>
              {isOpen && (
                <div className="flex flex-col gap-2 px-2 pb-2">
                  {c.sections.map((s) => (
                    <div key={s.id}>
                      {s.title !== c.title && (
                        <p className="px-1 pb-1 pt-1.5 text-xs font-medium text-txt-secondary">
                          {s.id} {s.title} <span className="font-normal text-txt-tertiary">· p. {s.page}</span>
                        </p>
                      )}
                      {s.problems.length === 0 && <p className="px-1 text-xs text-txt-tertiary">No sub-headings listed.</p>}
                      <ul>
                        {problems
                          .filter((p) => p.section.id === s.id)
                          .map((p) => {
                            const st = map.get(p.id) ?? 'todo'
                            const current = progress?.currentProblemId === p.id
                            return (
                              <li key={p.id} className={cn('flex items-center gap-2 rounded-xl px-1 py-1', current && 'bg-royal-50')}>
                                <button
                                  type="button"
                                  onClick={() => onSetStatus(p.id, nextStatus(st))}
                                  aria-label={`${p.title}: ${STATUS_LABEL[st]}. Change status`}
                                  title={`${STATUS_LABEL[st]} — click to change`}
                                  className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal/40"
                                >
                                  <StatusIcon status={st} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenProblem(p.id)}
                                  className={cn(
                                    'min-w-0 flex-1 truncate text-left text-[13px] hover:text-royal',
                                    current && 'font-medium text-royal',
                                    st === 'skipped' && 'text-txt-tertiary line-through',
                                  )}
                                >
                                  {p.title}
                                </button>
                                <span className="tabular shrink-0 text-[11px] text-txt-tertiary">p. {p.page}</span>
                              </li>
                            )
                          })}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
