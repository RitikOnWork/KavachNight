import { Gauge, Thermometer, Wind } from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { Card, CardContent } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import type { EnvironmentalReading, User } from '@/types'

interface EnvironmentalSummaryProps {
  user: User | null
  reading: EnvironmentalReading | null
}

export function EnvironmentalSummary({ user, reading }: EnvironmentalSummaryProps) {
  const { t } = useTranslation()

  if (!user || !reading) {
    return <EmptyState message={t('dashboard.noEnvironment')} />
  }

  const items = [
    {
      label: t('dashboard.outdoorTemp'),
      value: `${reading.outdoorTempC.toFixed(1)}°C`,
      icon: Thermometer,
      tone: 'text-accent',
    },
    {
      label: t('dashboard.apparentTemp'),
      value: `${reading.apparentTempC.toFixed(1)}°C`,
      icon: Thermometer,
      tone: 'text-primary',
    },
    {
      label: t('dashboard.aqi'),
      value: `${reading.aqi}`,
      icon: Gauge,
      tone: reading.aqi >= 300 ? 'text-danger' : 'text-warning',
    },
    {
      label: t('dashboard.wind'),
      value: `${reading.windKmh} km/h`,
      icon: Wind,
      tone: 'text-accent',
    },
  ]

  return (
    <Card variant="glass">
      <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-4">
          <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
            {t('dashboard.environmentSummary')}
          </p>
          <p className="mt-1 font-medium">{user.city}</p>
        </div>
        {items.map((item) => (
          <div
            key={item.label}
            className="flex items-center gap-3 rounded-xl border border-border/60 bg-elevated/40 p-3"
          >
            <item.icon className={`size-5 ${item.tone}`} aria-hidden="true" />
            <div>
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <p className="font-display text-lg font-semibold">{item.value}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
