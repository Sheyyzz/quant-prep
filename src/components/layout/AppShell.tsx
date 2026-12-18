import { Outlet } from 'react-router-dom'
import { AutoMilestones } from '../AutoMilestones'
import { Onboarding } from '../Onboarding'
import { MobileNav, Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

export function AppShell() {
  return (
    <div className="flex min-h-dvh gap-6 p-3 pb-24 sm:p-6 sm:pb-24 lg:pb-6">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col gap-6 lg:[html[data-reader-focus]_&]:gap-0">
        <Topbar />
        <main className="flex min-w-0 flex-1 flex-col">
          <Outlet />
        </main>
      </div>
      <MobileNav />
      <Onboarding />
      <AutoMilestones />
    </div>
  )
}
