import { CheckCircle2, LogOut } from 'lucide-react'
import { Link, Outlet } from 'react-router-dom'
import { Logo } from '@/components/brand/Logo'
import { useTranslation } from '@/hooks/useTranslation'
import { RouteLoading } from '@/app/layout/RouteLoading'
import { Suspense } from 'react'
import { SimulationBanner } from '@/app/layout/SimulationBanner'

export function UserModeLayout() {
  const { t } = useTranslation()

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex h-20 items-center justify-center border-b border-border/60 bg-card/60 px-4 backdrop-blur-xl">
        <Logo />
      </header>
      <SimulationBanner />
      <main className="mx-auto min-h-[calc(100vh-10rem)] max-w-lg px-4 py-6">
        <Suspense fallback={<RouteLoading />}>
          <Outlet />
        </Suspense>
      </main>
      <nav
        className="fixed inset-x-0 bottom-0 z-30 flex h-20 items-center justify-around border-t border-border/60 bg-card/95 px-6 backdrop-blur-xl"
        aria-label={t('navigation.userMode')}
      >
        <Link
          to="/checkin"
          className="flex min-w-24 flex-col items-center gap-1 text-xs font-medium text-primary"
          aria-current="page"
        >
          <CheckCircle2 className="size-6" />
          {t('navigation.checkin')}
        </Link>
        <Link
          to="/dashboard"
          className="flex min-w-24 flex-col items-center gap-1 text-xs font-medium text-muted-foreground"
        >
          <LogOut className="size-6" />
          {t('navigation.caregiverView')}
        </Link>
      </nav>
    </div>
  )
}
