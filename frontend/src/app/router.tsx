import { lazy, Suspense } from 'react'
import { Navigate, Route, BrowserRouter, Routes } from 'react-router-dom'
import { AppShell } from '@/app/layout/AppShell'
import { UserModeLayout } from '@/app/layout/UserModeLayout'
import { RouteLoading } from '@/app/layout/RouteLoading'
import { NotFoundPage } from '@/features/common/NotFoundPage'

const DashboardPage = lazy(() =>
  import('@/features/dashboard/DashboardPage').then((module) => ({ default: module.DashboardPage })),
)
const CheckinPage = lazy(() =>
  import('@/features/checkin/CheckinPage').then((module) => ({ default: module.CheckinPage })),
)
const EnvironmentPage = lazy(() =>
  import('@/features/environment/EnvironmentPage').then((module) => ({ default: module.EnvironmentPage })),
)
const IncidentsPage = lazy(() =>
  import('@/features/incidents/IncidentsPage').then((module) => ({ default: module.IncidentsPage })),
)
const IncidentDetailPage = lazy(() =>
  import('@/features/incidents/IncidentDetailPage').then((module) => ({ default: module.IncidentDetailPage })),
)
const ReportsPage = lazy(() =>
  import('@/features/reports/ReportsPage').then((module) => ({ default: module.ReportsPage })),
)
const ReportDetailPage = lazy(() =>
  import('@/features/reports/ReportDetailPage').then((module) => ({ default: module.ReportDetailPage })),
)
const SimulationPage = lazy(() =>
  import('@/features/simulation/SimulationPage').then((module) => ({ default: module.SimulationPage })),
)
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((module) => ({ default: module.SettingsPage })),
)
const ComponentsDemoPage = lazy(() =>
  import('@/features/dev/ComponentsDemoPage').then((module) => ({ default: module.ComponentsDemoPage })),
)

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/checkin" element={<UserModeLayout />}>
          <Route
            index
            element={
              <Suspense fallback={<RouteLoading />}>
                <CheckinPage />
              </Suspense>
            }
          />
        </Route>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/environment" element={<EnvironmentPage />} />
          <Route path="/incidents" element={<IncidentsPage />} />
          <Route path="/incidents/:id" element={<IncidentDetailPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/reports/:id" element={<ReportDetailPage />} />
          <Route path="/simulation" element={<SimulationPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/dev/components" element={<ComponentsDemoPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
