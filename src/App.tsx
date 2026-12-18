import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { ComingSoon } from './pages/ComingSoon'
import CalendarPage from './pages/Calendar'
import Dashboard from './pages/Dashboard'
import JournalPage from './pages/Journal'
import RoadmapPage from './pages/Roadmap'
import TasksPage from './pages/Tasks'
import TrainingPage from './pages/Training'

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Dashboard />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="training" element={<TrainingPage />} />
        <Route path="journal" element={<JournalPage />} />
        <Route path="roadmap" element={<RoadmapPage />} />
        <Route path="settings" element={<ComingSoon title="Settings" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
