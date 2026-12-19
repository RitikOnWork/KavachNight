import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'
import { cn } from '@/lib/utils'
import { useUiStore } from '@/store/uiStore'
import { RouteLoading } from '@/app/layout/RouteLoading'
import { SimulationBanner } from '@/app/layout/SimulationBanner'

export function AppShell() {
  const sidebarCollapsed = useUiStore((state) => state.sidebarCollapsed)

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Sidebar />
      <div
        className={cn(
          'min-w-0 min-h-screen transition-[margin] duration-300',
          sidebarCollapsed ? 'lg:ml-20' : 'lg:ml-72',
        )}
      >
        <Topbar />
        <SimulationBanner />
        <main className="min-w-0 p-4 md:p-6 lg:p-8">
          <Suspense fallback={<RouteLoading />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  )
}
