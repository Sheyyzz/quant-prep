import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs leading-[1.4] tracking-[0.1px]',
  {
    variants: {
      tone: {
        accent: 'bg-royal text-white',
        soft: 'bg-royal-50 text-royal',
        neutral: 'bg-subtle text-txt-secondary',
        success: 'bg-[#E8F6EE] text-success',
        warning: 'bg-[#FDF3E3] text-warning',
        danger: 'bg-danger-soft text-danger',
        dark: 'bg-ink text-white',
      },
    },
    defaultVariants: { tone: 'accent' },
  },
)

export function Badge({
  className,
  tone,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />
}
