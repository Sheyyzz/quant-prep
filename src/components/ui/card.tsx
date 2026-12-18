import * as React from 'react'
import { cn } from '@/lib/utils'

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-4xl bg-white p-6 text-ink', className)} {...props} />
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
      <h2 className="text-2xl font-medium leading-[1.15] tracking-[-0.5px]">{title}</h2>
      {meta && <div className="text-[13px] text-txt-secondary">{meta}</div>}
      {children}
    </div>
  )
}
