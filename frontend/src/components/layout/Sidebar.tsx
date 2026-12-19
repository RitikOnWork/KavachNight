import { useCallback, useState } from 'react'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  FileText,
  LayoutDashboard,
  Settings,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { NavItem } from '@/components/common/NavItem'
import { Button, Sheet, SheetContent, SheetTrigger } from '@/components/ui'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/hooks/useTranslation'
import { usePolling } from '@/hooks/usePolling'
import { getDashboardMetrics } from '@/services/dashboard'
import { useUiStore } from '@/store/uiStore'

const navigation = [
  { to: '/dashboard', label: 'navigation.warRoom', icon: LayoutDashboard },
  { to: '/environment', label: 'navigation.environment', icon: CloudSun },
  { to: '/incidents', label: 'navigation.incidents', icon: ShieldAlert, liveBadge: true },
  { to: '/reports', label: 'navigation.reports', icon: FileText },
  { to: '/simulation', label: 'navigation.simulation', icon: Sparkles },
  { to: '/checkin', label: 'navigation.checkin', icon: CheckCircle2 },
  { to: '/settings', label: 'navigation.settings', icon: Settings },
] as const

interface SidebarContentProps {
  collapsed?: boolean
  onNavigate?: () => void
}

function SidebarContent({ collapsed = false, onNavigate }: SidebarContentProps) {
  const { t } = useTranslation()
  const loadActiveCount = useCallback(async () => {
    const response = await getDashboardMetrics()
    return response.data?.activeIncidents ?? 0
  }, [])
  const { data: liveBadgeCount } = usePolling(loadActiveCount, 5_000)

  return (
    <>
      <div className="flex h-20 items-center justify-between px-5">
        <Logo variant={collapsed ? 'icon-only' : 'full'} />
        {!collapsed && <span className="sr-only">{t('brand.name')}</span>}
      </div>
      <nav className="flex-1 space-y-1 px-3" aria-label={t('navigation.main')}>
        {navigation.map((item) => (
          <NavItem
            key={item.to}
            to={item.to}
            label={t(item.label)}
            icon={item.icon}
            collapsed={collapsed}
            badge={'liveBadge' in item ? (liveBadgeCount ?? 0) : undefined}
            onClick={onNavigate}
          />
        ))}
      </nav>
      <div className="m-4 rounded-xl border border-accent/20 bg-accent/5 p-3">
        {!collapsed && (
          <>
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-accent animate-critical-pulse" aria-hidden="true" />
              <p className="text-xs font-medium text-accent">{t('system.allMonitoring')}</p>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{t('system.mockMode')}</p>
          </>
        )}
      </div>
    </>
  )
}

export function Sidebar() {
  const { t } = useTranslation()
  const collapsed = useUiStore((state) => state.sidebarCollapsed)
  const toggle = useUiStore((state) => state.toggleSidebar)

  return (
    <aside
      className={cn(
        'print-hidden',
        'fixed inset-y-0 left-0 z-40 hidden border-r border-border/60 bg-card/90 backdrop-blur-xl lg:flex lg:flex-col',
        collapsed ? 'w-20' : 'w-72',
      )}
    >
      <SidebarContent collapsed={collapsed} />
      <Button
        variant="ghost"
        size="icon"
        onClick={toggle}
        className="absolute -right-4 top-24 border border-border/60 bg-card shadow-glass"
        aria-label={collapsed ? t('navigation.expand') : t('navigation.collapse')}
      >
        {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
      </Button>
    </aside>
  )
}

export function MobileSidebar() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t('navigation.menu')}>
          <span className="grid gap-1" aria-hidden="true">
            <span className="h-0.5 w-5 bg-current" />
            <span className="h-0.5 w-5 bg-current" />
            <span className="h-0.5 w-5 bg-current" />
          </span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="flex w-72 flex-col p-0">
        <SidebarContent onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  )
}
