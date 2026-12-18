import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { AlertTriangle, BookOpen, ChevronRight, Clock, FileUp, Lock, Trash2 } from 'lucide-react'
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

  return (
    <div className="grid flex-1 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Card className="flex min-w-0 flex-col gap-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 px-1">
          <div className="min-w-0">
            <h1 className="text-[28px] font-medium leading-[1.15] tracking-[-1px] sm:text-[32px]">Library</h1>
            <p className="mt-1 truncate text-[13px] text-txt-secondary">
              {book.title} · {book.author}
            </p>
          </div>
          {pdf.kind === 'ready' && (
            <Button variant="ghost" size="sm" className="text-txt-secondary hover:text-danger" onClick={() => setConfirmRemove(true)}>
              <Trash2 /> Remove PDF
            </Button>
          )}
        </div>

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
                minutesSession >= 1 ? (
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
                ) : null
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
      <Card className="flex min-w-0 flex-col p-5">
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
    <div className="sticky top-0 z-10 flex flex-col gap-2 bg-white px-1 py-3">
      <p className="flex min-w-0 flex-wrap items-center gap-1 text-[13px]">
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
        <div className="flex flex-wrap items-center gap-2">
          {pageProblems.length > 1 &&
            pageProblems.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={p.id === current?.id}
                onClick={() => onPick(p.id)}
                className={cn(
                  'inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors',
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
      {!inBook && <Badge tone="neutral" className="self-start">Chapter 1 starts at PDF page {toPdf(GREEN_BOOK, 1)}</Badge>}
    </div>
  )
}
