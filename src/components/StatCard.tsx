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
        <span className="truncate text-[15px]">{label}</span>
        {to && <ArrowRight className="size-[22px] shrink-0 transition-transform group-hover:translate-x-0.5" />}
      </div>
      <div className="flex items-baseline gap-2">
        <span className="tabular text-[40px] font-medium leading-[1.15] tracking-[-1px]">{value}</span>
        {caption && <span className={cn('truncate text-xs tracking-[0.1px]', dark ? 'text-ink-muted' : 'text-txt-secondary')}>{caption}</span>}
      </div>
    </>
  )
  const cls = cn(
    'group flex min-h-[128px] min-w-0 flex-col justify-between gap-4 rounded-3xl p-5 transition-shadow',
    dark ? 'bg-ink text-white' : 'border border-border bg-white text-ink shadow-card',
    to && 'hover:shadow-[0_16px_40px_-12px_rgba(31,64,209,0.3)]',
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
