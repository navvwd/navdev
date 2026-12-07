import { BookOpen, Briefcase, CalendarCheck, LayoutGrid, LineChart, Moon, Repeat, Settings } from 'lucide-react'

export const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutGrid },
  { to: '/planner', label: 'Daily Planner', icon: CalendarCheck },
  { to: '/deen', label: 'Deen', icon: Moon },
  { to: '/company', label: 'Company', icon: Briefcase },
  { to: '/knowledge', label: 'Knowledge', icon: BookOpen },
  { to: '/habits', label: 'Habits', icon: Repeat },
  { to: '/insights', label: 'Insights', icon: LineChart },
  { to: '/settings', label: 'Settings', icon: Settings },
] as const
