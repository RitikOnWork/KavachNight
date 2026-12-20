import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CloudFog,
  Droplets,
  Eye,
  Flame,
  Gauge,
  MapPin,
  Snowflake,
  Thermometer,
  TriangleAlert,
  Wind,
  Zap,
} from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { GlowCard } from '@/components/common/GlowCard'
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton'
import { MetricCard } from '@/components/common/MetricCard'
import { SectionHeader } from '@/components/common/SectionHeader'
import {
  Badge,
  Card,
  CardContent,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui'
import { usePolling } from '@/hooks/usePolling'
import { useTranslation } from '@/hooks/useTranslation'
import { getEnvironmentalHistory } from '@/services/environment'
import { getUsers } from '@/services/userService'
import { useSimulationStore } from '@/store/simulationStore'
import type { EnvironmentalReading } from '@/types'
import {
  AQI_SCALE,
  getAqiCategory,
  getEnvironmentalFlags,
  getFogDensity,
  type AqiCategory,
  type EnvironmentalFlag,
} from '@/features/environment/environment-utils'
import { EnvironmentCharts } from '@/features/environment/components/EnvironmentCharts'

export function EnvironmentPage() {
  const { t } = useTranslation()
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const outdoorTempC = useSimulationStore((state) => state.outdoorTempC)
  const aqi = useSimulationStore((state) => state.aqi)
  const windKmh = useSimulationStore((state) => state.windKmh)
  const indoorTempC = useSimulationStore((state) => state.indoorTempC)
  const heaterStatus = useSimulationStore((state) => state.heaterStatus)
  const gpsStalled = useSimulationStore((state) => state.gpsStalled)

  const loadEnvironment = useCallback(async () => {
    const usersResponse = await getUsers()
    if (usersResponse.error) throw new Error(usersResponse.error.message)
    const users = usersResponse.data ?? []
    const selected = users.find((user) => user.id === selectedUserId) ?? users[0]

    if (!selected) return { users, selectedUserId: null, history: [] }

    const historyResponse = await getEnvironmentalHistory(selected.id)
    if (historyResponse.error) throw new Error(historyResponse.error.message)
    return {
      users,
      selectedUserId: selected.id,
      history: historyResponse.data ?? [],
    }
  }, [selectedUserId])

  const { data, loading, error, refresh } = usePolling(loadEnvironment, 5_000)

  useEffect(() => {
    void refresh()
  }, [refresh, selectedUserId])

  const users = data?.users ?? []
  const history = useMemo(() => data?.history ?? [], [data?.history])
  const selectedUser = users.find((user) => user.id === (selectedUserId ?? data?.selectedUserId)) ?? users[0] ?? null

  const currentReading = useMemo<EnvironmentalReading>(() => {
    const latest = history.at(-1)
    return {
      timestamp: latest?.timestamp ?? '1970-01-01T00:00:00.000Z',
      outdoorTempC,
      apparentTempC: outdoorTempC - (windKmh > 20 ? 5 : 2),
      windKmh,
      humidity: latest?.humidity ?? 72,
      aqi,
      aqiCategory: getAqiCategory(aqi).key,
      pm25: aqi * 0.55,
      visibilityM: gpsStalled || windKmh >= 35 ? 650 : (latest?.visibilityM ?? 5000),
      indoorTempC,
      heaterStatus,
      coPpm: heaterStatus === 'faulty' ? 12 : 4,
    }
  }, [aqi, gpsStalled, heaterStatus, history, indoorTempC, outdoorTempC, windKmh])

  const temperatureDelta = useMemo(() => {
    const sixHoursAgo = history[history.length - 7]
    return sixHoursAgo ? currentReading.outdoorTempC - sixHoursAgo.outdoorTempC : 0
  }, [currentReading.outdoorTempC, history])

  const flags = useMemo(
    () => getEnvironmentalFlags(currentReading, temperatureDelta),
    [currentReading, temperatureDelta],
  )

  if (loading && !data) {
    return <EnvironmentSkeleton />
  }

  if (error) {
    return <ErrorState message={error.message} onRetry={() => void refresh()} />
  }

  if (!selectedUser) {
    return <EmptyState message={t('environment.noUser')} />
  }

  const aqiCategory = getAqiCategory(currentReading.aqi)
  const coldWaveDrop = temperatureDelta <= -7

  return (
    <div className="space-y-6">
      <SectionHeader title={t('environment.title')} subtitle={t('environment.subtitle')} />

      <Card variant="glass">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <MapPin className="size-5 text-accent" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium">{selectedUser.name}</p>
              <p className="text-xs text-muted-foreground">{selectedUser.city}</p>
            </div>
          </div>
          <Select value={selectedUser.id} onValueChange={setSelectedUserId}>
            <SelectTrigger className="w-full sm:w-[280px]" aria-label={t('environment.selectUser')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {users.map((user) => (
                <SelectItem key={user.id} value={user.id}>
                  {user.name} · {user.city}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {currentReading.aqi > 300 && (
        <GlowCard glow="danger" className="p-5">
          <div className="flex items-start gap-3">
            <TriangleAlert className="mt-0.5 size-6 shrink-0 text-danger" aria-hidden="true" />
            <div>
              <p className="font-medium text-danger">{t('environment.smogWarning')}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t('environment.smogWarningDetail')}</p>
            </div>
          </div>
        </GlowCard>
      )}

      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold">{t('environment.outdoor')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <MetricCard
            label={t('environment.outdoorTemperature')}
            value={currentReading.outdoorTempC.toFixed(1)}
            unit="°C"
            icon={Thermometer}
            status={currentReading.outdoorTempC < 0 ? 'critical' : 'primary'}
          />
          <MetricCard
            label={t('environment.apparentTemperature')}
            value={currentReading.apparentTempC.toFixed(1)}
            unit="°C"
            icon={Snowflake}
            status={currentReading.apparentTempC < -5 ? 'critical' : 'attention'}
          />
          <AqiCard reading={currentReading} category={aqiCategory} />
          <MetricCard
            label={t('environment.wind')}
            value={currentReading.windKmh}
            unit="km/h"
            icon={Wind}
            status={currentReading.windKmh >= 35 ? 'attention' : 'primary'}
          />
          <MetricCard
            label={t('environment.humidity')}
            value={currentReading.humidity}
            unit="%"
            icon={Droplets}
            status="primary"
          />
          <MetricCard
            label={t('environment.visibility')}
            value={currentReading.visibilityM ?? 0}
            unit="m"
            icon={Eye}
            status={(currentReading.visibilityM ?? 5000) <= 1000 ? 'critical' : 'safe'}
          />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <TemperatureAnomaly delta={temperatureDelta} isColdWaveDrop={coldWaveDrop} />
        <FogDensityCard visibilityM={currentReading.visibilityM ?? 5000} />
        <HeaterCard status={currentReading.heaterStatus} />
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold">{t('environment.indoor')}</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <MetricCard
            label={t('environment.indoorTemperature')}
            value={currentReading.indoorTempC.toFixed(1)}
            unit="°C"
            icon={Thermometer}
            status={currentReading.indoorTempC < 10 ? 'attention' : 'safe'}
          />
          <HeaterCard status={currentReading.heaterStatus} compact />
          <CoCard coPpm={currentReading.coPpm} />
        </div>
      </section>

      <EnvironmentCharts history={history} current={currentReading} />

      <DangerSummary flags={flags} />
    </div>
  )
}

function AqiCard({ reading, category }: { reading: EnvironmentalReading; category: AqiCategory }) {
  const { t } = useTranslation()
  const activeCategory = category.key

  return (
    <GlowCard glow={reading.aqi > 300 ? 'danger' : reading.aqi > 200 ? 'warning' : 'primary'} className="p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{t('environment.aqi')}</p>
          <p className="mt-2 font-display text-3xl font-semibold">{reading.aqi}</p>
          <Badge
            variant={reading.aqi > 300 ? 'critical' : reading.aqi > 200 ? 'attention' : 'monitoring'}
            className="mt-3"
          >
            {t(category.key)}
          </Badge>
        </div>
        <Gauge className="size-6 text-accent" aria-hidden="true" />
      </div>
      <div className="mt-4 grid grid-cols-6 gap-1">
        {AQI_SCALE.map((item) => (
          <div
            key={item.key}
            className={`h-2 rounded-full ${activeCategory === item.key ? 'ring-2 ring-foreground/70 ring-offset-2 ring-offset-card' : ''}`}
            style={{ backgroundColor: item.color }}
            title={`${t(item.key)} ${item.range}`}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-muted-foreground">
        <span>{t('environment.aqiGood')}</span>
        <span>{t('environment.aqiHazardous')}</span>
      </div>
    </GlowCard>
  )
}

function TemperatureAnomaly({ delta, isColdWaveDrop }: { delta: number; isColdWaveDrop: boolean }) {
  const { t } = useTranslation()
  return (
    <GlowCard glow={isColdWaveDrop ? 'danger' : 'primary'} className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{t('environment.temperatureAnomaly')}</p>
          <p className={`mt-2 font-display text-3xl font-semibold ${delta < 0 ? 'text-danger' : 'text-accent'}`}>
            {delta > 0 ? '+' : ''}
            {delta.toFixed(1)}°C
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{t('environment.lastSixHours')}</p>
        </div>
        <Snowflake className="size-6 text-accent" aria-hidden="true" />
      </div>
      <Badge variant={isColdWaveDrop ? 'critical' : 'monitoring'} className="mt-4">
        {isColdWaveDrop ? t('environment.coldWaveDrop') : t('environment.normalChange')}
      </Badge>
    </GlowCard>
  )
}

function FogDensityCard({ visibilityM }: { visibilityM: number }) {
  const { t } = useTranslation()
  const fog = getFogDensity(visibilityM)
  return (
    <GlowCard glow={fog.key === 'environment.fogDense' ? 'danger' : 'primary'} className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{t('environment.fogDensity')}</p>
          <p className="mt-2 font-display text-3xl font-semibold">{visibilityM}m</p>
        </div>
        <CloudFog className="size-6 text-accent" aria-hidden="true" />
      </div>
      <Badge
        variant={
          fog.key === 'environment.fogDense' ? 'critical' : fog.key === 'environment.fogModerate' ? 'attention' : 'safe'
        }
        className="mt-4"
      >
        {t(fog.key)}
      </Badge>
    </GlowCard>
  )
}

function HeaterCard({ status, compact = false }: { status: EnvironmentalReading['heaterStatus']; compact?: boolean }) {
  const { t } = useTranslation()
  const statusDetails = {
    on: { key: 'environment.heaterOn', icon: Flame, glow: 'success' as const, variant: 'safe' as const },
    off: { key: 'environment.heaterOff', icon: Zap, glow: 'warning' as const, variant: 'attention' as const },
    faulty: {
      key: 'environment.heaterFaulty',
      icon: TriangleAlert,
      glow: 'danger' as const,
      variant: 'critical' as const,
    },
  }
  const details = statusDetails[status]
  const Icon = details.icon

  return (
    <GlowCard glow={details.glow} className={compact ? 'p-5' : 'p-5'}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{t('environment.heaterStatus')}</p>
          <p className="mt-2 font-display text-2xl font-semibold">{t(details.key)}</p>
        </div>
        <span
          className={`grid size-12 place-items-center rounded-xl border ${
            status === 'on'
              ? 'border-success/30 bg-success/10 text-success'
              : status === 'off'
                ? 'border-warning/30 bg-warning/10 text-warning'
                : 'border-danger/30 bg-danger/10 text-danger'
          }`}
        >
          <Icon className="size-6" aria-hidden="true" />
        </span>
      </div>
      <Badge variant={details.variant} className="mt-4">
        {t(details.key)}
      </Badge>
    </GlowCard>
  )
}

function CoCard({ coPpm }: { coPpm: number | undefined }) {
  if (coPpm === undefined) {
    return (
      <GlowCard className="h-full">
        <div className="text-sm font-medium">CO sensor</div>
        <p className="mt-3 text-2xl font-semibold text-muted-foreground">Unknown</p>
        <p className="mt-1 text-xs text-muted-foreground">Disconnected or not configured</p>
      </GlowCard>
    )
  }
  const { t } = useTranslation()
  const danger = coPpm >= 9
  return (
    <GlowCard glow={danger ? 'danger' : 'success'} className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{t('environment.coLevel')}</p>
          <p className={`mt-2 font-display text-3xl font-semibold ${danger ? 'text-danger' : 'text-success'}`}>
            {coPpm.toFixed(1)} ppm
          </p>
        </div>
        <AlertTriangle className={`size-6 ${danger ? 'text-danger' : 'text-success'}`} aria-hidden="true" />
      </div>
      <div className="mt-4 grid grid-cols-[9fr_11fr] overflow-hidden rounded-full text-[10px]">
        <span className="bg-success/25 px-2 py-1 text-center text-success">{t('environment.coSafeBand')}</span>
        <span className="bg-danger/25 px-2 py-1 text-center text-danger">{t('environment.coDangerBand')}</span>
      </div>
      <div className="mt-2 h-1 rounded-full bg-border">
        <div
          className={`h-full rounded-full ${danger ? 'bg-danger' : 'bg-success'}`}
          style={{ width: `${Math.min(100, (coPpm / 20) * 100)}%` }}
        />
      </div>
    </GlowCard>
  )
}

function DangerSummary({ flags }: { flags: EnvironmentalFlag[] }) {
  const { t } = useTranslation()
  const flagIcons = {
    'cold-wave': Snowflake,
    'dense-fog': CloudFog,
    'severe-smog': Gauge,
    'heater-fault': Flame,
    'co-high': AlertTriangle,
  }

  return (
    <Card variant="glass">
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
              {t('environment.dangerSummary')}
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold">{t('environment.activeFlags')}</h2>
          </div>
          <Badge variant={flags.length ? 'critical' : 'safe'}>{flags.length}</Badge>
        </div>
        {flags.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">{t('environment.noActiveFlags')}</p>
        ) : (
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {flags.map((flag) => {
              const Icon = flagIcons[flag.id]
              return (
                <div
                  key={flag.id}
                  className={`rounded-xl border p-4 ${
                    flag.severity === 'critical' ? 'border-danger/25 bg-danger/5' : 'border-warning/25 bg-warning/5'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Icon
                      className={`size-5 ${flag.severity === 'critical' ? 'text-danger' : 'text-warning'}`}
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-medium">{t(flag.titleKey)}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{t(flag.explanationKey)}</p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function EnvironmentSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-16 rounded-xl bg-elevated/60 shimmer" />
      <LoadingSkeleton variant="card" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <LoadingSkeleton key={index} variant="metric" />
        ))}
      </div>
      <LoadingSkeleton variant="card" />
      <LoadingSkeleton variant="card" />
    </div>
  )
}
