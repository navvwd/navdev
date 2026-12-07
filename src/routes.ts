import { useEffect } from 'react'

/** Route chunk loaders — shared by React.lazy and idle-time prefetching. */
export const routeLoaders = {
  planner: () => import('./features/planner/PlannerPage'),
  deen: () => import('./features/deen/DeenPage'),
  company: () => import('./features/company/CompanyPage'),
  knowledge: () => import('./features/knowledge/KnowledgePage'),
  habits: () => import('./features/habits/HabitsPage'),
  settings: () => import('./pages/SettingsPage'),
  insights: () => import('./features/insights/InsightsPage'),
}

/**
 * After the first screen is interactive, quietly download the other page chunks so tapping a tab
 * never waits on the network. Skipped on data-saver / 2G connections.
 */
export function usePrefetchRoutes() {
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
    if (conn?.saveData || /2g/.test(conn?.effectiveType ?? '')) return
    const idle = (cb: () => void) => {
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(cb, { timeout: 4000 })
      else setTimeout(cb, 2500)
    }
    let cancelled = false
    const t = window.setTimeout(() => {
      const queue = Object.values(routeLoaders)
      const next = () => {
        if (cancelled) return
        const load = queue.shift()
        if (load) load().finally(() => idle(next))
      }
      idle(next)
    }, 1500)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [])
}
