import type { CSSProperties } from 'react'
import type { Subject } from '@/data/types'
import { subjectColors } from '@/lib/colors'
import { cn } from '@/lib/utils'

/** 7 px subject dot, filled with the subject's gradient. */
export function SubjectDot({ color, className, style }: { color: string; className?: string; style?: CSSProperties }) {
  return <span aria-hidden className={cn('inline-block size-[7px] shrink-0 rounded-full', className)} style={{ background: subjectColors(color).gradient, ...style }} />
}

/** Selectable subject chip (session / task dialogs). */
export function SubjectChip({
  subject,
  selected,
  onClick,
  className,
  size = 'md',
}: {
  subject: Pick<Subject, 'name' | 'color'>
  selected?: boolean
  onClick?: () => void
  className?: string
  size?: 'md' | 'sm'
}) {
  const Comp = onClick ? 'button' : 'span'
  const c = subjectColors(subject.color)
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-pressed={onClick ? !!selected : undefined}
      className={cn(
        'inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border font-medium transition-colors',
        size === 'md' ? 'min-h-8 px-2.5 text-[13px]' : 'min-h-6 px-2 text-xs',
        selected ? 'border-transparent' : 'border-border bg-white text-ink',
        onClick && !selected && 'hover:bg-hover',
        className,
      )}
      style={selected ? { background: c.tint, color: c.text, boxShadow: `inset 0 0 0 1px ${c.from}33` } : undefined}
    >
      <SubjectDot color={subject.color} />
      {subject.name}
    </Comp>
  )
}

/**
 * Read-only subject label — Figma “Subject tags”, option F (gradient tint): a 16 % → 5 % gradient
 * towards a neighbour hue, a gradient dot and the text in the colour mixed with the ink.
 * The name is shown in full; it only truncates when its container is narrower than the tag
 * (the full name stays in `title`).
 */
export function SubjectTag({ subject, className }: { subject: Pick<Subject, 'name' | 'color'>; className?: string }) {
  const c = subjectColors(subject.color)
  return (
    <span
      data-subject-tag
      title={subject.name}
      className={cn(
        'inline-flex min-w-0 max-w-full shrink-0 items-center gap-1.5 self-start whitespace-nowrap rounded-lg py-[5px] pl-2.5 pr-3 text-[13px] font-medium leading-4',
        className,
      )}
      style={{ background: c.tint, color: c.text }}
    >
      <SubjectDot color={subject.color} />
      <span className="truncate">{subject.name}</span>
    </span>
  )
}
