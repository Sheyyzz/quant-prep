import { Outlet } from 'react-router-dom'
import { AutoMilestones } from '../AutoMilestones'
import { Onboarding } from '../Onboarding'
import { MobileNav, Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

export function AppShell() {
  return (
    <div className="flex min-h-dvh bg-white">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="mx-auto flex w-full min-w-0 max-w-[1280px] flex-1 flex-col px-4 pb-24 pt-6 sm:px-8 lg:px-14 lg:pb-12 lg:pt-8 lg:[html[data-reader-focus]_&]:max-w-none lg:[html[data-reader-focus]_&]:p-4">
          <Outlet />
        </main>
      </div>
      <MobileNav />
      <Onboarding />
      <AutoMilestones />
    </div>
  )
}
