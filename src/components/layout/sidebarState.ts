import { useCallback, useSyncExternalStore } from 'react'

/** Desktop sidebar open/closed, kept per browser. */
const KEY = 'quant-prep:ui:sidebar-collapsed'
const listeners = new Set<() => void>()

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

function write(collapsed: boolean) {
  try {
    if (collapsed) localStorage.setItem(KEY, '1')
    else localStorage.removeItem(KEY)
  } catch {
    /* storage unavailable: the state still changes for this page */
  }
  memory = collapsed
  listeners.forEach((l) => l())
}

let memory = read()

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useSidebarCollapsed() {
  const collapsed = useSyncExternalStore(subscribe, () => memory, () => false)
  const setCollapsed = useCallback((v: boolean) => write(v), [])
  const toggle = useCallback(() => write(!memory), [])
  return { collapsed, setCollapsed, toggle }
}
