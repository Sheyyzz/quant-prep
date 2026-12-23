import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/**
 * Status annotation (prototype A): plain small text. Colour only where it carries meaning —
 * blue for what is current or chosen, red for what is late; everything else stays grey.
 */
const badgeVariants = cva('inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium leading-5', {
  variants: {
    tone: {
      accent: 'text-royal',
      soft: 'text-royal',
      neutral: 'text-txt-secondary',
      success: 'text-txt-secondary',
      warning: 'text-ink',
      danger: 'text-danger',
      dark: 'text-ink',
    },
  },
  defaultVariants: { tone: 'accent' },
})

export function Badge({
  className,
  tone,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />
}
