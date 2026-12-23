import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/**
 * Status annotation: small caps text led by a short coloured tick, no background.
 * The tick carries the colour; the text stays ink or grey except for accent and danger.
 */
const badgeVariants = cva(
  'inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-[11px] font-medium uppercase leading-[1.4] tracking-[0.08em] before:block before:h-0.5 before:w-3 before:shrink-0 before:rounded-full before:content-[""]',
  {
    variants: {
      tone: {
        accent: 'text-royal before:bg-royal',
        soft: 'text-royal before:bg-royal',
        neutral: 'text-txt-secondary before:bg-[#CFD2DE]',
        success: 'text-ink before:bg-success',
        warning: 'text-ink before:bg-warning',
        danger: 'text-danger before:bg-danger',
        dark: 'text-ink before:bg-ink',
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
