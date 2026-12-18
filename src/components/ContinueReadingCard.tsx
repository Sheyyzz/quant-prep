import { Link } from 'react-router-dom'
import { BookOpen, Play } from 'lucide-react'
import { bookStats, flatProblems, GREEN_BOOK, STATUS_LABEL, statusMap } from '@/data/books'
import { useData } from '@/data/hooks'
import { formatMinutes } from '@/lib/dates'
import { Button } from './ui/button'
import { Card } from './ui/card'

/** Dashboard: current problem in the Green Book + overall progress. */
export function ContinueReadingCard() {
  const { data } = useData()
  const book = GREEN_BOOK
  const progress = data.books[book.id]
  const stats = bookStats(book, progress)
  const pct = stats.total ? Math.round((stats.solved / stats.total) * 100) : 0
  const current = flatProblems(book).find((p) => p.id === progress?.currentProblemId)
  const status = current ? (statusMap(progress).get(current.id) ?? 'todo') : undefined

  return (
    <Card className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
      <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-royal-50 text-royal">
        <BookOpen className="size-[22px]" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-txt-secondary">{current ? 'Continue reading · Green Book' : 'Library · Green Book'}</p>
        {current ? (
          <p className="truncate text-[15px] font-medium">
            {current.title}
            <span className="font-normal text-txt-secondary">
              {' '}
              · Ch. {current.chapter.id} › {current.section.id} · p. {current.page}
              {status && status !== 'todo' ? ` · ${STATUS_LABEL[status]}` : ''}
            </span>
          </p>
        ) : (
          <p className="text-[15px] font-medium">Load your copy and track every problem</p>
        )}
        <div className="mt-2 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-royal-50" role="progressbar" aria-label="Green Book progress" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-royal" style={{ width: `${pct}%` }} />
          </div>
          <span className="tabular whitespace-nowrap text-xs text-txt-secondary">
            {pct}% · {stats.solved}/{stats.total}
            {progress?.readingSeconds ? ` · ${formatMinutes(Math.round(progress.readingSeconds / 60))} read` : ''}
          </span>
        </div>
      </div>
      <Button asChild variant={current ? 'dark' : 'secondary'} className="shrink-0">
        <Link to="/library">
          <Play /> {current ? 'Resume' : 'Open library'}
        </Link>
      </Button>
    </Card>
  )
}
