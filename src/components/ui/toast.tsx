import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, Check, Download, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ToastContext, type ToastInput } from './toast-context'

type ToastItem = ToastInput & { id: number }

const ICONS = {
  success: <Check className="size-5 text-success" />,
  error: <AlertTriangle className="size-5 text-danger" />,
  info: <Download className="size-5 text-white" />,
  milestone: <Trophy className="size-5 text-warning" />,
}

export function Toaster({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const seq = useRef(0)
  const timers = useRef(new Map<number, number>())

  const dismiss = useCallback((id: number) => {
    setItems((xs) => xs.filter((x) => x.id !== id))
    const t = timers.current.get(id)
    if (t) window.clearTimeout(t)
    timers.current.delete(id)
  }, [])

  const toast = useCallback(
    (input: ToastInput) => {
      const id = ++seq.current
      setItems((xs) => [...xs.slice(-3), { ...input, id }])
      timers.current.set(id, window.setTimeout(() => dismiss(id), input.duration ?? 4500))
    },
    [dismiss],
  )

  useEffect(() => {
    const map = timers.current
    return () => map.forEach((t) => window.clearTimeout(t))
  }, [])

  const value = useMemo(() => ({ toast }), [toast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-20 z-[60] flex flex-col items-center gap-2 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:items-end lg:bottom-6"
      >
        {items.map((t) => (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex w-full max-w-[400px] items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-white shadow-[0_16px_40px_-12px_rgba(18,18,22,0.45)] animate-in fade-in-0 slide-in-from-bottom-2"
          >
            <span className="shrink-0">{ICONS[t.tone ?? 'success']}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium">{t.title}</p>
              {t.description && <p className="truncate text-xs text-ink-muted">{t.description}</p>}
            </div>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action?.onClick()
                  dismiss(t.id)
                }}
                className={cn('shrink-0 rounded-full px-2 py-1 text-[13px] font-medium text-royal-200 hover:text-white')}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
