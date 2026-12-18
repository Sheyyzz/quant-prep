import { NavLink } from 'react-router-dom'
import { LogOut, Settings2 } from 'lucide-react'
import mark from '@/assets/mark.svg'
import { cn } from '@/lib/utils'
import { NAV } from './nav'

const item =
  'grid size-12 shrink-0 place-items-center rounded-full text-[#8D8FA0] transition-colors hover:bg-ink-soft hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 [&_svg]:size-[22px] short:size-10 short:[&_svg]:size-5'
const active = 'bg-white text-ink hover:bg-white hover:text-ink'

/** Desktop left rail (≥1024px). */
export function Sidebar() {
  return (
    <aside className="sticky top-6 hidden h-[calc(100dvh-48px)] w-[88px] shrink-0 flex-col items-center overflow-y-auto overflow-x-hidden rounded-4xl bg-ink px-5 py-6 [scrollbar-width:none] lg:flex short:w-[72px] short:px-4 short:py-4 [&::-webkit-scrollbar]:hidden">
      <NavLink to="/" aria-label="Quant Prep home" className="shrink-0">
        <img src={mark} width={40} height={40} alt="" className="short:size-8" />
      </NavLink>
      <nav aria-label="Main" className="flex flex-col items-center gap-4 pt-10 short:gap-2 short:pt-6">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            title={label}
            aria-label={label}
            className={({ isActive }) => cn(item, isActive && active)}
          >
            <Icon strokeWidth={2} />
          </NavLink>
        ))}
      </nav>
      <div className="min-h-4 flex-1" />
      <div className="flex flex-col items-center gap-4 short:gap-2">
        <NavLink to="/settings" title="Settings" aria-label="Settings" className={({ isActive }) => cn(item, isActive && active)}>
          <Settings2 strokeWidth={2} />
        </NavLink>
        <button
          type="button"
          disabled
          title="Sign out — available once cloud sync is enabled. Your data stays in this browser."
          aria-label="Sign out (unavailable in local mode)"
          className={cn(item, 'cursor-not-allowed opacity-60 hover:bg-transparent hover:text-[#8D8FA0]')}
        >
          <LogOut strokeWidth={2} />
        </button>
      </div>
    </aside>
  )
}

/** Narrow screens: floating dark pill nav (Components page “Mobile nav”). */
export function MobileNav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-between gap-1 rounded-full bg-ink p-2 shadow-[0_12px_32px_-8px_rgba(18,18,22,0.4)] lg:hidden"
    >
      {[...NAV, { to: '/settings', label: 'Settings', icon: Settings2 }].map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          aria-label={label}
          className={({ isActive }) =>
            cn(
              'grid size-10 place-items-center rounded-full text-[#8D8FA0] transition-colors sm:size-11 [&_svg]:size-5',
              isActive ? 'bg-white text-ink' : 'hover:text-white',
            )
          }
        >
          <Icon strokeWidth={2} />
        </NavLink>
      ))}
    </nav>
  )
}
