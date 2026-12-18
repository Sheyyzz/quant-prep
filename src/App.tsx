import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import Dashboard from './pages/Dashboard'

// Secondary views are split into their own chunks.
const CalendarPage = lazy(() => import('./pages/Calendar'))
const TasksPage = lazy(() => import('./pages/Tasks'))
const TrainingPage = lazy(() => import('./pages/Training'))
const JournalPage = lazy(() => import('./pages/Journal'))
const RoadmapPage = lazy(() => import('./pages/Roadmap'))
const LibraryPage = lazy(() => import('./pages/Library'))
const SettingsPage = lazy(() => import('./pages/Settings'))

function PageFallback() {
  return <div className="flex-1 animate-pulse rounded-4xl bg-white/60" aria-busy="true" aria-label="Loading" />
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
            ['training', TrainingPage],
            ['journal', JournalPage],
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
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
