import { createContext, useContext } from 'react'

export type ToastInput = {
  title: string
  description?: string
  tone?: 'success' | 'error' | 'info' | 'milestone'
  action?: { label: string; onClick: () => void }
  duration?: number
}

export const ToastContext = createContext<{ toast: (t: ToastInput) => void } | null>(null)

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <Toaster>')
  return ctx.toast
}
