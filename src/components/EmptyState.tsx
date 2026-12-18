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
    <div className={cn('flex flex-col items-center justify-center gap-3 px-6 py-8 text-center', className)}>
      <div className="grid size-14 place-items-center rounded-full bg-royal-50 text-royal">
        <Icon className="size-[22px]" />
      </div>
      <p className="text-lg font-medium tracking-[-0.2px]">{title}</p>
      {description && <p className="max-w-[300px] text-[13px] text-txt-secondary">{description}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  )
}
