import * as React from 'react'
import { cn } from '@/lib/utils'

export function Card({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('rounded-lg border border-border bg-white p-5 text-ink', className)} {...props} />
}

export function CardHeader({
  title,
  meta,
  className,
  children,
}: {
  title: React.ReactNode
  meta?: React.ReactNode
  className?: string
  children?: React.ReactNode
}) {
  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      <h2 className="text-xl font-semibold leading-tight tracking-[-0.3px]">{title}</h2>
      {meta && <div className="text-[13px] text-txt-secondary">{meta}</div>}
      {children}
    </div>
  )
}
