import { MapPin, Pill, Stethoscope, Thermometer } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import type { EnvironmentalReading, User } from '@/types'

interface IncidentContextProps {
  user: User
  environment: EnvironmentalReading | null
}

export function IncidentContext({ user, environment }: IncidentContextProps) {
  const { t } = useTranslation()

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card variant="glass">
        <CardHeader>
          <CardTitle>{t('incidents.environmentSnapshot')}</CardTitle>
        </CardHeader>
        <CardContent>
          {environment ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <ContextMetric
                icon={Thermometer}
                label={t('environment.outdoorTemperature')}
                value={`${environment.outdoorTempC.toFixed(1)}°C`}
              />
              <ContextMetric
                icon={Thermometer}
                label={t('environment.apparentTemperature')}
                value={`${environment.apparentTempC.toFixed(1)}°C`}
              />
              <ContextMetric icon={Stethoscope} label={t('environment.aqi')} value={`${environment.aqi}`} />
              <ContextMetric
                icon={Thermometer}
                label={t('environment.indoorTemperature')}
                value={`${environment.indoorTempC.toFixed(1)}°C`}
              />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t('incidents.noEnvironmentSnapshot')}</p>
          )}
        </CardContent>
      </Card>

      <Card variant="glass">
        <CardHeader>
          <CardTitle>{t('incidents.medicalContext')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ContextList icon={Stethoscope} label={t('dashboard.medicalConditions')} items={user.medicalConditions} />
          <ContextList icon={Pill} label={t('dashboard.medications')} items={user.medications} />
          <div className="flex items-start gap-3 rounded-xl border border-border/60 bg-background/40 p-3">
            <MapPin className="mt-0.5 size-4 text-accent" aria-hidden="true" />
            <div>
              <p className="text-xs text-muted-foreground">{t('dashboard.location')}</p>
              <p className="mt-1 text-sm">{user.location.address}</p>
            </div>
          </div>
          <div className="relative h-36 overflow-hidden rounded-xl border border-border/60 bg-elevated/40">
            <div className="absolute inset-0 opacity-40 [background-image:linear-gradient(to_right,hsl(var(--border))_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border))_1px,transparent_1px)] [background-size:28px_28px]" />
            <div className="absolute inset-0 grid place-items-center">
              <div className="rounded-full border border-primary/40 bg-primary/10 p-3 shadow-[0_0_24px_rgba(47,107,255,.35)]">
                <MapPin className="size-6 text-primary" aria-hidden="true" />
              </div>
            </div>
            <p className="absolute bottom-3 left-3 rounded-full border border-border/60 bg-card/90 px-3 py-1 text-[10px] text-muted-foreground">
              {t('incidents.amazonLocationTodo')}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function ContextMetric({ icon: Icon, label, value }: { icon: typeof Thermometer; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-background/40 p-3">
      <Icon className="size-5 text-accent" aria-hidden="true" />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 font-display text-lg font-semibold">{value}</p>
      </div>
    </div>
  )
}

function ContextList({ icon: Icon, label, items }: { icon: typeof Stethoscope; label: string; items: string[] }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-1 size-4 text-accent" aria-hidden="true" />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-sm">{items.length ? items.join(', ') : '—'}</p>
      </div>
    </div>
  )
}
