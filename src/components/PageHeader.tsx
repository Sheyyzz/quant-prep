import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { Settings2, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { NAV } from './layout/nav'

/** The page's line icon, from the sidebar entry of the current route. */
function usePageIcon(): LucideIcon | undefined {
  const { pathname } = useLocation()
  if (pathname.startsWith('/settings')) return Settings2
  return NAV.find((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)))?.icon
}

/** Notion-style page head: line icon, big title, optional subtitle/properties and actions. */
export function PageHeader({
  title,
  subtitle,
  actions,
  className,
  icon = true,
}: {
  title: string
  subtitle?: ReactNode
  actions?: ReactNode
  className?: string
  icon?: boolean
}) {
  const Icon = usePageIcon()
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {icon && Icon && <Icon aria-hidden className="size-10 text-ink" strokeWidth={1.5} />}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[32px] font-bold leading-[1.15] tracking-[-1px] sm:text-[40px]">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-txt-secondary">{subtitle}</p>}
        </div>
        {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  )
}

/** Notion-style property list (label column with icon, value column). */
export function Properties({ rows, className }: { rows: { icon: LucideIcon; label: string; value: ReactNode }[]; className?: string }) {
  return (
    <dl className={cn('flex flex-col gap-0.5', className)}>
      {rows.map(({ icon: I, label, value }) => (
        <div key={label} className="flex min-h-8 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <dt className="flex w-40 shrink-0 items-center gap-2 text-txt-secondary sm:w-44">
            <I aria-hidden className="size-4 shrink-0 text-[#91918e]" />
            {label}
          </dt>
          <dd className="flex min-w-0 flex-1 basis-60 flex-wrap items-center gap-2">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Thin progress bar used in properties. */
export function Bar({ value, className, label }: { value: number; className?: string; label?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)))
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('inline-block h-1.5 w-40 overflow-hidden rounded-full bg-callout', className)}
    >
      <span className="block h-full rounded-full bg-royal" style={{ width: `${pct}%` }} />
    </span>
  )
}
