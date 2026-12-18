/**
 * Zetamac-style arithmetic drill (own implementation).
 * Default game: + and − over [2,100]×[2,100], × and ÷ over [2,12]×[2,100].
 * Subtraction is addition in reverse, division is multiplication in reverse,
 * so answers are always positive integers.
 */
export type Op = '+' | '−' | '×' | '÷'
export const OPS: Op[] = ['+', '−', '×', '÷']
export const OP_NAME: Record<Op, string> = { '+': 'Addition', '−': 'Subtraction', '×': 'Multiplication', '÷': 'Division' }

export type Range = [number, number]

export interface DrillConfig {
  durationSec: number
  ops: Op[]
  add: { a: Range; b: Range }
  mul: { a: Range; b: Range }
}

export const DEFAULT_CONFIG: DrillConfig = {
  durationSec: 120,
  ops: ['+', '−', '×', '÷'],
  add: { a: [2, 100], b: [2, 100] },
  mul: { a: [2, 12], b: [2, 100] },
}

export interface Problem {
  text: string
  answer: number
  op: Op
}

const rand = ([min, max]: Range) => min + Math.floor(Math.random() * (max - min + 1))

export function nextProblem(cfg: DrillConfig): Problem {
  const op = cfg.ops[Math.floor(Math.random() * cfg.ops.length)]
  switch (op) {
    case '+': {
      const a = rand(cfg.add.a), b = rand(cfg.add.b)
      return { op, text: `${a} + ${b}`, answer: a + b }
    }
    case '−': {
      const a = rand(cfg.add.a), b = rand(cfg.add.b)
      return { op, text: `${a + b} − ${a}`, answer: b }
    }
    case '×': {
      const a = rand(cfg.mul.a), b = rand(cfg.mul.b)
      return { op, text: `${a} × ${b}`, answer: a * b }
    }
    case '÷': {
      const a = rand(cfg.mul.a), b = rand(cfg.mul.b)
      return { op, text: `${a * b} ÷ ${a}`, answer: b }
    }
  }
}

/** Strict: digits with an optional leading minus; whitespace never validates. */
export function isCorrect(input: string, p: Problem): boolean {
  return /^-?\d+$/.test(input) && Number(input) === p.answer
}

/** Keep only digits and a single leading "-". */
export function sanitizeAnswer(value: string): string {
  const neg = value.trimStart().startsWith('-')
  return (neg ? '-' : '') + value.replace(/\D/g, '')
}

export function validRanges(cfg: DrillConfig) {
  const ok = ([lo, hi]: Range) => Number.isInteger(lo) && Number.isInteger(hi) && lo >= 0 && lo <= hi
  const mulOk = ok(cfg.mul.a) && ok(cfg.mul.b) && cfg.mul.a[0] > 0 // ÷ by zero guard
  return ok(cfg.add.a) && ok(cfg.add.b) && mulOk
}

export interface SolvedProblem extends Problem {
  ms: number
  mistake: boolean
}

export interface OpStat {
  op: Op
  count: number
  /** Average seconds per correct answer (0 when count = 0). */
  avgSec: number
}

export function opStats(solved: SolvedProblem[]): OpStat[] {
  return OPS.map((op) => {
    const list = solved.filter((s) => s.op === op)
    const avgSec = list.length ? +(list.reduce((n, s) => n + s.ms, 0) / list.length / 1000).toFixed(2) : 0
    return { op, count: list.length, avgSec }
  })
}

const CONFIG_KEY = 'quant-prep:ui:drill-config:v2'
const isRange = (r: unknown): r is Range => Array.isArray(r) && r.length === 2 && r.every((n) => Number.isInteger(n))

export function loadConfig(): DrillConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY)
    if (!raw) return DEFAULT_CONFIG
    const c = JSON.parse(raw) as Partial<DrillConfig>
    const cfg: DrillConfig = {
      durationSec: [30, 60, 120, 180].includes(c.durationSec as number) ? (c.durationSec as number) : 120,
      ops: Array.isArray(c.ops) ? OPS.filter((o) => c.ops!.includes(o)) : [...OPS],
      add: isRange(c.add?.a) && isRange(c.add?.b) ? { a: c.add.a, b: c.add.b } : DEFAULT_CONFIG.add,
      mul: isRange(c.mul?.a) && isRange(c.mul?.b) ? { a: c.mul.a, b: c.mul.b } : DEFAULT_CONFIG.mul,
    }
    if (!cfg.ops.length) cfg.ops = [...OPS]
    return validRanges(cfg) ? cfg : DEFAULT_CONFIG
  } catch {
    return DEFAULT_CONFIG
  }
}

export function saveConfig(c: DrillConfig) {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(c))
  } catch {
    /* storage unavailable: keep in memory */
  }
}
