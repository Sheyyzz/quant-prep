import * as React from 'react'
import { normalizeTime } from '@/lib/dates'
import { cn } from '@/lib/utils'

export const fieldBase =
  'w-full rounded-md border border-border bg-white px-3 text-sm text-ink placeholder:text-txt-tertiary transition-colors focus:border-royal focus:bg-white focus:outline-none focus:ring-2 focus:ring-royal/15 disabled:opacity-60 aria-[invalid=true]:border-danger'

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn(fieldBase, 'h-9', className)} {...props} />,
)
Input.displayName = 'Input'

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} className={cn(fieldBase, 'min-h-[88px] resize-y py-3', className)} {...props} />
  ),
)
Textarea.displayName = 'Textarea'

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <div className="relative">
      <select ref={ref} className={cn(fieldBase, 'h-9 appearance-none pr-9', className)} {...props}>
        {children}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-txt-secondary"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </div>
  ),
)
Select.displayName = 'Select'

/** 24-hour time field (HH:mm), the same whatever the browser's locale. */
export const TimeInput = React.forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & { value: string; onChange: (v: string) => void }
>(({ className, value, onChange, onBlur, ...props }, ref) => (
  <input
    ref={ref}
    type="text"
    inputMode="numeric"
    autoComplete="off"
    placeholder="09:00"
    maxLength={5}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    onBlur={(e) => {
      onChange(normalizeTime(e.target.value))
      onBlur?.(e)
    }}
    className={cn(fieldBase, 'tabular h-9', className)}
    {...props}
  />
))
TimeInput.displayName = 'TimeInput'
