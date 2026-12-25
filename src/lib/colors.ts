/**
 * Subject colours (Figma “Subject tags”, option F · Gradient tint).
 * Every subject colour gets a neighbour hue for its gradient; the default palette uses the
 * mock-up's pairs, any custom colour gets a derived one (hue + 30°, a bit lighter).
 */

/** Ink the tag text is mixed with (Figma ink). */
export const TAG_INK = '#121216'

const KNOWN_NEIGHBOURS: Record<string, string> = {
  '#1F3FD1': '#7C8CFF',
  '#7C3AED': '#D06BF5',
  '#0E8FD6': '#3CCFD9',
  '#0F9F6E': '#7AD35A',
  '#E58A00': '#FFC23D',
  '#E5484D': '#FF8A5B',
  '#DB2777': '#9B5CF6',
  '#D6409F': '#9B5CF6',
  '#121216': '#6B6D7C',
}

type RGB = [number, number, number]

export function parseHex(hex: string): RGB | null {
  let h = hex.trim().replace(/^#/, '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  if (!/^[0-9a-f]{6}$/i.test(h)) return null
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB
}

function toHex([r, g, b]: RGB): string {
  return '#' + [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('').toUpperCase()
}

function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  h *= 60
  return [h, s, l]
}

function hslToRgb(h: number, s: number, l: number): RGB {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [f(0) * 255, f(8) * 255, f(4) * 255]
}

/** The neighbour hue used as the second stop of a subject's gradient. */
export function neighbourColor(color: string): string {
  const key = color.trim().toUpperCase()
  if (KNOWN_NEIGHBOURS[key]) return KNOWN_NEIGHBOURS[key]
  const rgb = parseHex(color)
  if (!rgb) return color
  const [h, s, l] = rgbToHsl(rgb)
  return toHex(hslToRgb((h + 30) % 360, Math.min(1, s + 0.05), Math.min(0.78, l + 0.14)))
}

/** `color` with an alpha in [0, 1], as rgba(). */
export function withAlpha(color: string, alpha: number): string {
  const rgb = parseHex(color)
  if (!rgb) return color
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`
}

/** Mix `color` with `other`; `amount` is the share of `other` (0–1). */
export function mix(color: string, other: string, amount: number): string {
  const a = parseHex(color)
  const b = parseHex(other)
  if (!a || !b) return color
  return toHex([0, 1, 2].map((i) => a[i] * (1 - amount) + b[i] * amount) as RGB)
}

/** Everything a subject-coloured element needs. */
export function subjectColors(color: string) {
  const to = neighbourColor(color)
  return {
    from: color,
    to,
    /** 90° gradient, solid: dots, bars, the left stripe of a session block. */
    gradient: `linear-gradient(90deg, ${color}, ${to})`,
    /** Vertical solid gradient (session block stripe). */
    gradientY: `linear-gradient(180deg, ${color}, ${to})`,
    /** Tag background: colour at 16 % → neighbour at 5 %. */
    tint: `linear-gradient(90deg, ${withAlpha(color, 0.16)}, ${withAlpha(to, 0.05)})`,
    /** Tag text: the colour mixed 25 % with the ink. */
    text: mix(color, TAG_INK, 0.25),
  }
}
