import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { format } from 'date-fns'
import { ArrowUpRight, Check, Clock, Flag, Play, Plus, RotateCcw, Timer, X, Zap } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { Bar, PageHeader, Properties } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast-context'
import { useData } from '@/data/hooks'
import type { DrillAnswer, DrillScore } from '@/data/types'
import {
  bestFor,
  classicRuns,
  configKey,
  DEFAULT_CONFIG,
  isClassicConfig,
  isClassicRun,
  isCorrect,
  loadConfig,
  nextProblem,
  OP_NAME,
  OPS,
  opStats,
  rangesOf,
  runConfig,
  runKey,
  sanitizeAnswer,
  saveConfig,
  validRanges,
  weakestOp,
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

export default function ZetamacPage() {
  const { data, upsert } = useData()
  const toast = useToast()
  const [config, setConfig] = useState<DrillConfig>(loadConfig)
  /** The setting of the run being played: the saved one, or a one-off (“Drill my weakest”). */
  const [runCfg, setRunCfg] = useState<DrillConfig>(config)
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

  /** Best for the setting being played (classic includes zetamac.com scores). */
  const best = bestFor(data.drills, configKey(runCfg))

  /** Saves a run (built-in or logged from zetamac.com). Milestones with autoProgress 'zetamac:<n>' are checked by <AutoMilestones />. */
  const recordScore = useCallback((run: DrillScore) => upsert('drills', run), [upsert])

  const updateConfig = (patch: Partial<DrillConfig>) => {
    const next = { ...config, ...patch }
    setConfig(next)
    saveConfig(next)
  }

  const start = useCallback(
    (cfg: DrillConfig = config) => {
      if (!cfg.ops.length || !validRanges(cfg)) return
      setRunCfg(cfg)
      setSolved([])
      setInput('')
      setReview(null)
      saved.current = false
      setProblem(nextProblem(cfg))
      mistake.current = false
      endAt.current = performance.now() + cfg.durationSec * 1000
      shownAt.current = performance.now()
      setRemaining(cfg.durationSec * 1000)
      setPhase('running')
    },
    [config],
  )

  // Dashboard shortcut: /zetamac?autostart=1 starts a run right away.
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
      durationSec: runCfg.durationSec,
      ops: runCfg.ops,
      ranges: rangesOf(runCfg),
      source: 'builtin',
      opStats: opStats(solved),
      answers: solved.map(toAnswer),
    }
    recordScore(run)
    setReview({ run, prevBest: best, fresh: true })
  }, [phase, solved, runCfg, best, recordScore])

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
      setProblem(nextProblem(runCfg))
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
        duration={runCfg.durationSec}
        best={best}
        onQuit={quit}
      />
    )

  if (review)
    return (
      <ResultsView
        review={review}
        onAgain={() => start(review.fresh ? runCfg : { ...config, ...runConfig(review.run) })}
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
        setReview({ run, prevBest: bestFor(data.drills, runKey(run), run.date), fresh: false })
        window.scrollTo({ top: 0 })
      }}
    />
  )
}

/* ---------- setup ---------- */

/** One stat card of the header (all three the same size). */
function StatCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex h-[78px] w-[176px] shrink-0 flex-col justify-center gap-1 rounded-xl border border-border bg-white px-4">
      <span className="text-xs text-txt-secondary">{label}</span>
      {children}
    </div>
  )
}

const opsLabel = (ops: string[] | undefined) => (ops?.length ? OPS.filter((o) => ops.includes(o)) : OPS).join(' ')

function SetupView({
  config,
  onChange,
  onStart,
  onLogZetamac,
  onReview,
}: {
  config: DrillConfig
  onChange: (p: Partial<DrillConfig>) => void
  onStart: (cfg?: DrillConfig) => void
  onLogZetamac: (run: DrillScore) => void
  onReview: (run: DrillScore) => void
}) {
  const { data } = useData()
  const sorted = useMemo(() => [...data.drills].sort((a, b) => b.date.localeCompare(a.date)), [data.drills])
  const classic = useMemo(() => classicRuns(sorted), [sorted])
  const best = classic.reduce<DrillScore | undefined>((b, d) => (!b || d.score > b.score ? d : b), undefined)
  const last10 = classic.slice(0, 10)
  const prev10 = classic.slice(10, 20)
  const mean = (l: DrillScore[]) => (l.length ? l.reduce((n, d) => n + d.score, 0) / l.length : 0)
  const avg10 = mean(last10)
  const delta = prev10.length ? avg10 - mean(prev10) : null
  const streak = Math.min(GOAL_RUNS, goalStreak(data.drills))
  const lastBuiltin = sorted.find((d) => d.source !== 'zetamac' && d.opStats?.some((o) => o.count))
  const weakest = weakestOp(data.drills)
  const toggleOp = (op: Op) =>
    onChange({ ops: config.ops.includes(op) ? config.ops.filter((o) => o !== op) : OPS.filter((o) => o === op || config.ops.includes(o)) })
  const canStart = config.ops.length > 0 && validRanges(config)
  const isClassic = isClassicConfig(config)
  const label = 'text-[13px] text-txt-secondary'

  return (
    <div className="flex min-w-0 flex-col gap-6 lg:h-[calc(100dvh-130px)] lg:min-h-[600px]" data-zetamac-page>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="flex items-center gap-3 text-[32px] font-bold leading-[1.15] tracking-[-1px] sm:text-[40px]">
          <Zap aria-hidden className="size-8 text-ink" strokeWidth={1.5} /> Zetamac
        </h1>
        <div className="flex flex-wrap gap-4">
          <StatCard label="Best · classic">
            <span className="flex items-baseline gap-2">
              <span className="tabular text-[22px] font-semibold leading-none" data-best-classic>
                {best?.score ?? '—'}
              </span>
              {classic[0] && <span className="tabular text-xs text-txt-secondary">last {classic[0].score}</span>}
            </span>
          </StatCard>
          <StatCard label={`Average · last ${last10.length || 10}`}>
            <span className="flex items-baseline gap-2">
              <span className="tabular text-[22px] font-semibold leading-none">{last10.length ? avg10.toFixed(1) : '—'}</span>
              {delta !== null && (
                <span className={cn('tabular text-xs', delta > 0 ? 'text-success' : delta < 0 ? 'text-danger' : 'text-txt-secondary')}>
                  {delta >= 0 ? '+' : '−'}
                  {Math.abs(delta).toFixed(1)}
                </span>
              )}
            </span>
          </StatCard>
          <StatCard label={`Zetamac ${GOAL}+`}>
            <span className="flex items-baseline gap-2">
              <span className="tabular text-[22px] font-semibold leading-none">
                {streak} / {GOAL_RUNS}
              </span>
              <span className="text-xs text-txt-secondary">in a row</span>
            </span>
            <span className="flex gap-1" aria-label={`${streak} of ${GOAL_RUNS} runs of ${GOAL}+ in a row`}>
              {Array.from({ length: GOAL_RUNS }, (_, i) => (
                <span key={i} className={cn('h-1 flex-1 rounded-full', i < streak ? 'bg-royal' : 'bg-callout')} />
              ))}
            </span>
          </StatCard>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 lg:grid-cols-2">
        {/* New drill */}
        <section aria-label="New drill" className="flex min-h-0 flex-col gap-4 overflow-auto rounded-xl border border-border bg-white p-6 scrollbar-thin">
          <h2 className="text-lg font-semibold tracking-[-0.2px]">New drill</h2>
          <div className="grid grid-cols-[112px_minmax(0,1fr)] items-center gap-x-3 gap-y-3.5">
            <span className={label}>Duration</span>
            <Segmented
              ariaLabel="Duration"
              className="justify-self-start bg-subtle"
              value={config.durationSec}
              onChange={(v) => onChange({ durationSec: v })}
              options={[30, 60, 120, 180].map((s) => ({ value: s, label: `${s} s` }))}
            />
            <span className={label}>Operations</span>
            <span className="flex flex-wrap gap-2">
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
                      'flex h-8 min-w-[52px] items-center justify-center gap-1.5 rounded-md border px-2.5 text-sm font-medium transition-colors',
                      on ? 'border-royal-200 bg-royal-50 text-ink' : 'border-dashed border-border text-txt-tertiary hover:text-ink',
                    )}
                  >
                    {on && <Check className="size-3.5 text-royal" strokeWidth={3} />}
                    {op}
                  </button>
                )
              })}
            </span>
            <span className={label}>Add / Sub</span>
            <RangeFields legend="Add / Sub" symbol="+" a={config.add.a} b={config.add.b} onChange={(a, b) => onChange({ add: { a, b } })} />
            <span className={label}>Mul / Div</span>
            <RangeFields legend="Mul / Div" symbol="×" a={config.mul.a} b={config.mul.b} onChange={(a, b) => onChange({ mul: { a, b } })} />
          </div>
          <div className="flex flex-col gap-2">
            <p className={cn('text-xs text-txt-secondary', (!validRanges(config) || !config.ops.length) && 'text-danger')}>
              {!config.ops.length
                ? 'Pick at least one operation.'
                : validRanges(config)
                  ? '− and ÷ are + and × in reverse. Answers validate as you type — no Enter.'
                  : 'Each range needs min ≤ max (and × factors above 0).'}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              {isClassic ? (
                <span data-config-badge="classic" className="inline-flex items-center gap-1.5 rounded-md bg-[#EDF3EC] px-2 py-1 text-xs font-medium text-success">
                  <Check className="size-3.5" strokeWidth={2.5} /> Classic settings · counts for your best
                </span>
              ) : (
                <>
                  <span data-config-badge="practice" className="inline-flex items-center rounded-md bg-callout px-2 py-1 text-xs font-medium text-txt-secondary">
                    Practice settings · own best
                  </span>
                  <button type="button" onClick={() => onChange({ ...DEFAULT_CONFIG, ops: [...DEFAULT_CONFIG.ops] })} className="text-xs font-medium text-royal hover:underline">
                    Reset to classic
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-lg bg-subtle p-4" aria-label="Last run">
            {lastBuiltin ? (
              <LastRun run={lastBuiltin} onReview={() => onReview(lastBuiltin)} />
            ) : (
              <p className="text-[13px] text-txt-secondary">Your last run's time per operation shows here.</p>
            )}
            <Button
              variant="secondary"
              className="w-full bg-white text-royal"
              disabled={!weakest}
              title={weakest ? `A run with only ${OP_NAME[weakest.op].toLowerCase()}, slowest over your last 10 runs (${weakest.avgSec.toFixed(1)} s)` : 'Needs at least 5 solved per operation in your last 10 runs'}
              onClick={() => weakest && onStart({ ...config, ops: [weakest.op] })}
              data-weakest
            >
              {weakest ? `Drill my weakest: ${OP_NAME[weakest.op]} ${weakest.op}` : 'Drill my weakest · needs 5 solved per operation'}
            </Button>
          </div>

          <div className="mt-auto flex flex-col gap-3 pt-1">
            <Button className="h-11 w-full text-[15px]" disabled={!canStart} onClick={() => onStart()}>
              <Play className="fill-current" /> Start drill · {config.durationSec} s
            </Button>
            <div className="flex items-center gap-3">
              <Button asChild variant="secondary" className="flex-1">
                <a href={ZETAMAC_URL} target="_blank" rel="noopener noreferrer">
                  <ArrowUpRight /> Play on zetamac.com
                </a>
              </Button>
              <span className="shrink-0 text-xs text-txt-tertiary">
                or press <kbd className="rounded border border-border bg-white px-1.5 py-0.5 text-[11px] font-medium text-ink">Space</kbd>
              </span>
            </div>
          </div>
        </section>

        <RecentRuns runs={sorted} bestId={best?.id} onReview={onReview} onLog={onLogZetamac} />
      </div>
    </div>
  )
}

/** Last built-in run: score, average and time per operation (slowest in red). */
function LastRun({ run, onReview }: { run: DrillScore; onReview: () => void }) {
  const stats = OPS.map((op) => run.opStats?.find((o) => o.op === op)).filter((o): o is NonNullable<typeof o> => !!o && o.count > 0)
  const total = stats.reduce((n, o) => n + o.count, 0)
  const avg = total ? stats.reduce((n, o) => n + o.avgSec * o.count, 0) / total : 0
  const max = Math.max(...stats.map((o) => o.avgSec), 0.1)
  const slowest = stats.length > 1 ? [...stats].sort((a, b) => b.avgSec - a.avgSec)[0] : undefined
  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] font-semibold">
          Last run · {format(new Date(run.date), 'EEE H:mm')}
          {!isClassicRun(run) && <span className="font-normal text-txt-secondary"> · practice</span>}
        </p>
        <p className="tabular flex items-baseline gap-2 text-xs text-txt-secondary">
          {run.score} solved{avg ? ` · ${avg.toFixed(1)} s avg` : ''}
          {run.answers?.length ? (
            <button type="button" onClick={onReview} className="font-medium text-royal hover:underline">
              Answers
            </button>
          ) : null}
        </p>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {stats.map((o) => {
          const slow = o === slowest
          return (
            <div key={o.op} className="flex flex-col gap-1.5 rounded-md bg-white px-2.5 py-2" title={`${OP_NAME[o.op as Op] ?? o.op}: ${o.count} solved`}>
              <span className={cn('tabular text-xs', slow ? 'text-danger' : 'text-txt-secondary')}>
                <span className={cn('mr-1.5 font-semibold', slow ? 'text-danger' : 'text-ink')}>{o.op}</span>
                {o.avgSec.toFixed(1)} s
              </span>
              <span className="h-1 overflow-hidden rounded-full bg-callout" aria-hidden>
                <span className={cn('block h-full rounded-full', slow ? 'bg-danger' : 'bg-[#B9B8B3]')} style={{ width: `${(o.avgSec / max) * 100}%` }} />
              </span>
            </div>
          )
        })}
      </div>
    </>
  )
}

function RangeFields({ legend, symbol, a, b, onChange }: { legend: string; symbol: string; a: Range; b: Range; onChange: (a: Range, b: Range) => void }) {
  const parse = (v: string) => {
    const n = parseInt(v.replace(/\D/g, ''), 10)
    return Number.isFinite(n) ? Math.min(9999, n) : 0
  }
  const box = (label: string, value: number, set: (n: number) => void) => (
    <Input className="tabular h-8 w-14 rounded-md px-1 text-center" aria-label={`${legend}: ${label}`} inputMode="numeric" value={value} onChange={(e) => set(parse(e.target.value))} />
  )
  const group = (lo: [string, number, (n: number) => void], hi: [string, number, (n: number) => void]) => (
    <span className="flex items-center gap-1 rounded-lg bg-subtle p-1">
      {box(...lo)}
      <span className="text-xs text-txt-tertiary">–</span>
      {box(...hi)}
    </span>
  )
  return (
    <span className="flex flex-wrap items-center gap-2 text-sm">
      {group(['first operand min', a[0], (n) => onChange([n, a[1]], b)], ['first operand max', a[1], (n) => onChange([a[0], n], b)])}
      <span className="text-txt-secondary">{symbol}</span>
      {group(['second operand min', b[0], (n) => onChange(a, [n, b[1]])], ['second operand max', b[1], (n) => onChange(a, [b[0], n])])}
    </span>
  )
}

type SourceFilter = 'all' | 'builtin' | 'zetamac'
const RUN_COLS = 'grid-cols-[minmax(0,1.55fr)_minmax(0,1.25fr)_minmax(0,0.85fr)_minmax(0,1.05fr)_48px]'

/** History card: fixed column header, every run in a list that scrolls inside the card, log form pinned at the bottom. */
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
  const [filter, setFilter] = useState<SourceFilter>('all')
  const shown = runs.filter((d) => filter === 'all' || (filter === 'zetamac' ? d.source === 'zetamac' : d.source !== 'zetamac'))
  const max = Math.max(1, ...runs.map((d) => d.score))
  return (
    <section aria-label="Recent runs" className="flex min-h-[420px] min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-white lg:min-h-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <h2 className="flex items-baseline gap-2 text-lg font-semibold tracking-[-0.2px]">
          Recent runs <span className="tabular text-[13px] font-normal text-txt-tertiary">{shown.length}</span>
        </h2>
        <Segmented
          ariaLabel="Filter runs by source"
          className="bg-subtle"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'builtin', label: 'In app' },
            { value: 'zetamac', label: 'zetamac.com' },
          ]}
        />
      </div>
      <div role="row" className={cn('grid gap-3 border-y border-border bg-subtle px-6 py-2 text-[11px] font-medium uppercase tracking-[0.06em] text-txt-secondary', RUN_COLS)}>
        <span role="columnheader">When</span>
        <span role="columnheader">Score</span>
        <span role="columnheader">Ops</span>
        <span role="columnheader">Source</span>
        <span role="columnheader">Time</span>
      </div>
      <div className="relative min-h-0 flex-1">
        <ul data-runs-list className="absolute inset-0 overflow-y-auto pb-6 scrollbar-thin">
          {shown.length === 0 ? (
            <li>
              <EmptyState icon={Zap} title={runs.length ? 'No runs from this source' : 'No drill scores yet'} description={runs.length ? undefined : 'Run your first drill to start the history.'} />
            </li>
          ) : (
            shown.map((d) => {
              const isBest = d.id === bestId
              const practice = !isClassicRun(d)
              const cfg = runConfig(d)
              const desc = `${d.durationSec} s · ${opsLabel(d.ops)}${d.source === 'zetamac' ? '' : ` · ${cfg.add.a.join('–')} + ${cfg.add.b.join('–')} · ${cfg.mul.a.join('–')} × ${cfg.mul.b.join('–')}`}${practice ? ' · practice settings' : ''}`
              const content = (
                <>
                  <span className="truncate">{format(new Date(d.date), 'EEE, MMM d · H:mm')}</span>
                  <span className="flex items-center gap-2.5">
                    <span className={cn('tabular w-6 font-semibold', isBest ? 'text-royal' : 'text-ink')}>{d.score}</span>
                    <span className="h-1 w-16 overflow-hidden rounded-full bg-callout" aria-hidden>
                      <span className={cn('block h-full rounded-full', isBest ? 'bg-royal' : 'bg-[#C7C6C1]')} style={{ width: `${(d.score / max) * 100}%` }} />
                    </span>
                  </span>
                  <span className={cn('truncate text-xs tracking-[1.5px]', practice ? 'text-ink' : 'text-txt-tertiary')}>{opsLabel(d.ops)}</span>
                  <span className="truncate text-txt-secondary">{d.source === 'zetamac' ? 'zetamac.com' : practice ? 'Practice' : 'In app'}</span>
                  <span className="tabular text-txt-secondary">{d.durationSec} s</span>
                </>
              )
              const row = cn('grid w-full items-center gap-3 border-b border-border/70 px-6 py-2.5 text-left text-[13px]', RUN_COLS)
              return (
                <li key={d.id} title={desc} data-run={d.id}>
                  {d.answers?.length ? (
                    <button type="button" onClick={() => onReview(d)} className={cn(row, 'hover:bg-subtle')} aria-label={`Review answers of the run of ${format(new Date(d.date), 'EEE, MMM d · H:mm')}, score ${d.score}`}>
                      {content}
                    </button>
                  ) : (
                    <div className={row}>{content}</div>
                  )}
                </li>
              )
            })
          )}
        </ul>
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white to-transparent" />
      </div>
      <ZetamacLog onLog={onLog} />
    </section>
  )
}

/** Play on the real site, then log the score so history and the roadmap count it (classic setting). */
function ZetamacLog({ onLog }: { onLog: (run: DrillScore) => void }) {
  const toast = useToast()
  const [value, setValue] = useState('')
  const score = /^\d{1,3}$/.test(value) ? Number(value) : NaN
  const valid = Number.isInteger(score) && score >= 0 && score <= 300
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) return
    onLog({ id: uid('d-'), date: new Date().toISOString(), score, durationSec: 120, ops: [...OPS], source: 'zetamac' })
    toast({ title: 'Zetamac score logged', description: `${score} · counts toward your classic best and the roadmap` })
    setValue('')
  }
  return (
    <form onSubmit={submit} className="flex items-center gap-3 border-t border-border bg-subtle px-6 py-3">
      <label htmlFor="zetamac-score" className="flex-1 text-[13px] text-txt-secondary">
        Played on zetamac.com?
      </label>
      <Input
        id="zetamac-score"
        className="h-9 w-24 bg-white"
        inputMode="numeric"
        placeholder="Score"
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/\D/g, '').slice(0, 3))}
      />
      <Button type="submit" variant="secondary" className="bg-white" disabled={!valid}>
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
  /** Best is per setting: classic (with zetamac.com scores) or this practice setting. */
  const classic = isClassicRun(run)
  const bestName = classic ? 'classic best' : 'best for these settings'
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
        title="Zetamac"
        subtitle={`${fresh ? 'Run finished' : `Run of ${format(new Date(run.date), 'EEE, MMM d · H:mm')}`} · ${run.durationSec} s · ${opsLabel(run.ops)} · ${classic ? 'classic settings' : 'practice settings'}`}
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
            <span className="font-medium text-royal">New {bestName}{prevBest ? ` · +${run.score - prevBest}` : ''}</span>
          ) : (
            <span className="text-txt-secondary">
              {classic ? 'Classic best' : 'Best for these settings'} {prevBest}
            </span>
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
                {streak} / {GOAL_RUNS} runs in a row
                {!classic ? ' — practice runs don’t count' : fresh && run.score < GOAL ? ` — ${run.score} restarts the streak` : ''}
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
