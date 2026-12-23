import { useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import { ChevronsLeft, Settings2 } from 'lucide-react'
import { useData } from '@/data/hooks'
import { cn } from '@/lib/utils'
import { NAV } from './nav'
import { useSidebarCollapsed } from './sidebarState'

function LogoMark() {
  return (
    <span aria-hidden className="grid size-[22px] shrink-0 place-items-center rounded bg-royal text-xs font-semibold text-white">
      Q
    </span>
  )
}

/** Ctrl/⌘ + \ opens or closes the sidebar (as in Notion). */
function useToggleShortcut(toggle: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault()
        toggle()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggle])
}

const item =
  'flex min-h-8 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium text-txt-secondary transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal/30 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-[#91918e]'
const active = 'bg-hover text-ink [&_svg]:text-ink'

/** Desktop sidebar (≥1024px): light, labelled page list (Notion-style, prototype A). */
export function Sidebar() {
  const { data } = useData()
  const { collapsed, setCollapsed, toggle } = useSidebarCollapsed()
  useToggleShortcut(toggle)
  const first = data.profile.name.trim().split(/\s+/)[0]

  if (collapsed)
    return (
      // Closed: only the logo remains, invisible until the pointer reaches the corner, then it fades in.
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        aria-label="Open sidebar"
        title="Open sidebar (Ctrl + \)"
        className="fixed left-0 top-0 z-40 hidden size-14 place-items-center opacity-0 transition-opacity duration-300 ease-out hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none lg:grid lg:[html[data-reader-focus]_&]:hidden"
      >
        <span className="grid size-9 place-items-center rounded-md transition-colors hover:bg-hover">
          <LogoMark />
        </span>
      </button>
    )

  return (
    <aside className="group/sidebar sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-border bg-subtle px-2 py-3 lg:flex lg:[html[data-reader-focus]_&]:hidden">
      <div className="mb-3 flex items-center gap-1">
        <NavLink to="/" className="flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-2.5 hover:bg-hover" aria-label="Quant Prep home">
          <LogoMark />
          <span className="truncate text-sm font-medium text-ink">{first ? `${first}'s Quant Prep` : 'Quant Prep'}</span>
        </NavLink>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          aria-label="Close sidebar"
          title="Close sidebar (Ctrl + \)"
          className="grid size-7 shrink-0 place-items-center rounded-md text-txt-tertiary opacity-0 transition-opacity hover:bg-hover hover:text-ink focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal/30 group-hover/sidebar:opacity-100"
        >
          <ChevronsLeft className="size-[18px]" />
        </button>
      </div>
      <p className="px-2.5 pb-1 pt-2 text-xs text-txt-tertiary">Study</p>
      <nav aria-label="Main" className="flex flex-col gap-0.5">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cn(item, isActive && active)}>
            <Icon strokeWidth={2} />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="min-h-4 flex-1" />
      <NavLink to="/settings" className={({ isActive }) => cn(item, isActive && active)}>
        <Settings2 strokeWidth={2} />
        Settings
      </NavLink>
    </aside>
  )
}

/** Narrow screens: bottom tab bar. */
export function MobileNav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-1 border-t border-border bg-white/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur lg:hidden"
    >
      {[...NAV, { to: '/settings', label: 'Settings', icon: Settings2 }].map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          aria-label={label}
          className={({ isActive }) =>
            cn(
              'grid size-10 place-items-center rounded-md transition-colors [&_svg]:size-5',
              isActive ? 'bg-hover text-ink' : 'text-txt-tertiary hover:text-ink',
            )
          }
        >
          <Icon strokeWidth={2} />
        </NavLink>
      ))}
    </nav>
  )
}
