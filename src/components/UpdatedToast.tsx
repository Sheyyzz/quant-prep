import { useEffect } from 'react'
import { UPDATED_KEY } from '@/pwa'
import { useToast } from './ui/toast-context'

/** After an automatic update reload, say so once. */
export function UpdatedToast() {
  const toast = useToast()
  useEffect(() => {
    try {
      if (sessionStorage.getItem(UPDATED_KEY) !== '1') return
      sessionStorage.removeItem(UPDATED_KEY)
    } catch {
      return
    }
    toast({ title: 'Updated to the latest version', tone: 'info' })
  }, [toast])
  return null
}
