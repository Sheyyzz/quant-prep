import { BookOpen, Calendar, CheckSquare, Flag, Home, Zap, type LucideIcon } from 'lucide-react'

export const NAV: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/', label: 'Dashboard', icon: Home },
  { to: '/calendar', label: 'Calendar', icon: Calendar },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/training', label: 'Training', icon: Zap },
  { to: '/library', label: 'Library', icon: BookOpen },
  { to: '/roadmap', label: 'Roadmap', icon: Flag },
]
