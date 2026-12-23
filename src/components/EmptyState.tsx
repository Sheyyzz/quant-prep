import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 px-6 py-8 text-center', className)}>
      <Icon className="size-6 text-txt-tertiary" strokeWidth={1.5} />
      <p className="text-[15px] font-medium">{title}</p>
      {description && <p className="max-w-[300px] text-[13px] text-txt-secondary">{description}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  )
}
