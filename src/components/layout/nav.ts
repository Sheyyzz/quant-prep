import { BookOpen, Calendar, Code2, CheckSquare, Flag, Home, Shield, Zap, type LucideIcon } from 'lucide-react'

export const NAV: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/', label: 'Dashboard', icon: Home },
  { to: '/calendar', label: 'Calendar', icon: Calendar },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/zetamac', label: 'Zetamac', icon: Zap },
  { to: '/neetcode', label: 'NeetCode', icon: Code2 },
  { to: '/cyber', label: 'Cyber', icon: Shield },
  { to: '/library', label: 'Library', icon: BookOpen },
  { to: '/roadmap', label: 'Roadmap', icon: Flag },
]
