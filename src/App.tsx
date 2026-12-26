import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import Dashboard from './pages/Dashboard'

// Secondary views are split into their own chunks.
const CalendarPage = lazy(() => import('./pages/Calendar'))
const TasksPage = lazy(() => import('./pages/Tasks'))
const ZetamacPage = lazy(() => import('./pages/Zetamac'))
const RoadmapPage = lazy(() => import('./pages/Roadmap'))
const NeetCodePage = lazy(() => import('./pages/NeetCode'))
const CyberPage = lazy(() => import('./pages/Cyber'))
const LibraryPage = lazy(() => import('./pages/Library'))
const SettingsPage = lazy(() => import('./pages/Settings'))

function PageFallback() {
  return <div className="flex-1 animate-pulse rounded-4xl bg-white/60" aria-busy="true" aria-label="Loading" />
}

function TrainingRedirect() {
  const { search } = useLocation()
  return <Navigate to={{ pathname: '/zetamac', search }} replace />
}

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Dashboard />} />
        {(
          [
            ['calendar', CalendarPage],
            ['tasks', TasksPage],
            ['zetamac', ZetamacPage],
            ['neetcode', NeetCodePage],
            ['cyber', CyberPage],
            ['library', LibraryPage],
            ['roadmap', RoadmapPage],
            ['settings', SettingsPage],
          ] as const
        ).map(([path, Page]) => (
          <Route
            key={path}
            path={path}
            element={
              <Suspense fallback={<PageFallback />}>
                <Page />
              </Suspense>
            }
          />
        ))}
        {/* Training was renamed Zetamac: old links (and ?autostart=1) land there. */}
        <Route path="training" element={<TrainingRedirect />} />
        {/* The journal became the calendar: old links land there. */}
        <Route path="journal" element={<Navigate to="/calendar" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
