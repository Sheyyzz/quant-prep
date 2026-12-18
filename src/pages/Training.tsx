import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { format, subDays } from 'date-fns'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Check, Clock, ExternalLink, Play, Plus, RotateCcw, Trophy, X, Zap } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { StatCard } from '@/components/StatCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast-context'
import { useData } from '@/data/hooks'
import type { DrillScore } from '@/data/types'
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
import { cn, uid } from '@/lib/utils'
import * as DialogPrimitive from '@radix-ui/react-dialog'

const GOAL = 50
const GOAL_RUNS = 5
const ZETAMAC_MILESTONE = 'ms-zetamac-50'
const ZETAMAC_URL = 'https://arithmetic.zetamac.com'

type Phase = 'setup' | 'running' | 'done'

/** Consecutive most-recent runs at or above the goal. */
function goalStreak(drills: DrillScore[]) {
  const sorted = [...drills].sort((a, b) => b.date.localeCompare(a.date))
  let n = 0
  for (const d of sorted) {
    if (d.score >= GOAL) n++
    else break
  }
  return n
}

export default function TrainingPage() {
  const { data, upsert } = useData()
  const toast = useToast()
  const [config, setConfig] = useState<DrillConfig>(loadConfig)
  const [phase, setPhase] = useState<Phase>('setup')
  const [problem, setProblem] = useState<Problem>(() => nextProblem(config))
  const [input, setInput] = useState('')
  const [solved, setSolved] = useState<SolvedProblem[]>([])
  const [remaining, setRemaining] = useState(config.durationSec * 1000)
  const [result, setResult] = useState<{ score: number; prevBest: number; solved: SolvedProblem[] } | null>(null)
  const endAt = useRef(0)
  const shownAt = useRef(0)
  const mistake = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const best = data.drills.reduce((m, d) => Math.max(m, d.score), 0)

  /** Saves a run (built-in or logged from zetamac.com) and checks the roadmap milestone. */
  const recordScore = useCallback(
    (run: DrillScore) => {
      upsert('drills', run)
      // Roadmap: 50+ on 5 runs in a row (both sources count) checks the milestone.
      const streak = goalStreak([...data.drills, run])
      const ms = data.milestones.find((m) => m.id === ZETAMAC_MILESTONE)
      if (streak >= GOAL_RUNS && ms && !ms.done) {
        upsert('milestones', { ...ms, done: true, doneAt: new Date().toISOString() })
        toast({ title: `Milestone unlocked: ${ms.title}`, description: 'Checked on your roadmap', tone: 'milestone' })
      }
    },
    [upsert, data.drills, data.milestones, toast],
  )

  const updateConfig = (patch: Partial<DrillConfig>) => {
    const next = { ...config, ...patch }
    setConfig(next)
    saveConfig(next)
  }

  const start = useCallback(() => {
    if (!config.ops.length) return
    setSolved([])
    setInput('')
    setResult(null)
    const p = nextProblem(config)
    setProblem(p)
    mistake.current = false
    endAt.current = performance.now() + config.durationSec * 1000
    shownAt.current = performance.now()
    setRemaining(config.durationSec * 1000)
    setPhase('running')
  }, [config])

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

  // Save when the clock runs out
  useEffect(() => {
    if (phase !== 'done' || result) return
    const score = solved.length
    setResult({ score, prevBest: best, solved })
    recordScore({
      id: uid('d-'),
      date: new Date().toISOString(),
      score,
      durationSec: config.durationSec,
      ops: config.ops,
      source: 'builtin',
      opStats: opStats(solved),
    })
  }, [phase, result, solved, config, best, recordScore])

  // Keyboard: Space to start, Esc to quit
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (phase === 'setup' && e.code === 'Space' && tag !== 'INPUT' && tag !== 'BUTTON' && tag !== 'TEXTAREA') {
        e.preventDefault()
        start()
      } else if (phase === 'running' && e.key === 'Escape') {
        quit()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, start, quit])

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

  return (
    <div className="grid flex-1 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,640fr)_minmax(0,632fr)]">
      {phase === 'setup' ? (
        <>
          <SetupCard config={config} onChange={updateConfig} onStart={start} onLogZetamac={recordScore} />
          <HistoryCard />
        </>
      ) : (
        <>
          <RunningCard
            problem={problem}
            input={input}
            onInput={onInput}
            inputRef={inputRef}
            solved={solved}
            remaining={remaining}
            duration={config.durationSec}
            onQuit={quit}
          />
          <PaceSide solved={solved} remaining={remaining} duration={config.durationSec} best={best} />
        </>
      )}
      <ResultsDialog
        result={result}
        open={phase === 'done' && !!result}
        onClose={() => setPhase('setup')}
        onAgain={start}
      />
    </div>
  )
}

function SetupCard({
  config,
  onChange,
  onStart,
  onLogZetamac,
}: {
  config: DrillConfig
  onChange: (p: Partial<DrillConfig>) => void
  onStart: () => void
  onLogZetamac: (run: DrillScore) => void
}) {
  const toggleOp = (op: Op) =>
    onChange({ ops: config.ops.includes(op) ? config.ops.filter((o) => o !== op) : OPS.filter((o) => o === op || config.ops.includes(o)) })

  return (
    <Card className="flex min-w-0 flex-col gap-5 p-6 sm:p-8">
      <Badge tone="soft" className="self-start">
        Zetamac-style arithmetic drill
      </Badge>
      <div>
        <h1 className="text-[32px] font-medium leading-[1.15] tracking-[-1px]">Mental math</h1>
        <p className="mt-3 text-[13px] leading-relaxed text-txt-secondary">
          Answer as many problems as you can in {config.durationSec} seconds. Answers are accepted as soon as they are correct — no
          Enter needed.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-xs text-txt-secondary">Duration</span>
        <Segmented
          ariaLabel="Duration"
          className="self-start bg-subtle"
          value={config.durationSec}
          onChange={(v) => onChange({ durationSec: v })}
          options={[30, 60, 120, 180].map((s) => ({ value: s, label: `${s} s` }))}
        />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-xs text-txt-secondary">Operations</span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {OPS.map((op) => {
            const on = config.ops.includes(op)
            return (
              <button
                key={op}
                type="button"
                aria-pressed={on}
                onClick={() => toggleOp(op)}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-2xl border py-3 transition-colors',
                  on ? 'border-royal bg-royal-50 text-royal' : 'border-border text-txt-secondary hover:bg-subtle',
                )}
              >
                <span className="text-xl font-medium">{op}</span>
                <span className="text-xs">{OP_NAME[op]}</span>
              </button>
            )
          })}
        </div>
        {config.ops.length === 0 && <p className="text-xs text-danger">Pick at least one operation.</p>}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <RangeFields
          legend="Add / Sub range"
          symbol="+"
          a={config.add.a}
          b={config.add.b}
          onChange={(a, b) => onChange({ add: { a, b } })}
        />
        <RangeFields
          legend="Mul / Div range"
          symbol="×"
          a={config.mul.a}
          b={config.mul.b}
          onChange={(a, b) => onChange({ mul: { a, b } })}
        />
      </div>
      {!validRanges(config) && <p className="-mt-2 text-xs text-danger">Each range needs min ≤ max (and × factors above 0).</p>}
      <div className="flex-1" />
      <Button
        variant="dark"
        className="min-h-14 w-full text-[15px]"
        disabled={!config.ops.length || !validRanges(config)}
        onClick={onStart}
      >
        <Play /> Start drill · {config.durationSec} s
      </Button>
      <p className="-mt-2 text-center text-xs text-txt-tertiary">
        Press <kbd className="rounded-md border border-border px-1.5 py-0.5 text-ink">Space</kbd> to start
      </p>
      <ZetamacLog onLog={onLogZetamac} />
    </Card>
  )
}

function RangeFields({
  legend,
  symbol,
  a,
  b,
  onChange,
}: {
  legend: string
  symbol: string
  a: Range
  b: Range
  onChange: (a: Range, b: Range) => void
}) {
  const parse = (v: string) => {
    const n = parseInt(v.replace(/\D/g, ''), 10)
    return Number.isFinite(n) ? Math.min(9999, n) : 0
  }
  const box = (label: string, value: number, set: (n: number) => void) => (
    <Input className="h-11 px-1 text-center" aria-label={`${legend}: ${label}`} inputMode="numeric" value={value} onChange={(e) => set(parse(e.target.value))} />
  )
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-xs text-txt-secondary">{legend}</legend>
      <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] items-center gap-1">
        {box('first operand min', a[0], (n) => onChange([n, a[1]], b))}
        <span className="text-txt-tertiary">–</span>
        {box('first operand max', a[1], (n) => onChange([a[0], n], b))}
        <span className="px-0.5 text-txt-secondary">{symbol}</span>
        {box('second operand min', b[0], (n) => onChange(a, [n, b[1]]))}
        <span className="text-txt-tertiary">–</span>
        {box('second operand max', b[1], (n) => onChange(a, [b[0], n]))}
      </div>
    </fieldset>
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
    <div className="flex flex-col gap-3 border-t border-border pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] font-medium">Played on the original site?</p>
        <Button asChild variant="secondary" size="sm">
          <a href={ZETAMAC_URL} target="_blank" rel="noopener noreferrer">
            Play on zetamac.com <ExternalLink />
          </a>
        </Button>
      </div>
      <form onSubmit={submit} className="flex gap-2">
        <Input
          aria-label="Log a Zetamac score"
          inputMode="numeric"
          placeholder="Log a Zetamac score (120 s default game)"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, '').slice(0, 3))}
        />
        <Button type="submit" disabled={!valid} className="min-h-12">
          <Plus /> Log
        </Button>
      </form>
    </div>
  )
}

function fmtClock(ms: number) {
  const s = Math.ceil(ms / 1000)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

function RunningCard({
  problem,
  input,
  onInput,
  inputRef,
  solved,
  remaining,
  duration,
  onQuit,
}: {
  problem: Problem
  input: string
  onInput: (v: string) => void
  inputRef: React.RefObject<HTMLInputElement | null>
  solved: SolvedProblem[]
  remaining: number
  duration: number
  onQuit: () => void
}) {
  const progress = 1 - remaining / (duration * 1000)
  return (
    <section aria-label="Drill in progress" className="flex min-h-[560px] min-w-0 flex-col gap-6 rounded-4xl bg-ink p-6 text-white sm:p-10">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-ink-muted">Score</p>
          <p className="tabular text-2xl font-medium" aria-live="polite">
            {solved.length}
          </p>
        </div>
        <span className="tabular inline-flex items-center gap-2 rounded-full bg-ink-soft px-4 py-2 text-[15px] font-medium" aria-label="Time left">
          <Clock className="size-[18px]" /> {fmtClock(remaining)}
        </span>
        <Button variant="secondary" size="sm" onClick={onQuit}>
          <X /> Quit · Esc
        </Button>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-ink-soft">
        <div className="h-full rounded-full bg-royal" style={{ width: `${progress * 100}%` }} />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-6">
        <p className="text-xs text-ink-muted">Problem {solved.length + 1}</p>
        <p className="tabular text-center text-[56px] font-medium leading-none tracking-[-2px] sm:text-[88px]" aria-live="polite">
          {problem.text} =
        </p>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => onInput(e.target.value)}
          inputMode="numeric"
          autoComplete="off"
          aria-label="Your answer"
          className="tabular h-20 w-full max-w-[260px] rounded-2xl border-2 border-royal bg-ink-soft text-center text-[44px] font-medium text-white caret-royal-200 focus:outline-none"
        />
        <p className="text-xs text-ink-muted">Type the answer — it validates automatically</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {solved.slice(-4).map((s, i) => (
          <span key={`${solved.length}-${i}`} className="tabular inline-flex items-center gap-1.5 rounded-full bg-ink-soft px-3 py-1.5 text-xs text-ink-muted">
            <Check className="size-3.5 text-success" />
            {s.text} = {s.answer}
          </span>
        ))}
      </div>
    </section>
  )
}

function PaceSide({ solved, remaining, duration, best }: { solved: SolvedProblem[]; remaining: number; duration: number; best: number }) {
  const { data } = useData()
  const elapsed = duration * 1000 - remaining
  const projected = elapsed > 3000 ? Math.round((solved.length / elapsed) * duration * 1000) : 0
  const avg = solved.length ? solved.reduce((n, s) => n + s.ms, 0) / solved.length / 1000 : 0
  const slowest = opStats(solved)
    .filter((o) => o.count)
    .sort((a, b) => b.avgSec - a.avgSec)[0]
  const streak = Math.min(GOAL_RUNS, goalStreak(data.drills))
  return (
    <aside className="flex min-w-0 flex-col gap-6">
      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Pace</h2>
        <Row label="Projected score" value={projected || '—'} />
        <Row label="Personal best" value={best || '—'} />
        <Row label="Avg time / problem" value={avg ? `${avg.toFixed(1)} s` : '—'} />
        <Row label="Slowest op" value={slowest ? `${slowest.op} · ${slowest.avgSec.toFixed(1)} s` : '—'} />
      </Card>
      <GoalCard streak={streak} />
    </aside>
  )
}

function GoalCard({ streak }: { streak: number }) {
  return (
    <div className="flex flex-col gap-3 rounded-4xl bg-royal p-6 text-white">
      <Trophy className="size-[22px]" />
      <h2 className="text-lg font-medium">Roadmap goal: {GOAL}+</h2>
      <p className="text-xs leading-relaxed text-white/80">
        Hit {GOAL}+ on {GOAL_RUNS} runs in a row to check the “Zetamac {GOAL}+” milestone.
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/25">
        <div className="h-full rounded-full bg-white" style={{ width: `${(streak / GOAL_RUNS) * 100}%` }} />
      </div>
      <p className="text-xs text-white/80">
        {streak} / {GOAL_RUNS} runs
      </p>
    </div>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between text-[13px]">
      <span className="text-txt-secondary">{label}</span>
      <span className="tabular font-medium">{value}</span>
    </div>
  )
}

function ResultsDialog({
  result,
  open,
  onClose,
  onAgain,
}: {
  result: { score: number; prevBest: number; solved: SolvedProblem[] } | null
  open: boolean
  onClose: () => void
  onAgain: () => void
}) {
  const { data } = useData()
  if (!result) return null
  const { score, prevBest, solved } = result
  const pb = score > prevBest && score > 0
  const acc = solved.length ? Math.round((solved.filter((s) => !s.mistake).length / solved.length) * 100) : 0
  const avg = solved.length ? solved.reduce((n, s) => n + s.ms, 0) / solved.length / 1000 : 0
  const stats = opStats(solved)
  const maxCount = Math.max(1, ...stats.map((s) => s.count))
  const streak = Math.min(GOAL_RUNS, goalStreak(data.drills))
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent hideClose className="max-w-[420px] items-center text-center">
        <div className="grid size-14 place-items-center rounded-full bg-royal-50 text-royal">
          <Trophy className="size-6" />
        </div>
        <DialogPrimitive.Title className="text-2xl font-medium tracking-[-0.5px]">Time’s up!</DialogPrimitive.Title>
        <DialogPrimitive.Description className="sr-only">Results of your drill</DialogPrimitive.Description>
        <p className="tabular -my-2 text-[64px] font-medium leading-none tracking-[-2px]">{score}</p>
        {pb ? (
          <Badge>New personal best{prevBest ? ` · +${score - prevBest}` : ''}</Badge>
        ) : (
          <Badge tone="neutral">Personal best · {prevBest}</Badge>
        )}
        <div className="grid w-full grid-cols-3 gap-2">
          <Mini value={`${acc}%`} label="Accuracy" />
          <Mini value={`${avg.toFixed(1)} s`} label="Avg / problem" />
          <Mini value={`${streak} of ${GOAL_RUNS}`} label={`${GOAL}+ streak`} />
        </div>
        <ul className="flex w-full flex-col gap-2">
          {stats.map((s) => (
            <li key={s.op} className="flex items-center gap-3 text-xs">
              <span className="w-3 font-medium text-royal">{s.op}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-royal-50">
                <div className="h-full rounded-full bg-royal" style={{ width: `${(s.count / maxCount) * 100}%` }} />
              </div>
              <span className="tabular w-16 text-right text-txt-secondary">
                {s.count} · {s.count ? `${s.avgSec.toFixed(1)} s` : '—'}
              </span>
            </li>
          ))}
        </ul>
        <div className="grid w-full grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onClose}>
            View history
          </Button>
          <Button variant="dark" onClick={onAgain} autoFocus>
            <RotateCcw /> Play again
          </Button>
        </div>
        <p className="text-xs text-txt-tertiary">Score saved to Training history</p>
      </DialogContent>
    </Dialog>
  )
}

function Mini({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-subtle px-2 py-3">
      <p className="tabular text-[15px] font-medium">{value}</p>
      <p className="text-xs text-txt-secondary">{label}</p>
    </div>
  )
}

type HistoryRange = '7d' | '30d' | 'all'

function HistoryCard() {
  const { data } = useData()
  const [range, setRange] = useState<HistoryRange>('30d')
  const sorted = useMemo(() => [...data.drills].sort((a, b) => a.date.localeCompare(b.date)), [data.drills])
  const from = range === 'all' ? '' : subDays(new Date(), range === '7d' ? 7 : 30).toISOString()
  const shown = sorted.filter((d) => d.date >= from)
  const best = sorted.reduce<DrillScore | undefined>((b, d) => (!b || d.score > b.score ? d : b), undefined)
  const last10 = sorted.slice(-10)
  const prev10 = sorted.slice(-20, -10)
  const mean = (xs: DrillScore[]) => (xs.length ? xs.reduce((n, d) => n + d.score, 0) / xs.length : 0)
  const delta = prev10.length ? mean(last10) - mean(prev10) : 0
  const points = shown.map((d, i) => ({ i, t: format(new Date(d.date), 'MMM d'), score: d.score, full: format(new Date(d.date), 'MMM d, HH:mm') }))
  const yMax = Math.max(GOAL + 10, ...shown.map((d) => d.score + 5))

  return (
    <Card className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-medium tracking-[-0.5px]">Score history</h2>
        <Segmented
          ariaLabel="Range"
          className="bg-subtle"
          value={range}
          onChange={setRange}
          options={[
            { value: '7d', label: '7d' },
            { value: '30d', label: '30d' },
            { value: 'all', label: 'All' },
          ]}
        />
      </div>
      {sorted.length === 0 ? (
        <EmptyState icon={Zap} title="No drill scores yet" description="Run your first 120 s drill to start the score history." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard dark label="Best score" value={best?.score ?? 0} caption={best ? format(new Date(best.date), 'MMM d') : undefined} />
            <StatCard label="Avg (last 10)" value={mean(last10).toFixed(1)} caption={prev10.length ? `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}` : undefined} />
            <StatCard label="Runs" value={shown.length} caption={range === 'all' ? 'all time' : `last ${range}`} />
          </div>
          {shown.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-txt-secondary">No runs in this range.</p>
          ) : (
            <div className="h-[220px]" role="img" aria-label="Score per run">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={points} margin={{ top: 10, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#E3E5EE" />
                  <XAxis
                    dataKey="i"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: '#A2A5B5' }}
                    tickFormatter={(i: number) => points[i]?.t ?? ''}
                    minTickGap={24}
                  />
                  <YAxis axisLine={false} tickLine={false} domain={[0, yMax]} tick={{ fontSize: 12, fill: '#A2A5B5' }} />
                  <ReferenceLine y={GOAL} stroke="#E58A00" strokeDasharray="6 4" strokeWidth={1.5} />
                  <Tooltip
                    cursor={{ stroke: '#B6C4F6' }}
                    content={({ active, payload }) =>
                      active && payload?.length ? (
                        <div className="rounded-xl bg-ink px-3 py-2 text-xs text-white">
                          {payload[0].payload.full} · {payload[0].payload.score}
                        </div>
                      ) : null
                    }
                  />
                  <Line type="monotone" dataKey="score" stroke="#1F3FD1" strokeWidth={2.5} dot={false} activeDot={{ r: 5, fill: '#1F3FD1' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="flex flex-wrap gap-4 text-xs text-txt-secondary">
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 rounded bg-royal" /> Score per run
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 rounded bg-warning" /> Goal: {GOAL}+ (top firms cutoff)
            </span>
          </div>
          <div className="overflow-x-auto rounded-3xl border border-border">
            <table className="w-full min-w-[480px] text-left text-[13px]">
              <thead className="bg-subtle text-xs text-txt-secondary">
                <tr>
                  <th className="px-4 py-3 font-normal">Date</th>
                  <th className="px-4 py-3 font-normal">Score</th>
                  <th className="px-4 py-3 font-normal">Ops</th>
                  <th className="px-4 py-3 font-normal">Source</th>
                  <th className="px-4 py-3 font-normal">Duration</th>
                </tr>
              </thead>
              <tbody>
                {[...sorted]
                  .reverse()
                  .slice(0, 6)
                  .map((d) => (
                    <tr key={d.id} className="border-t border-border">
                      <td className="px-4 py-3">{format(new Date(d.date), 'MMM d, H:mm')}</td>
                      <td className={cn('tabular px-4 py-3', d.id === best?.id && 'text-royal')}>
                        {d.score}
                        {d.id === best?.id && ' · best'}
                      </td>
                      <td className="px-4 py-3 tracking-[2px]">{(d.ops ?? OPS).join(' ')}</td>
                      <td className="px-4 py-3 text-txt-secondary">{d.source === 'zetamac' ? 'zetamac.com' : 'Built-in'}</td>
                      <td className="px-4 py-3">{d.durationSec} s</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  )
}
