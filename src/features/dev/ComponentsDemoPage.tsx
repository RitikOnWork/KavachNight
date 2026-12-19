import { Activity, HeartPulse, ShieldAlert, Snowflake } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { DangerButton, GhostButton, PrimaryButton } from '@/components/common/Buttons'
import { EmptyState } from '@/components/common/EmptyState'
import { GlowCard } from '@/components/common/GlowCard'
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton'
import { MetricCard } from '@/components/common/MetricCard'
import { NavItem } from '@/components/common/NavItem'
import { NotificationToast } from '@/components/common/NotificationToast'
import { RiskGauge } from '@/components/common/RiskGauge'
import { SectionHeader } from '@/components/common/SectionHeader'
import { SeverityPill } from '@/components/common/SeverityPill'
import { SLACountdown } from '@/components/common/SLACountdown'
import { StatusBadge } from '@/components/common/StatusBadge'
import { useTranslation } from '@/hooks/useTranslation'

export function ComponentsDemoPage() {
  const { t } = useTranslation()

  return (
    <div className="space-y-8 animate-fade-in">
      <SectionHeader title={t('dev.title')} subtitle={t('dev.subtitle')} />

      <section className="grid gap-4 lg:grid-cols-2">
        <GlowCard glow="cyan" className="p-6">
          <p className="text-sm font-medium text-muted-foreground">{t('dev.logo')}</p>
          <div className="mt-5 flex flex-wrap items-center gap-8">
            <Logo />
            <Logo variant="icon-only" />
          </div>
        </GlowCard>
        <GlowCard glow="primary" className="p-6">
          <p className="text-sm font-medium text-muted-foreground">{t('dev.glowCard')}</p>
          <p className="mt-4 text-sm text-muted-foreground">{t('dev.glowCardText')}</p>
        </GlowCard>
      </section>

      <section aria-label={t('dev.loadingLabel')}>
        <h2 className="mb-4 font-display text-xl font-semibold">{t('dev.metrics')}</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label={t('dev.metricLabel')}
            value={247}
            unit={t('dev.metricUnit')}
            trend={2.4}
            trendLabel={t('dev.metricTrend')}
            icon={HeartPulse}
          />
          <MetricCard label={t('dashboard.active')} value={12} status="attention" icon={Activity} />
          <MetricCard label={t('dashboard.critical')} value={3} status="critical" icon={ShieldAlert} />
          <MetricCard label={t('dashboard.resolved')} value={8} status="safe" icon={Snowflake} />
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <GlowCard className="p-6">
          <p className="text-sm font-medium text-muted-foreground">{t('dev.status')}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <StatusBadge status="safe" />
            <StatusBadge status="attention" />
            <StatusBadge status="critical" />
            <StatusBadge status="monitoring" />
            <StatusBadge status="resolved" />
          </div>
        </GlowCard>
        <GlowCard className="p-6">
          <p className="text-sm font-medium text-muted-foreground">{t('dev.severity')}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <SeverityPill severity="low" />
            <SeverityPill severity="medium" />
            <SeverityPill severity="high" />
            <SeverityPill severity="critical" />
          </div>
        </GlowCard>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <GlowCard glow="cyan" className="p-6">
          <p className="text-sm font-medium text-muted-foreground">{t('dev.risk')}</p>
          <RiskGauge value={72} label={t('dev.riskLabel')} className="mt-4" />
        </GlowCard>
        <GlowCard glow="warning" className="p-6">
          <p className="text-sm font-medium text-muted-foreground">{t('dev.sla')}</p>
          <div className="mt-4 flex justify-center">
            <SLACountdown seconds={300} label={t('dev.slaLabel')} />
          </div>
        </GlowCard>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <GlowCard className="p-6">
          <p className="text-sm font-medium text-muted-foreground">{t('dev.notifications')}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <NotificationToast
              variant="info"
              title={t('dev.notificationInfoTitle')}
              description={t('dev.notificationInfoText')}
              triggerLabel={t('dev.notificationInfo')}
            />
            <NotificationToast
              variant="warning"
              title={t('dev.notificationWarningTitle')}
              description={t('dev.notificationWarningText')}
              triggerLabel={t('dev.notificationWarning')}
            />
            <NotificationToast
              variant="critical"
              title={t('dev.notificationCriticalTitle')}
              description={t('dev.notificationCriticalText')}
              triggerLabel={t('dev.notificationCritical')}
            />
          </div>
        </GlowCard>
        <GlowCard className="p-6">
          <p className="text-sm font-medium text-muted-foreground">{t('dev.buttons')}</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <PrimaryButton touch>{t('dev.primaryAction')}</PrimaryButton>
            <DangerButton touch>{t('dev.dangerAction')}</DangerButton>
            <GhostButton touch>{t('dev.ghostAction')}</GhostButton>
          </div>
        </GlowCard>
      </section>

      <section className="grid gap-6 lg:grid-cols-3">
        <GlowCard className="p-6">
          <p className="text-sm font-medium text-muted-foreground">{t('dev.navigation')}</p>
          <div className="mt-4">
            <NavItem to="/dashboard" label={t('dev.navLabel')} icon={Activity} />
          </div>
        </GlowCard>
        <GlowCard className="p-6">
          <p className="text-sm font-medium text-muted-foreground">{t('dev.section')}</p>
          <div className="mt-4">
            <SectionHeader title={t('dev.sectionTitle')} subtitle={t('dev.sectionSubtitle')} />
          </div>
        </GlowCard>
        <GlowCard className="p-6">
          <p className="text-sm font-medium text-muted-foreground">{t('dev.empty')}</p>
          <div className="mt-4">
            <EmptyState message={t('dev.emptyText')} />
          </div>
        </GlowCard>
      </section>

      <section>
        <p className="mb-4 text-sm font-medium text-muted-foreground">{t('dev.loading')}</p>
        <div className="grid gap-4 md:grid-cols-3">
          <LoadingSkeleton variant="metric" />
          <LoadingSkeleton variant="card" />
          <LoadingSkeleton variant="list" rows={2} />
        </div>
      </section>
    </div>
  )
}
