import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export type MenuOption<T> = { value: T; label: ReactNode; icon?: ReactNode }

/** Minimal accessible dropdown: a trigger button + a listbox popover. */
export function Menu<T extends string>({
  trigger,
  options,
  value,
  onChange,
  align = 'left',
  label,
  triggerClassName,
}: {
  trigger: ReactNode
  options: MenuOption<T>[]
  value?: T
  onChange: (v: T) => void
  align?: 'left' | 'right'
  label: string
  triggerClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'inline-flex min-h-9 items-center gap-2 whitespace-nowrap rounded-full px-3 text-[13px] font-medium text-ink transition-colors hover:bg-subtle [&_svg]:size-4',
          triggerClassName,
        )}
      >
        {trigger}
      </button>
      {open && (
        <div
          role="listbox"
          aria-label={label}
          className={cn(
            'absolute top-[calc(100%+6px)] z-30 min-w-[180px] rounded-2xl border border-border bg-white p-1.5 shadow-card',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={o.value === value}
              onClick={() => {
                onChange(o.value)
                setOpen(false)
              }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] hover:bg-subtle"
            >
              {o.icon}
              <span className="flex-1">{o.label}</span>
              {o.value === value && <Check className="size-4 text-royal" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
