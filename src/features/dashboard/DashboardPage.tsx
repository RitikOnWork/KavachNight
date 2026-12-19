import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, ShieldCheck, Users } from 'lucide-react'
import { toast } from 'sonner'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton'
import { MetricCard } from '@/components/common/MetricCard'
import { RiskGauge } from '@/components/common/RiskGauge'
import { SectionHeader } from '@/components/common/SectionHeader'
import { SLACountdown } from '@/components/common/SLACountdown'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui'
import { usePolling } from '@/hooks/usePolling'
import { useTranslation } from '@/hooks/useTranslation'
import { computeRisk } from '@/lib/riskEngine'
import { getSecondsUntil } from '@/lib/utils'
import { getDashboardMetrics } from '@/services/dashboard'
import { acknowledgeIncident, getIncidents, markFalseAlarm, snoozeIncident } from '@/services/incidents'
import { getEnvironmentalHistory } from '@/services/environment'
import { getUsers } from '@/services/userService'
import { useSimulationStore } from '@/store/simulationStore'
import { EscalationStage, type Incident, type RiskAssessment } from '@/types'
import { ActiveIncidentList } from '@/features/dashboard/components/ActiveIncidentList'
import { EnvironmentalSummary } from '@/features/dashboard/components/EnvironmentalSummary'
import { EscalationTimeline } from '@/features/dashboard/components/EscalationTimeline'
import { MonitoredUsers } from '@/features/dashboard/components/MonitoredUsers'
import { RiskTrendChart } from '@/features/dashboard/components/RiskTrendChart'
import { UserDetailDrawer } from '@/features/dashboard/components/UserDetailDrawer'

type OverrideAction = 'false_alarm' | 'snoozed'

export function DashboardPage() {
  const { t } = useTranslation()
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [incidentOverrides, setIncidentOverrides] = useState<Map<string, Incident>>(new Map())
  const simulatedIncident = useSimulationStore((state) => state.simulatedIncident)
  const demoSlaSeconds = useSimulationStore((state) => state.demoSlaSeconds)
  const simulationRisk = useSimulationStore((state) => state.riskAssessment)

  const loadDashboard = useCallback(async () => {
    const [metricsResponse, incidentsResponse, usersResponse] = await Promise.all([
      getDashboardMetrics(),
      getIncidents(),
      getUsers(),
    ])
    const users = usersResponse.data ?? []
    const historyResponses = await Promise.all(users.map((user) => getEnvironmentalHistory(user.id)))
    const historyByUser = Object.fromEntries(users.map((user, index) => [user.id, historyResponses[index].data ?? []]))

    return {
      metrics: metricsResponse.data,
      incidents: incidentsResponse.data ?? [],
      users,
      historyByUser,
    }
  }, [])

  const { data, loading, error, refresh } = usePolling(loadDashboard, 5_000)

  useEffect(() => {
    void refresh()
  }, [refresh, simulatedIncident])

  const users = data?.users ?? []
  const historyByUser = data?.historyByUser ?? {}
  const incidents = useMemo(() => data?.incidents ?? [], [data?.incidents])
  const metrics = data?.metrics ?? null

  const displayIncidents = useMemo(
    () => incidents.map((incident) => incidentOverrides.get(incident.id) ?? incident),
    [incidentOverrides, incidents],
  )

  const activeIncidents = useMemo(
    () => displayIncidents.filter((incident) => incident.stage !== EscalationStage.Resolved),
    [displayIncidents],
  )

  const selectedUser =
    users.find((user) => user.id === selectedUserId) ?? users.find((user) => user.id === 'user-delhi-01') ?? users[0]
  const selectedHistory = selectedUser ? (historyByUser[selectedUser.id] ?? []) : []
  const selectedReading = selectedHistory.at(-1) ?? null

  const selectedIncident =
    activeIncidents.find((incident) => incident.id === selectedIncidentId) ?? activeIncidents[0] ?? null

  const selectedRisk = useMemo<RiskAssessment>(() => {
    if (!selectedUser) return simulationRisk
    if (selectedUser.id === simulationRisk.userId) return simulationRisk
    if (!selectedReading) return simulationRisk

    const signals =
      selectedUser.status === 'critical'
        ? { missedCheckIns: 2, heartRateAbnormal: true, gpsStalled: true }
        : selectedUser.status === 'attention'
          ? { missedCheckIns: 1, heartRateAbnormal: false, gpsStalled: false }
          : { missedCheckIns: 0, heartRateAbnormal: false, gpsStalled: false }

    return computeRisk(selectedReading, { id: selectedUser.id }, signals, selectedReading.timestamp)
  }, [selectedReading, selectedUser, simulationRisk])

  const urgentIncident = useMemo(
    () =>
      [...activeIncidents].sort((a, b) => new Date(a.slaDeadline).getTime() - new Date(b.slaDeadline).getTime())[0] ??
      null,
    [activeIncidents],
  )

  const urgentSeconds =
    urgentIncident?.id === 'simulated-incident'
      ? demoSlaSeconds
      : urgentIncident
        ? getSecondsUntil(urgentIncident.slaDeadline)
        : 0

  const safeUsers = users.filter((user) => user.status === 'safe').length
  const needsAttention = users.filter((user) => user.status !== 'safe').length

  const handleSelectUser = (userId: string) => {
    setSelectedUserId(userId)
    setDrawerOpen(true)
  }

  const handleAcknowledge = async (incidentId: string) => {
    const response = await acknowledgeIncident(incidentId, 'Caregiver')
    if (response.data) {
      const incident = response.data
      setIncidentOverrides((current) => new Map(current).set(incidentId, incident))
      toast.success(t('dashboard.acknowledge'))
    } else if (response.error) {
      toast.error(response.error.message)
    }
  }

  const handleOverride = async (incidentId: string, action: OverrideAction) => {
    const response = action === 'false_alarm' ? await markFalseAlarm(incidentId) : await snoozeIncident(incidentId)
    if (response.data) {
      const incident = response.data
      setIncidentOverrides((current) => new Map(current).set(incidentId, incident))
      toast.success(action === 'false_alarm' ? t('dashboard.falseAlarm') : t('dashboard.snooze'))
    } else if (response.error) {
      toast.error(response.error.message)
    }
  }

  if (loading && !data) {
    return <DashboardSkeleton />
  }

  if (error) {
    return <ErrorState message={error.message} onRetry={() => void refresh()} />
  }

  if (!selectedUser) {
    return <EmptyState message={t('dashboard.noUser')} />
  }

  return (
    <div className="space-y-6">
      <SectionHeader title={t('dashboard.title')} subtitle={t('dashboard.subtitle')} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label={t('dashboard.monitoredUsers')}
          value={metrics?.totalUsers ?? users.length}
          icon={Users}
          animated
        />
        <MetricCard label={t('dashboard.safeUsers')} value={safeUsers} icon={CheckCircle2} status="safe" animated />
        <MetricCard
          label={t('dashboard.needsAttention')}
          value={needsAttention}
          icon={AlertTriangle}
          status="attention"
          animated
        />
        <MetricCard
          label={t('dashboard.activeIncidentsMetric')}
          value={activeIncidents.length}
          icon={ShieldCheck}
          status="critical"
          animated
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_.65fr]">
        <RiskTrendChart history={selectedHistory} user={selectedUser} currentRisk={selectedRisk} />
        <Card variant="glass">
          <CardHeader>
            <CardTitle>{t('dashboard.liveRisk')}</CardTitle>
          </CardHeader>
          <CardContent>
            <RiskGauge value={selectedRisk.score} label={selectedUser.name} />
            <div className="mt-5 flex flex-col items-center rounded-xl border border-border/60 bg-background/40 p-4">
              <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{t('dashboard.urgentSla')}</p>
              {urgentIncident ? (
                <SLACountdown seconds={urgentSeconds} label={t('dashboard.sla')} className="mt-3 size-24" />
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">{t('dashboard.allQuiet')}</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <EnvironmentalSummary user={selectedUser ?? null} reading={selectedReading} />

      <MonitoredUsers
        users={users}
        historyByUser={historyByUser}
        selectedUserId={selectedUser.id}
        onSelect={handleSelectUser}
      />

      <div className="grid gap-4 xl:grid-cols-[1.1fr_.9fr]">
        <ActiveIncidentList
          incidents={activeIncidents}
          users={users}
          selectedIncidentId={selectedIncident?.id ?? ''}
          demoSlaSeconds={demoSlaSeconds}
          onSelect={setSelectedIncidentId}
          onAcknowledge={(incidentId) => void handleAcknowledge(incidentId)}
          onOverride={(incidentId, action) => void handleOverride(incidentId, action)}
        />
        <EscalationTimeline incident={selectedIncident} />
      </div>

      <UserDetailDrawer user={selectedUser} open={drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-16 w-full rounded-xl bg-elevated/60 shimmer" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <LoadingSkeleton key={index} variant="metric" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.35fr_.65fr]">
        <LoadingSkeleton variant="card" />
        <LoadingSkeleton variant="card" />
      </div>
      <LoadingSkeleton variant="list" rows={3} />
    </div>
  )
}
