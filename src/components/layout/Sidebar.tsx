import { NavLink } from 'react-router-dom'
import { Settings2 } from 'lucide-react'
import { useData } from '@/data/hooks'
import { cn } from '@/lib/utils'
import { NAV } from './nav'

const item =
  'flex min-h-8 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium text-txt-secondary transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal/30 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-[#91918e]'
const active = 'bg-hover text-ink [&_svg]:text-ink'

/** Desktop sidebar (≥1024px): light, labelled page list (Notion-style, prototype A). */
export function Sidebar() {
  const { data } = useData()
  const first = data.profile.name.trim().split(/\s+/)[0]
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-border bg-subtle px-2 py-3 lg:flex lg:[html[data-reader-focus]_&]:hidden">
      <NavLink to="/" className="mb-3 flex min-h-8 items-center gap-2 rounded-md px-2.5 hover:bg-hover" aria-label="Quant Prep home">
        <span aria-hidden className="grid size-[22px] shrink-0 place-items-center rounded bg-royal text-xs font-semibold text-white">
          Q
        </span>
        <span className="truncate text-sm font-medium text-ink">{first ? `${first}'s Quant Prep` : 'Quant Prep'}</span>
      </NavLink>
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
