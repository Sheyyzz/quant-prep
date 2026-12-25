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
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-pressed={onClick ? !!selected : undefined}
      className={cn(
        'inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border font-medium transition-colors',
        size === 'md' ? 'min-h-8 px-2.5 text-[13px]' : 'min-h-6 px-2 text-xs',
        selected ? 'border-ink/25 bg-callout text-ink' : 'border-border bg-white text-ink',
        onClick && !selected && 'hover:bg-hover',
        className,
      )}
    >
      <SubjectDot color={subject.color} />
      {subject.name}
    </Comp>
  )
}

/**
 * Read-only subject label — Figma “Subject tags”, option B (color bar), in a compact size: neutral
 * grey background, a 3 px bar in the subject colour along the left edge, text in the ink.
 * The name is shown in full; it only truncates when its container is narrower than the tag
 * (the full name stays in `title`).
 */
export function SubjectTag({ subject, className }: { subject: Pick<Subject, 'name' | 'color'>; className?: string }) {
  return (
    <span
      data-subject-tag
      title={subject.name}
      className={cn(
        'inline-flex h-5 min-w-0 max-w-full shrink-0 items-center gap-1.5 self-start overflow-hidden whitespace-nowrap rounded bg-callout pr-2 text-xs leading-4 text-ink',
        className,
      )}
    >
      <span aria-hidden className="h-full w-[3px] shrink-0" style={{ background: subject.color }} />
      <span className="truncate">{subject.name}</span>
    </span>
  )
}
