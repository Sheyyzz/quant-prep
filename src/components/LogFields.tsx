import { Select } from './ui/input'
import { formatMinutes } from '@/lib/dates'

/** 15 min → 6 h in 15-minute steps. */
export const DURATIONS = Array.from({ length: 24 }, (_, i) => (i + 1) * 15)

export function DurationSelect({
  value,
  onChange,
  id,
}: {
  value: number
  onChange: (m: number) => void
  id?: string
}) {
  const options = DURATIONS.includes(value) ? DURATIONS : [...DURATIONS, value].sort((a, b) => a - b)
  return (
    <Select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {options.map((m) => (
        <option key={m} value={m}>
          {formatMinutes(m)}
        </option>
      ))}
    </Select>
  )
}
