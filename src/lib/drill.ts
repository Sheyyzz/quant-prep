export type Op = '+' | '−' | '×' | '÷'
export const OPS: Op[] = ['+', '−', '×', '÷']
export const OP_NAME: Record<Op, string> = { '+': 'Addition', '−': 'Subtraction', '×': 'Multiplication', '÷': 'Division' }

export interface DrillConfig {
  durationSec: number
  ops: Op[]
  addMin: number
  addMax: number
  mulMin: number
  mulMax: number
  /** Second factor range for × and ÷ (Zetamac default 2–100). */
  mul2Min: number
  mul2Max: number
}

export const DEFAULT_CONFIG: DrillConfig = {
  durationSec: 120,
  ops: [...OPS],
  addMin: 2,
  addMax: 100,
  mulMin: 2,
  mulMax: 12,
  mul2Min: 2,
  mul2Max: 100,
}

export interface Problem {
  a: number
  b: number
  op: Op
  answer: number
}

const rint = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1))

/** Zetamac rules: − is the inverse of +, ÷ is the inverse of ×. */
export function nextProblem(cfg: DrillConfig, prev?: Problem): Problem {
  for (let i = 0; i < 10; i++) {
    const op = cfg.ops[rint(0, cfg.ops.length - 1)]
    let p: Problem
    if (op === '+' || op === '−') {
      const x = rint(cfg.addMin, cfg.addMax)
      const y = rint(cfg.addMin, cfg.addMax)
      p = op === '+' ? { a: x, b: y, op, answer: x + y } : { a: x + y, b: x, op, answer: y }
    } else {
      const x = rint(cfg.mulMin, cfg.mulMax)
      const y = rint(cfg.mul2Min, cfg.mul2Max)
      p = op === '×' ? { a: x, b: y, op, answer: x * y } : { a: x * y, b: x, op, answer: y }
    }
    if (!prev || prev.a !== p.a || prev.b !== p.b || prev.op !== p.op) return p
  }
  return { a: 2, b: 2, op: '+', answer: 4 }
}

export interface SolvedProblem extends Problem {
  ms: number
  mistake: boolean
}

export function opStats(solved: SolvedProblem[]) {
  return OPS.map((op) => {
    const list = solved.filter((s) => s.op === op)
    const avg = list.length ? list.reduce((n, s) => n + s.ms, 0) / list.length / 1000 : 0
    return { op, count: list.length, avg }
  })
}

export function loadConfig(): DrillConfig {
  try {
    const raw = localStorage.getItem('quant-prep:ui:drill-config')
    if (!raw) return DEFAULT_CONFIG
    const c = { ...DEFAULT_CONFIG, ...JSON.parse(raw) } as DrillConfig
    c.ops = c.ops.filter((o) => OPS.includes(o))
    if (!c.ops.length) c.ops = [...OPS]
    return c
  } catch {
    return DEFAULT_CONFIG
  }
}

export function saveConfig(c: DrillConfig) {
  try {
    localStorage.setItem('quant-prep:ui:drill-config', JSON.stringify(c))
  } catch {
    /* storage unavailable: keep in memory */
  }
}
