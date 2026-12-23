import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export function StatCard({
  label,
  value,
  caption,
  dark,
  to,
  className,
}: {
  label: string
  value: ReactNode
  caption?: ReactNode
  dark?: boolean
  to?: string
  className?: string
}) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[13px] text-txt-secondary">{label}</span>
        {to && <ArrowRight className="size-4 shrink-0 text-txt-tertiary transition-transform group-hover:translate-x-0.5" />}
      </div>
      <div className="flex items-baseline gap-2">
        <span className="tabular text-[28px] font-semibold leading-tight tracking-[-0.5px]">{value}</span>
        {caption && <span className={cn('truncate text-xs tracking-[0.1px]', 'text-txt-secondary')}>{caption}</span>}
      </div>
    </>
  )
  const cls = cn(
    'group flex min-h-[96px] min-w-0 flex-col justify-between gap-3 rounded-lg border border-border p-4 transition-colors',
    dark ? 'bg-subtle text-ink' : 'bg-white text-ink',
    to && 'hover:bg-subtle',
    className,
  )
  return to ? (
    <Link to={to} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}
