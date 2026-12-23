import type { Subject } from '@/data/types'
import { cn } from '@/lib/utils'

export function SubjectDot({ color, className }: { color: string; className?: string }) {
  return <span aria-hidden className={cn('inline-block size-2 shrink-0 rounded-full', className)} style={{ background: color }} />
}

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
        'inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border font-medium transition-colors',
        size === 'md' ? 'min-h-9 px-3.5 text-[13px]' : 'min-h-7 px-2.5 text-xs',
        selected ? 'border-royal-200 bg-royal-50 text-royal' : 'border-border bg-white text-ink',
        onClick && !selected && 'hover:bg-subtle',
        className,
      )}
    >
      <SubjectDot color={subject.color} />
      {subject.name}
    </Comp>
  )
}

/** Read-only subject label (direction A): a short vertical tick in the subject colour + small caps. */
export function SubjectTag({ subject, className }: { subject: Pick<Subject, 'name' | 'color'>; className?: string }) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-txt-secondary', className)}>
      <span aria-hidden className="h-2.5 w-0.5 shrink-0 rounded-full" style={{ background: subject.color }} />
      <span className="truncate">{subject.name}</span>
    </span>
  )
}
