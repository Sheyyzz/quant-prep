import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { AlertTriangle, BookOpen, ChevronRight, Clock, FileUp, Lock, Maximize, Minimize, PanelRightClose, PanelRightOpen, Trash2 } from 'lucide-react'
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
import { formatMinutes, todayISO } from '@/lib/dates'
import { BOOK_PDF_KEY, deleteFile, getFile, putFile } from '@/lib/idb'
import { cn, uid } from '@/lib/utils'

const book = GREEN_BOOK
const MAX_PDF_BYTES = 300 * 1024 * 1024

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

  // Reading time + "log it in the journal"
  const [session, setSession] = useReadingTimer(pdf.kind === 'ready', (s) =>
    setBookProgress(book.id, (p) => ({ ...p, readingSeconds: p.readingSeconds + s })),
  )
  const subjectFor = useCallback(
    (chapterId?: string) => {
      const id = chapterSubject(book.id, chapterId)
      return data.subjects.some((s) => s.id === id) ? id : (data.subjects.find((s) => s.id === 'sub-prob') ?? data.subjects[0])?.id
    },
    [data.subjects],
  )
  const logReading = useCallback(
    (minutes: number, chapterId?: string) => {
      const subjectId = subjectFor(chapterId)
      if (!subjectId || minutes < 1) return
      const ch = book.chapters.find((c) => c.id === chapterId)
      upsert('logs', { id: uid('l-'), date: todayISO(), minutes, subjectId, note: `Green Book${ch ? ` — Ch. ${ch.id} ${ch.title}` : ''}` })
      toast({ title: 'Reading logged', description: `${formatMinutes(minutes)} added to your journal` })
    },
    [subjectFor, upsert, toast],
  )
  // On leaving the page, offer to log the session.
  const leave = useRef({ session, chapterId: loc.chapter?.id, logReading, toast })
  leave.current = { session, chapterId: loc.chapter?.id, logReading, toast }
  useEffect(
    () => () => {
      const { session, chapterId, logReading, toast } = leave.current
      const minutes = Math.round(session / 60)
      if (minutes >= 1)
        toast({
          title: `Log ${minutes} min of reading in the Journal?`,
          description: 'Green Book session',
          tone: 'info',
          duration: 12000,
          action: { label: 'Log', onClick: () => logReading(minutes, chapterId) },
        })
    },
    [],
  )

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

  const minutesSession = Math.floor(session / 60)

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
                  {minutesSession >= 1 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="mr-1"
                      onClick={() => {
                        logReading(minutesSession, loc.chapter?.id)
                        setSession((s) => s - minutesSession * 60)
                      }}
                    >
                      <Clock /> Log {minutesSession} min
                    </Button>
                  )}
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
