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
        'inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md border font-medium transition-colors',
        size === 'md' ? 'min-h-8 px-2.5 text-[13px]' : 'min-h-6 px-2 text-xs',
        selected ? 'border-ink/20 bg-callout text-ink' : 'border-border bg-white text-ink',
        onClick && !selected && 'hover:bg-hover',
        className,
      )}
    >
      <SubjectDot color={subject.color} />
      {subject.name}
    </Comp>
  )
}

/** Read-only subject label (prototype A): a neutral grey tag, no subject colour. */
export function SubjectTag({ subject, className }: { subject: Pick<Subject, 'name' | 'color'>; className?: string }) {
  return (
    <span className={cn('inline-flex min-w-0 max-w-full items-center self-start rounded bg-callout px-1.5 text-xs leading-5 text-txt-secondary', className)}>
      <span className="truncate">{subject.name}</span>
    </span>
  )
}
