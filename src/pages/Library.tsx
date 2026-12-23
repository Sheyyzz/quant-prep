import { startOfDay } from 'date-fns'
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { AlertTriangle, BookOpen, ChevronRight, FileUp, Lock, Maximize, Minimize, PanelRightClose, PanelRightOpen, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { BookToc, StatusIcon } from '@/components/library/BookToc'
import { PdfViewer } from '@/components/library/PdfViewer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useToast } from '@/components/ui/toast-context'
import {
  chapterSubject,
  flatProblems,
  GREEN_BOOK,
  locate,
  STATUS_LABEL,
  STATUSES,
  statusMap,
  toPdf,
  type Status,
} from '@/data/books'
import { useData } from '@/data/hooks'
import type { BookProgress } from '@/data/types'
import { minutesOf, toISODate } from '@/lib/dates'
import { hhmmOf, sessionDate } from '@/lib/time'
import { BOOK_PDF_KEY, deleteFile, getFile, putFile } from '@/lib/idb'
import { cn, uid } from '@/lib/utils'

const book = GREEN_BOOK
const MAX_PDF_BYTES = 300 * 1024 * 1024
const READING_MIN_SEC = 5 * 60
const READING_GAP_MIN = 10

type PdfState = { kind: 'loading' } | { kind: 'none' } | { kind: 'ready'; blob: Blob } | { kind: 'error'; message: string }

/**
 * Counts active reading time: the PDF is open, the tab is visible and the window focused.
 * Flushes to storage every 30 s and when leaving.
 */
function useReadingTimer(active: boolean, flush: (seconds: number) => void) {
  const [session, setSession] = useState(0)
  const pending = useRef(0)
  const flushRef = useRef(flush)
  flushRef.current = flush

  useEffect(() => {
    if (!active) return
    const t = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || !document.hasFocus()) return
      pending.current++
      setSession((s) => s + 1)
      if (pending.current >= 30) {
        flushRef.current(pending.current)
        pending.current = 0
      }
    }, 1000)
    return () => {
      window.clearInterval(t)
      if (pending.current) flushRef.current(pending.current)
      pending.current = 0
    }
  }, [active])

  return [session, setSession] as const
}

export default function LibraryPage() {
  const { data, setBookProgress, upsert } = useData()
  const toast = useToast()
  const progress: BookProgress | undefined = data.books[book.id]
  const [pdf, setPdf] = useState<PdfState>({ kind: 'loading' })
  const [numPages, setNumPages] = useState<number | null>(null)
  const [pdfPage, setPdfPage] = useState(progress?.lastPdfPage ?? toPdf(book, 1))
  const [jump, setJump] = useState<{ page: number; nonce: number } | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [drag, setDrag] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    getFile(BOOK_PDF_KEY(book.id))
      .then((blob) => setPdf(blob ? { kind: 'ready', blob } : { kind: 'none' }))
      .catch((e: Error) => setPdf({ kind: 'error', message: e.message }))
  }, [])

  const loc = useMemo(() => locate(book, pdfPage), [pdfPage])
  const statuses = statusMap(progress)
  const problems = flatProblems(book)
  const current = problems.find((p) => p.id === progress?.currentProblemId)

  // Reading time. Active reading blocks of 5 min or more become (or extend) a past
  // "Reading · Green Book" session in the calendar; gaps under 10 min are merged.
  const sessionsRef = useRef(data.sessions)
  sessionsRef.current = data.sessions
  const block = useRef<{ id?: string; start: Date; last: Date; active: number } | null>(null)
  const subjectFor = useCallback(
    (chapterId?: string) => {
      const id = chapterSubject(book.id, chapterId)
      return data.subjects.some((s) => s.id === id) ? id : (data.subjects.find((s) => s.id === 'sub-prob') ?? data.subjects[0])?.id
    },
    [data.subjects],
  )
  const chapterRef = useRef<string | undefined>(undefined)
  chapterRef.current = loc.chapter?.id
  const flushReading = useCallback(
    (seconds: number) => {
      setBookProgress(book.id, (p) => ({ ...p, readingSeconds: p.readingSeconds + seconds }))
      const now = new Date()
      const b = block.current
      if (!b || now.getTime() - b.last.getTime() > (READING_GAP_MIN * 60 + seconds) * 1000 || toISODate(b.start) !== toISODate(now)) {
        const start = new Date(Math.max(now.getTime() - seconds * 1000, startOfDay(now).getTime()))
        block.current = { start, last: now, active: seconds }
      } else {
        b.last = now
        b.active += seconds
      }
      const cur = block.current!
      if (cur.active < READING_MIN_SEC) return
      const subjectId = subjectFor(chapterRef.current)
      if (!subjectId) return
      const date = toISODate(cur.start)
      if (!cur.id) {
        // Extend a reading session that ended less than 10 min before this block started.
        const startMin = minutesOf(hhmmOf(cur.start))
        const prev = sessionsRef.current.find(
          (s) => s.source === 'reading' && s.date === date && !s.skipped && startMin - minutesOf(s.end) >= -1 && startMin - minutesOf(s.end) < READING_GAP_MIN,
        )
        if (prev) {
          cur.id = prev.id
          cur.start = sessionDate(prev.date, prev.start)
        } else cur.id = uid('s-')
      }
      const existing = sessionsRef.current.find((s) => s.id === cur.id)
      upsert('sessions', {
        id: cur.id,
        title: existing?.title ?? 'Reading · Green Book',
        date,
        start: hhmmOf(cur.start),
        end: hhmmOf(now),
        subjectId: existing?.subjectId ?? subjectId,
        notes: existing?.notes,
        source: 'reading',
      })
    },
    [setBookProgress, subjectFor, upsert],
  )
  useReadingTimer(pdf.kind === 'ready', flushReading)

  // Position tracking
  const saveTimer = useRef<number | undefined>(undefined)
  const onPageChange = useCallback(
    (n: number) => {
      setPdfPage(n)
      window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => {
        const here = locate(book, n)
        setBookProgress(book.id, (p) => {
          const keep = here.problems.some((x) => x.id === p.currentProblemId)
          return { ...p, lastPdfPage: n, currentProblemId: keep ? p.currentProblemId : (here.problems[0]?.id ?? p.currentProblemId) }
        })
      }, 400)
    },
    [setBookProgress],
  )
  useEffect(() => () => window.clearTimeout(saveTimer.current), [])

  const setStatus = (problemId: string, status: Status) =>
    setBookProgress(book.id, (p) => ({
      ...p,
      statuses:
        status === 'todo'
          ? p.statuses.filter((s) => s.problemId !== problemId)
          : [...p.statuses.filter((s) => s.problemId !== problemId), { problemId, status, updatedAt: new Date().toISOString() }],
    }))

  const openProblem = (problemId: string) => {
    const p = problems.find((x) => x.id === problemId)
    if (!p) return
    setBookProgress(book.id, (prev) => ({ ...prev, currentProblemId: problemId }))
    if (pdf.kind === 'ready') setJump({ page: toPdf(book, p.page), nonce: Date.now() })
  }

  const acceptFile = async (file: File) => {
    try {
      const head = new Uint8Array(await file.slice(0, 5).arrayBuffer())
      if (String.fromCharCode(...head) !== '%PDF-') throw new Error('This file is not a PDF.')
      if (file.size > MAX_PDF_BYTES) throw new Error('This PDF is larger than 300 MB.')
      await putFile(BOOK_PDF_KEY(book.id), file)
      setPdf({ kind: 'ready', blob: file })
      toast({ title: 'Book loaded', description: 'Stored only in this browser' })
    } catch (e) {
      toast({ title: 'Could not load the PDF', description: (e as Error).message, tone: 'error' })
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  // Focus mode (hides the title and the table of contents) is remembered per browser.
  const [focus, setFocus] = useState(() => {
    try {
      return localStorage.getItem('quant-prep:ui:library-focus') === '1'
    } catch {
      return false
    }
  })
  const toggleFocus = () =>
    setFocus((f) => {
      try {
        localStorage.setItem('quant-prep:ui:library-focus', f ? '0' : '1')
      } catch {
        /* per-browser convenience only */
      }
      return !f
    })
  // Focus mode also hides the app top bar (via a flag on <html>) so the book gets the full height.
  useEffect(() => {
    const el = document.documentElement
    if (focus && pdf.kind === 'ready') el.dataset.readerFocus = ''
    else delete el.dataset.readerFocus
    return () => {
      delete el.dataset.readerFocus
    }
  }, [focus, pdf.kind])
  const readerRef = useRef<HTMLDivElement>(null)
  const [fullscreen, setFullscreen] = useState(false)
  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === readerRef.current && !!readerRef.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void readerRef.current?.requestFullscreen?.().catch(() => undefined)
  }
  const ready = pdf.kind === 'ready'

  return (
    <div className={cn('grid flex-1 grid-cols-1 gap-6', !focus && 'xl:grid-cols-[minmax(0,1fr)_340px]')}>
      <Card
        ref={readerRef}
        className={cn(
          'flex min-w-0 flex-col gap-3 p-3 sm:p-5 short:gap-2 short:p-3',
          // The reader fills the screen height (minus top bar and paddings) so pages get all the room.
          ready && 'h-[calc(100dvh-180px)] min-h-[360px] lg:h-[calc(100dvh-126px)]',
          ready && focus && 'lg:h-[calc(100dvh-50px)]',
          fullscreen && 'h-screen min-h-0 rounded-none lg:h-screen',
        )}
      >
        {!focus && !fullscreen && (
          <div className={cn('flex flex-wrap items-center justify-between gap-3 px-1', ready && 'short:hidden')}>
            <div className="flex min-w-0 items-baseline gap-3">
              <h1 className="text-2xl font-medium tracking-[-0.5px]">Library</h1>
              <p className="truncate text-[13px] text-txt-secondary">
                {book.title} · {book.author}
              </p>
            </div>
            {ready && (
              <Button variant="ghost" size="sm" className="text-txt-secondary hover:text-danger" onClick={() => setConfirmRemove(true)}>
                <Trash2 /> Remove PDF
              </Button>
            )}
          </div>
        )}

        {pdf.kind === 'ready' ? (
          <>
            {numPages !== null && numPages !== book.pdfPageCount && (
              <p className="flex items-center gap-2 rounded-2xl bg-[#FDF3E3] px-4 py-2.5 text-xs text-warning">
                <AlertTriangle className="size-4 shrink-0" />
                This PDF has {numPages} pages; the index expects {book.pdfPageCount}. Chapter and problem detection may be off.
              </p>
            )}
            <PdfViewer
              blob={pdf.blob}
              initialPage={progress?.lastPdfPage ?? toPdf(book, 1)}
              jump={jump}
              onPageChange={onPageChange}
              onLoaded={setNumPages}
              onError={(message) => setPdf({ kind: 'error', message })}
              toolbarExtra={
                <>
                  {!fullscreen && (
                    <Button
                      variant="ghost"
                      size="iconSm"
                      onClick={toggleFocus}
                      aria-pressed={focus}
                      aria-label={focus ? 'Show contents' : 'Focus mode: hide contents'}
                      title={focus ? 'Show contents' : 'Focus mode'}
                    >
                      {focus ? <PanelRightOpen /> : <PanelRightClose />}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="iconSm"
                    onClick={toggleFullscreen}
                    aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}
                    title={fullscreen ? 'Exit full screen (Esc)' : 'Full screen'}
                  >
                    {fullscreen ? <Minimize /> : <Maximize />}
                  </Button>
                </>
              }
              header={
                <PositionHeader
                  printedPage={loc.printedPage}
                  pdfPage={pdfPage}
                  chapterTitle={loc.chapter ? `Ch. ${loc.chapter.id}` : undefined}
                  section={loc.section && loc.section.title !== loc.chapter?.title ? `${loc.section.id} ${loc.section.title}` : undefined}
                  pageProblems={loc.problems}
                  currentId={progress?.currentProblemId}
                  statuses={statuses}
                  onPick={(id) => setBookProgress(book.id, (p) => ({ ...p, currentProblemId: id }))}
                  onStatus={setStatus}
                />
              }
            />
          </>
        ) : pdf.kind === 'loading' ? (
          <div className="grid min-h-[420px] place-items-center text-[13px] text-txt-secondary">Loading…</div>
        ) : (
          <div className="flex flex-col gap-4">
            {pdf.kind === 'error' && (
              <p className="flex items-center gap-2 rounded-2xl bg-danger-soft px-4 py-2.5 text-xs text-danger">
                <AlertTriangle className="size-4 shrink-0" /> {pdf.message}
              </p>
            )}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault()
                setDrag(true)
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e: DragEvent) => {
                e.preventDefault()
                setDrag(false)
                const f = e.dataTransfer.files[0]
                if (f) void acceptFile(f)
              }}
              className={cn(
                'flex min-h-[360px] flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed px-6 text-center transition-colors',
                drag ? 'border-royal bg-royal-50' : 'border-border hover:bg-subtle',
              )}
            >
              <span className="grid size-14 place-items-center rounded-full bg-royal-50 text-royal">
                <FileUp className="size-6" />
              </span>
              <span className="text-lg font-medium">Load your copy of the Green Book</span>
              <span className="max-w-[420px] text-[13px] text-txt-secondary">
                Drop the PDF here or click to choose it. It stays in this browser (IndexedDB): it is never uploaded, bundled or
                exported.
              </span>
              <span className="flex items-center gap-1.5 text-xs text-txt-tertiary">
                <Lock className="size-3.5" /> Only your progress is included in JSON exports
              </span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              aria-label="Choose the Green Book PDF"
              onChange={(e) => e.target.files?.[0] && void acceptFile(e.target.files[0])}
            />
            {current && (
              <p className="text-center text-[13px] text-txt-secondary">
                Current section: <span className="font-medium text-ink">{current.title}</span> · p. {current.page}
              </p>
            )}
          </div>
        )}
      </Card>
      <Card className={cn('flex min-h-0 min-w-0 flex-col p-5 xl:h-[calc(100dvh-126px)]', focus && 'hidden')}>
        <BookToc
          book={book}
          progress={progress}
          currentChapterId={current?.chapter.id ?? loc.chapter?.id}
          onOpenProblem={openProblem}
          onSetStatus={setStatus}
        />
      </Card>
      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title="Remove the PDF from this browser?"
        description="Your progress (statuses, position, reading time) is kept. You can load the PDF again anytime."
        confirmLabel="Remove PDF"
        onConfirm={async () => {
          await deleteFile(BOOK_PDF_KEY(book.id)).catch(() => undefined)
          setPdf({ kind: 'none' })
          setNumPages(null)
          toast({ title: 'PDF removed', tone: 'info' })
        }}
      />
    </div>
  )
}

function PositionHeader({
  printedPage,
  pdfPage,
  chapterTitle,
  section,
  pageProblems,
  currentId,
  statuses,
  onPick,
  onStatus,
}: {
  printedPage: number
  pdfPage: number
  chapterTitle?: string
  section?: string
  pageProblems: ReturnType<typeof locate>['problems']
  currentId?: string
  statuses: Map<string, Status>
  onPick: (id: string) => void
  onStatus: (id: string, s: Status) => void
}) {
  const inBook = printedPage >= 1
  const current = pageProblems.find((p) => p.id === currentId) ?? pageProblems[0]
  const st = current ? (statuses.get(current.id) ?? 'todo') : 'todo'
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 bg-white px-1 py-0.5">
      <p className="flex min-w-0 max-w-full flex-wrap items-center gap-1 text-[13px]">
        <BookOpen className="mr-1 size-4 shrink-0 text-royal" />
        {inBook ? (
          <>
            {chapterTitle && <span className="font-medium">{chapterTitle}</span>}
            {section && (
              <>
                <ChevronRight className="size-3.5 text-txt-tertiary" />
                <span className="truncate">{section}</span>
              </>
            )}
            {current && (
              <>
                <ChevronRight className="size-3.5 text-txt-tertiary" />
                <span className="truncate font-medium text-royal">{current.title}</span>
              </>
            )}
            <span className="tabular text-txt-secondary"> · p. {printedPage}</span>
          </>
        ) : (
          <span className="text-txt-secondary">Front matter · PDF page {pdfPage}</span>
        )}
      </p>
      {inBook && pageProblems.length > 0 && (
        <div className="flex flex-1 flex-wrap items-center gap-1.5">
          {pageProblems.length > 1 &&
            pageProblems.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={p.id === current?.id}
                onClick={() => onPick(p.id)}
                className={cn(
                  'inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs transition-colors',
                  p.id === current?.id ? 'border-royal-200 bg-royal-50 font-medium text-royal' : 'border-border hover:bg-subtle',
                )}
              >
                <StatusIcon status={statuses.get(p.id) ?? 'todo'} className="size-4 [&_svg]:size-2.5" />
                {p.title}
                {p.page < printedPage && <span className="text-txt-tertiary">(cont.)</span>}
              </button>
            ))}
          {current && (
            <div role="radiogroup" aria-label={`Status of ${current.title}`} className="ml-auto flex items-center gap-1 rounded-full bg-subtle p-1">
              {STATUSES.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={st === s}
                  onClick={() => onStatus(current.id, s)}
                  className={cn('min-h-7 rounded-full px-3 text-xs transition-colors', st === s ? 'bg-ink text-white' : 'text-txt-secondary hover:text-ink')}
                >
                  {STATUS_LABEL[s]}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {!inBook && <Badge tone="neutral">Chapter 1 starts at PDF page {toPdf(GREEN_BOOK, 1)}</Badge>}
    </div>
  )
}
