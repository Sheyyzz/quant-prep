import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CircleCheck, Clock, ExternalLink, Info, Minus, Plus, Unplug } from 'lucide-react'
import { Bar, PageHeader, Properties } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { useActiveTimer, useStudyBlocks } from '@/data/activity'
import { useData } from '@/data/hooks'
import { NEETCODE_TOTAL, type Subject } from '@/data/types'
import { formatMinutes, todayISO } from '@/lib/dates'
import { neetcodeSolved } from '@/lib/milestones'
import { countedMinutes } from '@/lib/time'
import { cn } from '@/lib/utils'

const NEETCODE_LINKS = [
  { label: 'NeetCode 150', url: 'https://neetcode.io/practice/practice/neetcode150' },
  { label: 'Roadmap', url: 'https://neetcode.io/roadmap' },
] as const

const URL_KEY = 'quant-prep:ui:neetcode-url'
/** Without a load event by then, the page is assumed to refuse being framed (or the network is down). */
const LOAD_TIMEOUT_MS = 10_000

type FrameState = 'loading' | 'loaded' | 'blocked'

/** C++ by default, else the first coding-looking subject, else the first subject. */
function codeSubject(subjects: Subject[]): string | undefined {
  return (
    subjects.find((s) => s.id === 'sub-cpp')?.id ??
    subjects.find((s) => /c\+\+|code|coding|algo|leetcode|neetcode|python|java|programming|\bdev\b|\bcs\b/i.test(s.name))?.id ??
    subjects[0]?.id
  )
}

function initialUrl(): string {
  try {
    const saved = localStorage.getItem(URL_KEY)
    if (saved && NEETCODE_LINKS.some((l) => l.url === saved)) return saved
  } catch {
    /* storage unavailable */
  }
  return NEETCODE_LINKS[0].url
}

export default function NeetCodePage() {
  const { data } = useData()
  const [url, setUrl] = useState(initialUrl)
  const [frame, setFrame] = useState<FrameState>('loading')
  const iframeRef = useRef<HTMLIFrameElement>(null)

  // Fallback when the iframe never fires `load`.
  useEffect(() => {
    const t = window.setTimeout(() => setFrame((f) => (f === 'loaded' ? f : 'blocked')), LOAD_TIMEOUT_MS)
    return () => window.clearTimeout(t)
  }, [url])

  const choose = (next: string) => {
    if (next === url) return
    setFrame('loading')
    setUrl(next)
    try {
      localStorage.setItem(URL_KEY, next)
    } catch {
      /* ignore */
    }
  }

  // Practice time: counted while this tab is visible and active. Focus inside the iframe blurs the
  // window but still counts. Blocks of 5 min or more become (or extend) a "NeetCode practice" session.
  const subjectsRef = useRef(data.subjects)
  subjectsRef.current = data.subjects
  const recordBlock = useStudyBlocks({ source: 'neetcode', title: 'NeetCode practice', subjectId: () => codeSubject(subjectsRef.current) })
  useActiveTimer(
    true,
    () => document.visibilityState === 'visible' && (document.hasFocus() || (!!iframeRef.current && document.activeElement === iframeRef.current)),
    recordBlock,
  )

  const openButton = (
    <Button asChild variant="secondary" size="sm">
      <a href={url} target="_blank" rel="noopener noreferrer">
        <ExternalLink /> Open in new tab
      </a>
    </Button>
  )
  const today = todayISO()
  const practiced = data.sessions.filter((s) => s.source === 'neetcode' && s.date === today).reduce((n, s) => n + countedMinutes(s), 0)
  const solved = neetcodeSolved(data.neetcode)

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-5">
      <PageHeader title="NeetCode" />
      <Properties
        rows={[
          {
            icon: CircleCheck,
            label: 'NeetCode 150 solved',
            value: (
              <>
                <SolvedControl />
                <Bar value={solved / NEETCODE_TOTAL} className="w-32" label="NeetCode 150 progress" />
              </>
            ),
          },
          { icon: Clock, label: 'Practice today', value: `${formatMinutes(practiced)} · lands in your calendar as “NeetCode practice”` },
        ]}
      />

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <nav aria-label="NeetCode pages" className="flex items-center gap-4">
            {NEETCODE_LINKS.map((l) => (
              <button
                key={l.url}
                type="button"
                aria-pressed={url === l.url}
                onClick={() => choose(l.url)}
                className={cn(
                  'border-b-2 pb-1 text-sm font-medium transition-colors',
                  url === l.url ? 'border-ink text-ink' : 'border-transparent text-txt-tertiary hover:text-ink',
                )}
              >
                {l.label}
              </button>
            ))}
          </nav>
          <div className="flex-1" />
          <p className="flex items-center gap-1.5 text-xs text-txt-tertiary">
            <Info className="size-3.5" /> Sign in on neetcode.io in a normal tab once; LeetCode links open in a new tab.
          </p>
          {openButton}
        </div>

        <div className="relative h-[calc(100dvh-330px)] min-h-[480px] overflow-hidden rounded-md border border-border bg-white">
          <iframe
            key={url}
            ref={iframeRef}
            src={url}
            title="NeetCode"
            allow="clipboard-read; clipboard-write; fullscreen"
            className={cn('size-full border-0', frame === 'blocked' && 'invisible')}
            onLoad={() => setFrame('loaded')}
          />
          {frame === 'loading' && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-txt-secondary" aria-live="polite">
              Loading NeetCode…
            </div>
          )}
          {frame === 'blocked' && (
            <div className="absolute inset-0 grid place-items-center p-6">
              <div className="flex max-w-sm flex-col items-center gap-3 rounded-lg border border-border bg-white p-6 text-center" role="alert">
                <Unplug className="size-7 text-txt-tertiary" strokeWidth={1.5} aria-hidden />
                <p className="text-[15px] font-medium">NeetCode can't be shown here</p>
                <p className="text-[13px] text-txt-secondary">
                  The page didn't load inside the app. Open it in a new tab — practice time there isn't tracked, but you can still log your solved count above.
                </p>
                {openButton}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/** "NeetCode 150 solved: [ 37 ] / 150" with −/+ and direct input. */
function SolvedControl() {
  const { data, logNeetcode } = useData()
  const solved = neetcodeSolved(data.neetcode)
  const [draft, setDraft] = useState<string | null>(null)

  const commit = (e?: FormEvent) => {
    e?.preventDefault()
    if (draft === null) return
    const n = Number(draft)
    if (draft !== '' && Number.isFinite(n)) logNeetcode(n)
    setDraft(null)
  }

  return (
    <form onSubmit={commit} className="flex items-center gap-1 text-sm">
      <label htmlFor="neetcode-solved" className="sr-only">
        NeetCode 150 solved
      </label>
      <Button variant="ghost" size="iconSm" aria-label="One less solved" disabled={solved <= 0} onClick={() => logNeetcode(solved - 1)}>
        <Minus />
      </Button>
      <input
        id="neetcode-solved"
        inputMode="numeric"
        className="tabular h-7 w-11 rounded bg-callout text-center text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-royal/30"
        value={draft ?? String(solved)}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 3))}
        onBlur={() => commit()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setDraft(null)
        }}
      />
      <Button variant="ghost" size="iconSm" aria-label="One more solved" disabled={solved >= NEETCODE_TOTAL} onClick={() => logNeetcode(solved + 1)}>
        <Plus />
      </Button>
      <span className="tabular text-txt-secondary">/ {NEETCODE_TOTAL}</span>
    </form>
  )
}
