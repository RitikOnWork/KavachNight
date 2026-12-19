import { Bell, CloudSnow, Clock3, LogOut, Settings, ShieldAlert, UserRound } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Avatar,
  AvatarFallback,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Switch,
} from '@/components/ui'
import { MobileSidebar } from '@/components/layout/Sidebar'
import { useTranslation } from '@/hooks/useTranslation'
import { useUiStore } from '@/store/uiStore'

const pageTitleKeys: Record<string, string> = {
  '/dashboard': 'navigation.warRoom',
  '/environment': 'navigation.environment',
  '/incidents': 'navigation.incidents',
  '/reports': 'navigation.reports',
  '/simulation': 'navigation.simulation',
  '/settings': 'navigation.settings',
  '/dev/components': 'navigation.componentLibrary',
}

export function Topbar() {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const locale = useUiStore((state) => state.locale)
  const setLocale = useUiStore((state) => state.setLocale)
  const viewMode = useUiStore((state) => state.viewMode)
  const setViewMode = useUiStore((state) => state.setViewMode)

  const titleKey =
    Object.entries(pageTitleKeys).find(
      ([path]) => location.pathname === path || location.pathname.startsWith(`${path}/`),
    )?.[1] ?? 'navigation.warRoom'

  const handleViewMode = (checked: boolean) => {
    const nextMode = checked ? 'user' : 'caregiver'
    setViewMode(nextMode)
    navigate(nextMode === 'user' ? '/checkin' : '/dashboard')
  }

  return (
    <header className="print-hidden sticky top-0 z-30 flex h-20 items-center justify-between border-b border-border/60 bg-background/80 px-4 backdrop-blur-xl md:px-6">
      <div className="flex items-center gap-3">
        <div className="lg:hidden">
          <MobileSidebar />
        </div>
        <div className="hidden sm:block">
          <p className="text-xs uppercase tracking-[0.16em] text-primary">{t('brand.guardian')}</p>
          <h1 className="font-display text-lg font-semibold">{t(titleKey)}</h1>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="hidden items-center gap-2 rounded-full border border-border/60 bg-card/70 px-3 py-2 sm:flex">
          <span className="hidden text-xs text-muted-foreground sm:inline">{t('topbar.view')}</span>
          <span className="hidden text-xs font-medium md:inline">{t('topbar.caregiver')}</span>
          <Switch checked={viewMode === 'user'} onCheckedChange={handleViewMode} aria-label={t('topbar.viewSwitch')} />
          <span className="hidden text-xs font-medium md:inline">{t('topbar.user')}</span>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setLocale(locale === 'en' ? 'hi' : 'en')}
          aria-label={t('topbar.language')}
        >
          {locale === 'en' ? t('topbar.hindiShort') : t('topbar.englishShort')}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative" aria-label={t('topbar.notifications')}>
              <Bell className="size-5" />
              <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-danger animate-critical-pulse" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel>{t('topbar.recentAlerts')}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate('/incidents/incident-delhi-101')}>
              <ShieldAlert className="mr-3 size-4 text-danger" />
              <div>
                <p className="text-sm font-medium">{t('topbar.level2Alert')}</p>
                <p className="text-xs text-muted-foreground">{t('topbar.level2Detail')}</p>
              </div>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate('/environment')}>
              <CloudSnow className="mr-3 size-4 text-accent" />
              <div>
                <p className="text-sm font-medium">{t('topbar.coldWaveAlert')}</p>
                <p className="text-xs text-muted-foreground">{t('topbar.coldWaveDetail')}</p>
              </div>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate('/incidents/incident-ghaziabad-102')}>
              <Clock3 className="mr-3 size-4 text-warning" />
              <div>
                <p className="text-sm font-medium">{t('topbar.slaAlert')}</p>
                <p className="text-xs text-muted-foreground">{t('topbar.slaDetail')}</p>
              </div>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate('/incidents')}>{t('topbar.viewAllAlerts')}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="rounded-full" aria-label={t('topbar.avatarMenu')}>
              <Avatar>
                <AvatarFallback className="bg-primary/15 text-primary">{t('topbar.avatarInitials')}</AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="flex items-center gap-3">
                <UserRound className="size-4" />
                <div>
                  <p className="text-sm font-medium">{t('topbar.caregiverProfile')}</p>
                  <p className="text-xs text-muted-foreground">{t('topbar.demoAccount')}</p>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate('/settings')}>
              <Settings className="mr-2 size-4" />
              {t('navigation.settings')}
            </DropdownMenuItem>
            <DropdownMenuItem>
              <LogOut className="mr-2 size-4" />
              {t('topbar.signOut')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
