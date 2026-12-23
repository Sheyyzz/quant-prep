import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { format } from 'date-fns'
import { Check, Clock, ExternalLink, Flag, Hash, Info, ListChecks, Play, Plus, RotateCcw, Timer, Trophy, X, Zap } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { Bar, PageHeader, Properties } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast-context'
import { useData } from '@/data/hooks'
import type { DrillAnswer, DrillScore } from '@/data/types'
import {
  isCorrect,
  loadConfig,
  nextProblem,
  OP_NAME,
  OPS,
  opStats,
  sanitizeAnswer,
  saveConfig,
  validRanges,
  type DrillConfig,
  type Op,
  type Problem,
  type Range,
  type SolvedProblem,
} from '@/lib/drill'
import { goalStreak, ZETAMAC_GOAL, ZETAMAC_RUNS } from '@/lib/milestones'
import { cn, pluralize, uid } from '@/lib/utils'

const GOAL = ZETAMAC_GOAL
const GOAL_RUNS = ZETAMAC_RUNS
const ZETAMAC_URL = 'https://arithmetic.zetamac.com'

type Phase = 'setup' | 'running' | 'done'
/** A run shown in the results view: the one that just ended, or an older one reopened from Recent runs. */
type Review = { run: DrillScore; prevBest: number; fresh: boolean }

const toAnswer = (s: SolvedProblem): DrillAnswer => ({
  text: s.text,
  answer: s.answer,
  op: s.op,
  ms: Math.round(s.ms),
  ...(s.mistake ? { mistake: true } : {}),
})
const sec = (ms: number) => `${(ms / 1000).toFixed(1)} s`

export default function TrainingPage() {
  const { data, upsert } = useData()
  const toast = useToast()
  const [config, setConfig] = useState<DrillConfig>(loadConfig)
  const [phase, setPhase] = useState<Phase>('setup')
  const [problem, setProblem] = useState<Problem>(() => nextProblem(config))
  const [input, setInput] = useState('')
  const [solved, setSolved] = useState<SolvedProblem[]>([])
  const [remaining, setRemaining] = useState(config.durationSec * 1000)
  const [review, setReview] = useState<Review | null>(null)
  const endAt = useRef(0)
  const shownAt = useRef(0)
  const mistake = useRef(false)
  const saved = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const best = data.drills.reduce((m, d) => Math.max(m, d.score), 0)

  /** Saves a run (built-in or logged from zetamac.com). Milestones with autoProgress 'zetamac:<n>' are checked by <AutoMilestones />. */
  const recordScore = useCallback((run: DrillScore) => upsert('drills', run), [upsert])

  const updateConfig = (patch: Partial<DrillConfig>) => {
    const next = { ...config, ...patch }
    setConfig(next)
    saveConfig(next)
  }

  const start = useCallback(() => {
    if (!config.ops.length || !validRanges(config)) return
    setSolved([])
    setInput('')
    setReview(null)
    saved.current = false
    setProblem(nextProblem(config))
    mistake.current = false
    endAt.current = performance.now() + config.durationSec * 1000
    shownAt.current = performance.now()
    setRemaining(config.durationSec * 1000)
    setPhase('running')
  }, [config])

  // Dashboard shortcut: /training?autostart=1 starts a run right away.
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    if (params.get('autostart') !== '1') return
    setParams({}, { replace: true })
    start()
  }, [params, setParams, start])

  const quit = useCallback(() => {
    setPhase('setup')
    toast({ title: 'Drill stopped', description: 'Unfinished runs aren’t saved.', tone: 'info' })
  }, [toast])

  // Timer
  useEffect(() => {
    if (phase !== 'running') return
    let raf = 0
    const tick = () => {
      const left = Math.max(0, endAt.current - performance.now())
      setRemaining(left)
      if (left <= 0) {
        setPhase('done')
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase])

  // Save when the clock runs out, then show the answers of this run.
  useEffect(() => {
    if (phase !== 'done' || saved.current) return
    saved.current = true
    const run: DrillScore = {
      id: uid('d-'),
      date: new Date().toISOString(),
      score: solved.length,
      durationSec: config.durationSec,
      ops: config.ops,
      source: 'builtin',
      opStats: opStats(solved),
      answers: solved.map(toAnswer),
    }
    recordScore(run)
    setReview({ run, prevBest: best, fresh: true })
  }, [phase, solved, config, best, recordScore])

  // Keyboard: Space to start, Esc to quit
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (phase === 'setup' && !review && e.code === 'Space' && tag !== 'INPUT' && tag !== 'BUTTON' && tag !== 'TEXTAREA') {
        e.preventDefault()
        start()
      } else if (phase === 'running' && e.key === 'Escape') {
        quit()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, review, start, quit])

  useEffect(() => {
    if (phase === 'running') inputRef.current?.focus()
  }, [phase])

  const onInput = (value: string) => {
    // Checked on every keystroke: correct → next problem, wrong input is never penalised.
    const clean = sanitizeAnswer(value)
    setInput(clean)
    if (isCorrect(clean, problem)) {
      const ms = performance.now() - shownAt.current
      setSolved((s) => [...s, { ...problem, ms, mistake: mistake.current }])
      setProblem(nextProblem(config))
      setInput('')
      mistake.current = false
      shownAt.current = performance.now()
    } else if (clean.length >= String(problem.answer).length) {
      mistake.current = true
    }
  }

  if (phase === 'running')
    return (
      <RunningView
        problem={problem}
        input={input}
        onInput={onInput}
        inputRef={inputRef}
        solved={solved}
        remaining={remaining}
        duration={config.durationSec}
        best={best}
        onQuit={quit}
      />
    )

  if (review)
    return (
      <ResultsView
        review={review}
        onAgain={start}
        onBack={() => {
          setReview(null)
          setPhase('setup')
        }}
      />
    )

  return (
    <SetupView
      config={config}
      onChange={updateConfig}
      onStart={start}
      onLogZetamac={recordScore}
      onReview={(run) => {
        const prevBest = data.drills.filter((d) => d.date < run.date).reduce((m, d) => Math.max(m, d.score), 0)
        setReview({ run, prevBest, fresh: false })
        window.scrollTo({ top: 0 })
      }}
    />
  )
}

/* ---------- setup ---------- */

function SetupView({
  config,
  onChange,
  onStart,
  onLogZetamac,
  onReview,
}: {
  config: DrillConfig
  onChange: (p: Partial<DrillConfig>) => void
  onStart: () => void
  onLogZetamac: (run: DrillScore) => void
  onReview: (run: DrillScore) => void
}) {
  const { data } = useData()
  const sorted = useMemo(() => [...data.drills].sort((a, b) => b.date.localeCompare(a.date)), [data.drills])
  const best = sorted.reduce<DrillScore | undefined>((b, d) => (!b || d.score > b.score ? d : b), undefined)
  const today = format(new Date(), 'yyyy-MM-dd')
  const runsToday = sorted.filter((d) => format(new Date(d.date), 'yyyy-MM-dd') === today).length
  const last10 = sorted.slice(0, 10)
  const avg10 = last10.length ? last10.reduce((n, d) => n + d.score, 0) / last10.length : 0
  const streak = Math.min(GOAL_RUNS, goalStreak(data.drills))
  const lastRun = sorted[0]
  const toggleOp = (op: Op) =>
    onChange({ ops: config.ops.includes(op) ? config.ops.filter((o) => o !== op) : OPS.filter((o) => o === op || config.ops.includes(o)) })
  const canStart = config.ops.length > 0 && validRanges(config)

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Training" />
      <Properties
        rows={[
          {
            icon: Trophy,
            label: 'Best',
            value: sorted.length ? (
              <span className="tabular">
                {best?.score} · last {lastRun.score} · {pluralize(runsToday, 'run')} today
              </span>
            ) : (
              <span className="text-txt-tertiary">No runs yet</span>
            ),
          },
          {
            icon: Flag,
            label: `Zetamac ${GOAL}+`,
            value: (
              <>
                <span className="flex gap-0.5" aria-hidden>
                  {Array.from({ length: GOAL_RUNS }, (_, i) => (
                    <span key={i} className={cn('h-1.5 w-3.5 rounded-sm', i < streak ? 'bg-royal' : 'bg-callout')} />
                  ))}
                </span>
                <span className="tabular">
                  {streak} / {GOAL_RUNS} runs of {GOAL}+ in a row
                </span>
              </>
            ),
          },
          ...(last10.length ? [{ icon: Hash, label: 'Average', value: <span className="tabular">{avg10.toFixed(1)} over the last {last10.length}</span> }] : []),
        ]}
      />

      {lastRun?.answers?.length ? <LastRunCallout run={lastRun} prev={sorted[1]} onReview={() => onReview(lastRun)} /> : null}

      <section aria-label="New drill" className="flex flex-col gap-3 pt-2">
        <h2 className="text-xl font-semibold tracking-[-0.3px]">New drill</h2>
        <Properties
          rows={[
            {
              icon: Timer,
              label: 'Duration',
              value: (
                <Segmented
                  ariaLabel="Duration"
                  value={config.durationSec}
                  onChange={(v) => onChange({ durationSec: v })}
                  options={[30, 60, 120, 180].map((s) => ({ value: s, label: `${s} s` }))}
                />
              ),
            },
            {
              icon: ListChecks,
              label: 'Operations',
              value: (
                <span className="flex flex-wrap gap-1.5">
                  {OPS.map((op) => {
                    const on = config.ops.includes(op)
                    return (
                      <button
                        key={op}
                        type="button"
                        aria-pressed={on}
                        aria-label={OP_NAME[op]}
                        title={OP_NAME[op]}
                        onClick={() => toggleOp(op)}
                        className={cn(
                          'flex h-7 items-center gap-1 rounded border px-2 text-sm font-medium transition-colors',
                          on ? 'border-border bg-white text-ink' : 'border-dashed border-border text-txt-tertiary hover:text-ink',
                        )}
                      >
                        {on ? <Check className="size-3.5 text-royal" strokeWidth={3} /> : <span className="size-3.5" />}
                        {op}
                      </button>
                    )
                  })}
                  {config.ops.length === 0 && <span className="text-xs text-danger">Pick at least one operation.</span>}
                </span>
              ),
            },
            {
              icon: Hash,
              label: 'Add / Sub range',
              value: <RangeFields legend="Add / Sub range" symbol="+" a={config.add.a} b={config.add.b} onChange={(a, b) => onChange({ add: { a, b } })} />,
            },
            {
              icon: Hash,
              label: 'Mul / Div range',
              value: <RangeFields legend="Mul / Div range" symbol="×" a={config.mul.a} b={config.mul.b} onChange={(a, b) => onChange({ mul: { a, b } })} />,
            },
            {
              icon: Info,
              label: 'Note',
              value: (
                <span className={cn('text-txt-secondary', !validRanges(config) && 'text-danger')}>
                  {validRanges(config)
                    ? '− and ÷ are + and × in reverse · answers validate as you type'
                    : 'Each range needs min ≤ max (and × factors above 0).'}
                </span>
              ),
            },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button disabled={!canStart} onClick={onStart}>
            <Play /> Start drill · {config.durationSec} s
          </Button>
          <Button asChild variant="secondary">
            <a href={ZETAMAC_URL} target="_blank" rel="noopener noreferrer">
              <ExternalLink /> Play on zetamac.com
            </a>
          </Button>
          <span className="text-xs text-txt-tertiary">
            or press <kbd className="rounded border border-border px-1 py-0.5 text-ink">Space</kbd>
          </span>
        </div>
      </section>

      <RecentRuns runs={sorted} bestId={best?.id} onReview={onReview} onLog={onLogZetamac} />
    </div>
  )
}

function LastRunCallout({ run, prev, onReview }: { run: DrillScore; prev?: DrillScore; onReview: () => void }) {
  const slow = (run.opStats ?? []).filter((o) => o.count).sort((a, b) => b.avgSec - a.avgSec)[0]
  const diff = prev ? run.score - prev.score : 0
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md bg-callout px-4 py-3">
      <Zap className="size-[18px] shrink-0 text-royal" />
      <p className="min-w-0 flex-1 text-[15px]">
        <span className="font-medium">Last run: {run.score}</span>
        <span className="text-txt-secondary">
          {prev ? ` · ${diff >= 0 ? '+' : ''}${diff} vs previous` : ''}
          {slow ? ` · slowest ${slow.op} at ${slow.avgSec.toFixed(1)} s per answer` : ''}
        </span>
      </p>
      <button type="button" onClick={onReview} className="text-sm font-medium text-royal hover:underline">
        Review answers →
      </button>
    </div>
  )
}

function RangeFields({ legend, symbol, a, b, onChange }: { legend: string; symbol: string; a: Range; b: Range; onChange: (a: Range, b: Range) => void }) {
  const parse = (v: string) => {
    const n = parseInt(v.replace(/\D/g, ''), 10)
    return Number.isFinite(n) ? Math.min(9999, n) : 0
  }
  const box = (label: string, value: number, set: (n: number) => void) => (
    <Input className="tabular h-7 w-14 px-1 text-center" aria-label={`${legend}: ${label}`} inputMode="numeric" value={value} onChange={(e) => set(parse(e.target.value))} />
  )
  return (
    <span className="flex flex-wrap items-center gap-1 text-sm">
      <span className="text-txt-tertiary">(</span>
      {box('first operand min', a[0], (n) => onChange([n, a[1]], b))}
      <span className="text-txt-tertiary">–</span>
      {box('first operand max', a[1], (n) => onChange([a[0], n], b))}
      <span className="text-txt-tertiary">)</span>
      <span className="px-1 text-txt-secondary">{symbol}</span>
      <span className="text-txt-tertiary">(</span>
      {box('second operand min', b[0], (n) => onChange(a, [n, b[1]]))}
      <span className="text-txt-tertiary">–</span>
      {box('second operand max', b[1], (n) => onChange(a, [b[0], n]))}
      <span className="text-txt-tertiary">)</span>
    </span>
  )
}

/** History table; a built-in run with saved answers opens its review. Below: log a score made on zetamac.com. */
function RecentRuns({
  runs,
  bestId,
  onReview,
  onLog,
}: {
  runs: DrillScore[]
  bestId?: string
  onReview: (run: DrillScore) => void
  onLog: (run: DrillScore) => void
}) {
  const [all, setAll] = useState(false)
  const shown = all ? runs : runs.slice(0, 8)
  return (
    <section aria-label="Recent runs" className="flex min-w-0 flex-col gap-3 pt-2">
      <h2 className="text-xl font-semibold tracking-[-0.3px]">Recent runs</h2>
      {runs.length === 0 ? (
        <EmptyState icon={Zap} title="No drill scores yet" description="Run your first drill to start the history." />
      ) : (
        <div className="relative min-w-0 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
            <thead className="text-[13px] text-txt-secondary">
              <tr className="border-y border-border">
                <th className="px-2 py-2 font-normal">When</th>
                <th className="border-l border-border px-2 py-2 font-normal">Score</th>
                <th className="border-l border-border px-2 py-2 font-normal">Operations</th>
                <th className="border-l border-border px-2 py-2 font-normal">Source</th>
                <th className="border-l border-border px-2 py-2 font-normal">Length</th>
                <th className="border-l border-border px-2 py-2 font-normal">
                  <span className="sr-only">Review</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((d) => (
                <tr key={d.id} className="border-b border-border hover:bg-subtle">
                  <td className="px-2 py-2">{format(new Date(d.date), 'EEE, MMM d · H:mm')}</td>
                  <td className={cn('tabular border-l border-border px-2 py-2 font-medium', d.id === bestId && 'text-royal')}>
                    {d.score}
                    {d.id === bestId && <span className="font-normal"> · best</span>}
                  </td>
                  <td className="border-l border-border px-2 py-2 tracking-[2px] text-txt-secondary">{(d.ops ?? OPS).join(' ')}</td>
                  <td className="border-l border-border px-2 py-2 text-txt-secondary">{d.source === 'zetamac' ? 'zetamac.com' : 'In app'}</td>
                  <td className="tabular border-l border-border px-2 py-2 text-txt-secondary">{d.durationSec} s</td>
                  <td className="border-l border-border px-2 py-2 text-right">
                    {d.answers?.length ? (
                      <button type="button" onClick={() => onReview(d)} className="text-[13px] font-medium text-royal hover:underline">
                        Answers
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {runs.length > 8 && (
            <button type="button" onClick={() => setAll((v) => !v)} className="mt-2 px-2 text-[13px] text-txt-secondary hover:text-ink">
              {all ? 'Show fewer' : `Show all ${runs.length} runs`}
            </button>
          )}
        </div>
      )}
      <ZetamacLog onLog={onLog} />
    </section>
  )
}

/** Play on the real site, then log the score so history and the roadmap count it. */
function ZetamacLog({ onLog }: { onLog: (run: DrillScore) => void }) {
  const toast = useToast()
  const [value, setValue] = useState('')
  const score = /^\d{1,3}$/.test(value) ? Number(value) : NaN
  const valid = Number.isInteger(score) && score >= 0 && score <= 300
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) return
    onLog({ id: uid('d-'), date: new Date().toISOString(), score, durationSec: 120, ops: [...OPS], source: 'zetamac' })
    toast({ title: 'Zetamac score logged', description: `${score} · counts toward history and the roadmap` })
    setValue('')
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2 px-2">
      <label htmlFor="zetamac-score" className="text-[13px] text-txt-secondary">
        Played on zetamac.com?
      </label>
      <Input
        id="zetamac-score"
        className="h-8 w-28"
        inputMode="numeric"
        placeholder="Score"
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/\D/g, '').slice(0, 3))}
      />
      <Button type="submit" size="sm" variant="secondary" disabled={!valid}>
        <Plus /> Log
      </Button>
    </form>
  )
}

/* ---------- running ---------- */

function fmtClock(ms: number) {
  const s = Math.ceil(ms / 1000)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

function RunningView({
  problem,
  input,
  onInput,
  inputRef,
  solved,
  remaining,
  duration,
  best,
  onQuit,
}: {
  problem: Problem
  input: string
  onInput: (v: string) => void
  inputRef: React.RefObject<HTMLInputElement | null>
  solved: SolvedProblem[]
  remaining: number
  duration: number
  best: number
  onQuit: () => void
}) {
  const progress = 1 - remaining / (duration * 1000)
  const elapsed = duration * 1000 - remaining
  const projected = elapsed > 3000 ? Math.round((solved.length / elapsed) * duration * 1000) : 0
  const avg = solved.length ? solved.reduce((n, s) => n + s.ms, 0) / solved.length : 0
  return (
    <section aria-label="Drill in progress" className="flex min-h-[calc(100dvh-180px)] min-w-0 flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-txt-secondary">
          Score{' '}
          <span className="tabular text-xl font-semibold text-ink" aria-live="polite">
            {solved.length}
          </span>
        </p>
        <span className="tabular inline-flex items-center gap-1.5 text-xl font-semibold" aria-label="Time left">
          <Clock className="size-5 text-txt-tertiary" /> {fmtClock(remaining)}
        </span>
        <Button variant="secondary" size="sm" onClick={onQuit}>
          <X /> Quit · Esc
        </Button>
      </div>
      <Bar value={progress} className="h-1 w-full" label="Time elapsed" />
      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-8">
        <p className="text-xs text-txt-tertiary">Problem {solved.length + 1}</p>
        <p className="tabular text-center text-[56px] font-bold leading-none tracking-[-2px] sm:text-[88px]" aria-live="polite">
          {problem.text} =
        </p>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => onInput(e.target.value)}
          inputMode="numeric"
          autoComplete="off"
          aria-label="Your answer"
          className="tabular h-20 w-full max-w-[260px] rounded-lg border-2 border-royal bg-white text-center text-[44px] font-semibold text-ink focus:outline-none focus:ring-4 focus:ring-royal/15"
        />
        <p className="text-xs text-txt-tertiary">Type the answer — it validates automatically</p>
      </div>
      <div className="flex flex-wrap justify-center gap-1.5">
        {solved.slice(-5).map((s, i) => (
          <span key={`${solved.length}-${i}`} className="tabular inline-flex items-center gap-1.5 rounded bg-callout px-2 py-1 text-xs text-txt-secondary">
            {s.text} = {s.answer} <span className="text-txt-tertiary">· {sec(s.ms)}</span>
          </span>
        ))}
      </div>
      <p className="tabular text-center text-xs text-txt-tertiary">
        Projected {projected || '—'} · avg {avg ? sec(avg) : '—'} per answer · best {best || '—'}
      </p>
    </section>
  )
}

/* ---------- results ---------- */

function ResultsView({ review, onAgain, onBack }: { review: Review; onAgain: () => void; onBack: () => void }) {
  const { data } = useData()
  const { run, prevBest, fresh } = review
  const answers = run.answers ?? []
  const pb = run.score > prevBest && run.score > 0
  const correctFirst = answers.filter((a) => !a.mistake).length
  const acc = answers.length ? Math.round((correctFirst / answers.length) * 100) : 0
  const avg = answers.length ? answers.reduce((n, a) => n + a.ms, 0) / answers.length : 0
  const times = answers.map((a) => a.ms)
  const maxMs = Math.max(1, ...times)
  const median = times.length ? [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)] : 0
  const fastest = times.length ? Math.min(...times) : 0
  const slowThreshold = median * 2
  const stats = OPS.map((op) => {
    const list = answers.filter((a) => a.op === op)
    return { op, count: list.length, avg: list.length ? list.reduce((n, a) => n + a.ms, 0) / list.length : 0 }
  }).filter((s) => (run.ops ?? OPS).includes(s.op) || s.count)
  const slowestOp = [...stats].filter((s) => s.count).sort((a, b) => b.avg - a.avg)[0]
  const streak = Math.min(GOAL_RUNS, goalStreak(data.drills))

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Training"
        subtitle={`${fresh ? 'Run finished' : `Run of ${format(new Date(run.date), 'EEE, MMM d · H:mm')}`} · ${run.durationSec} s · ${(run.ops ?? OPS).join(' ')}`}
        actions={
          <>
            <Button variant="secondary" onClick={onBack}>
              Back to setup
            </Button>
            <Button onClick={onAgain} autoFocus={fresh}>
              <RotateCcw /> Play again
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
        <p className="flex items-baseline gap-3">
          <span className="tabular text-[64px] font-bold leading-none tracking-[-2px]">{run.score}</span>
          <span className="text-txt-secondary">correct answers</span>
        </p>
        <p className="pb-2 text-sm">
          {pb ? (
            <span className="font-medium text-royal">New personal best{prevBest ? ` · +${run.score - prevBest}` : ''}</span>
          ) : (
            <span className="text-txt-secondary">Personal best {prevBest}</span>
          )}
        </p>
      </div>

      <Properties
        rows={[
          { icon: Check, label: 'First-try accuracy', value: <span className="tabular">{acc} % · {pluralize(answers.length - correctFirst, 'retyped answer')}</span> },
          { icon: Timer, label: 'Time per answer', value: <span className="tabular">avg {sec(avg)} · median {sec(median)} · fastest {sec(fastest)} · slowest {sec(maxMs)}</span> },
          {
            icon: Flag,
            label: `Zetamac ${GOAL}+`,
            value: (
              <span className="tabular">
                {streak} / {GOAL_RUNS} runs in a row{fresh && run.score < GOAL ? ` — ${run.score} restarts the streak` : ''}
              </span>
            ),
          },
        ]}
      />

      <div className="grid grid-cols-1 gap-10 pt-2 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-label="Answers" className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-semibold tracking-[-0.3px]">Answers</h2>
            <p className="text-[13px] text-txt-secondary">Time per answer · red = over twice your median</p>
          </div>
          {answers.length === 0 ? (
            <EmptyState icon={Zap} title="No answers in this run" />
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <thead className="text-[13px] text-txt-secondary">
                <tr className="border-y border-border">
                  <th className="w-10 px-2 py-2 font-normal">#</th>
                  <th className="border-l border-border px-2 py-2 font-normal">Problem</th>
                  <th className="border-l border-border px-2 py-2 font-normal">Answer</th>
                  <th className="border-l border-border px-2 py-2 font-normal">Time</th>
                </tr>
              </thead>
              <tbody>
                {answers.map((a, i) => {
                  const slow = a.ms > slowThreshold
                  return (
                    <tr key={i} className="border-b border-border">
                      <td className="tabular px-2 py-1.5 text-txt-tertiary">{i + 1}</td>
                      <td className="tabular border-l border-border px-2 py-1.5">{a.text}</td>
                      <td className="tabular border-l border-border px-2 py-1.5">
                        <span className="font-medium">{a.answer}</span>
                        {a.mistake && <span className="ml-2 text-xs text-txt-tertiary">retyped</span>}
                      </td>
                      <td className="border-l border-border px-2 py-1.5">
                        <span className="flex items-center gap-2">
                          <span className="h-1.5 w-24 overflow-hidden rounded-full bg-callout sm:w-32" aria-hidden>
                            <span className={cn('block h-full rounded-full', slow ? 'bg-danger' : 'bg-[#c7c6c1]')} style={{ width: `${(a.ms / maxMs) * 100}%` }} />
                          </span>
                          <span className={cn('tabular text-[13px]', slow ? 'font-medium text-danger' : 'text-txt-secondary')}>{sec(a.ms)}</span>
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </section>

        <section aria-label="By operation" className="flex min-w-0 flex-col gap-3">
          <h2 className="text-xl font-semibold tracking-[-0.3px]">By operation</h2>
          <table className="w-full border-collapse text-left text-sm">
            <thead className="text-[13px] text-txt-secondary">
              <tr className="border-y border-border">
                <th className="px-2 py-2 font-normal">Operation</th>
                <th className="border-l border-border px-2 py-2 font-normal">Answers</th>
                <th className="border-l border-border px-2 py-2 font-normal">Avg time</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((s) => (
                <tr key={s.op} className="border-b border-border">
                  <td className="px-2 py-2">
                    {s.op} {OP_NAME[s.op]}
                  </td>
                  <td className="tabular border-l border-border px-2 py-2">{s.count}</td>
                  <td className={cn('tabular border-l border-border px-2 py-2', s === slowestOp && stats.filter((x) => x.count).length > 1 ? 'font-medium text-danger' : 'text-txt-secondary')}>
                    {s.count ? sec(s.avg) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {slowestOp && stats.filter((x) => x.count).length > 1 && (
            <p className="px-2 text-[13px] text-txt-secondary">
              Slowest: {OP_NAME[slowestOp.op].toLowerCase()} — try a run with only {slowestOp.op} to work on it.
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
