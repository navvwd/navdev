import { lazy, Suspense, type ReactNode } from 'react'
import { Route, Routes } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { ToastProvider } from './hooks/useToast'
import { AuthProvider, useAuth } from './hooks/useAuth'
import { DataProvider, useData } from './hooks/useData'
import { UIProvider } from './hooks/useUI'
import { AppShell } from './layouts/AppShell'
import { AuthPage } from './pages/AuthPage'
import { OverviewPage } from './features/dashboard/OverviewPage'
import { Button } from './components/ui/Button'
import { Spinner } from './components/ui/Misc'

const PlannerPage = lazy(() => import('./features/planner/PlannerPage'))
const DeenPage = lazy(() => import('./features/deen/DeenPage'))
const CompanyPage = lazy(() => import('./features/company/CompanyPage'))
const KnowledgePage = lazy(() => import('./features/knowledge/KnowledgePage'))
const HabitsPage = lazy(() => import('./features/habits/HabitsPage'))
const InsightsPage = lazy(() => import('./features/insights/InsightsPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const NotFound = lazy(() => import('./pages/NotFound'))

function FullScreen({ children }: { children: ReactNode }) {
  return <div className="flex min-h-dvh items-center justify-center p-6">{children}</div>
}

function Gate({ children }: { children: ReactNode }) {
  const { mode, loading, session } = useAuth()
  if (loading)
    return (
      <FullScreen>
        <Spinner />
      </FullScreen>
    )
  if (mode === 'cloud' && !session) return <AuthPage />
  return <>{children}</>
}

function Loaded({ children }: { children: ReactNode }) {
  const { ready, loadError, reload, mode } = useData()
  if (!ready)
    return (
      <FullScreen>
        <div className="flex flex-col items-center gap-3 text-sm text-muted">
          <Spinner />
          Loading your workspace…
        </div>
      </FullScreen>
    )
  if (loadError)
    return (
      <FullScreen>
        <div className="max-w-md text-center">
          <AlertTriangle className="mx-auto mb-3 size-6 text-danger" />
          <p className="text-[17px] font-semibold">Couldn’t load your data</p>
          <p className="mt-2 text-sm text-muted">{loadError}</p>
          {mode === 'cloud' && (
            <p className="mt-2 text-[13px] text-subtle">
              If this is a fresh Supabase project, run <code>supabase/migrations/0001_navdev_schema.sql</code> first.
            </p>
          )}
          <Button className="mt-5" variant="primary" onClick={reload}>
            Try again
          </Button>
        </div>
      </FullScreen>
    )
  return <>{children}</>
}

const page = (el: ReactNode) => (
  <Suspense
    fallback={
      <div className="flex justify-center py-24">
        <Spinner />
      </div>
    }
  >
    {el}
  </Suspense>
)

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Gate>
          <DataProvider>
            <Loaded>
              <UIProvider>
                <Routes>
                  <Route element={<AppShell />}>
                    <Route index element={<OverviewPage />} />
                    <Route path="planner" element={page(<PlannerPage />)} />
                    <Route path="deen" element={page(<DeenPage />)} />
                    <Route path="company" element={page(<CompanyPage />)} />
                    <Route path="knowledge" element={page(<KnowledgePage />)} />
                    <Route path="habits" element={page(<HabitsPage />)} />
                    <Route path="insights" element={page(<InsightsPage />)} />
                    <Route path="settings" element={page(<SettingsPage />)} />
                    <Route path="*" element={page(<NotFound />)} />
                  </Route>
                </Routes>
              </UIProvider>
            </Loaded>
          </DataProvider>
        </Gate>
      </AuthProvider>
    </ToastProvider>
  )
}
