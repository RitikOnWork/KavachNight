import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CheckCircle2, FileText, Phone, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton'
import { SectionHeader } from '@/components/common/SectionHeader'
import { SeverityPill } from '@/components/common/SeverityPill'
import { SLACountdown } from '@/components/common/SLACountdown'
import { StatusBadge } from '@/components/common/StatusBadge'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Avatar,
  AvatarFallback,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import { formatRelativeTime, getSecondsUntil } from '@/lib/utils'
import { acknowledgeIncident, getIncident, markFalseAlarm, snoozeIncident } from '@/services/incidents'
import { getEnvironmentalHistory } from '@/services/environment'
import { getUser } from '@/services/userService'
import { useSimulationStore } from '@/store/simulationStore'
import { EscalationStage, type EnvironmentalReading, type Incident, type User } from '@/types'
import { EscalationStepper } from '@/features/incidents/components/EscalationStepper'
import { IncidentContext } from '@/features/incidents/components/IncidentContext'
import { IncidentTimeline } from '@/features/incidents/components/IncidentTimeline'

export function IncidentDetailPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const [incident, setIncident] = useState<Incident | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [environment, setEnvironment] = useState<EnvironmentalReading | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [overrideOpen, setOverrideOpen] = useState(false)
  const demoSlaSeconds = useSimulationStore((state) => state.demoSlaSeconds)

  const stageLabelKeys: Record<EscalationStage, string> = {
    [EscalationStage.Monitoring]: 'incidents.monitoring',
    [EscalationStage.CheckinSent]: 'incidents.checkinSent',
    [EscalationStage.AwaitingResponse]: 'incidents.awaiting',
    [EscalationStage.Level1Action]: 'incidents.level1',
    [EscalationStage.Level2Escalated]: 'incidents.level2',
    [EscalationStage.Acknowledged]: 'incidents.acknowledged',
    [EscalationStage.Resolved]: 'incidents.resolved',
  }

  const loadIncident = useCallback(() => {
    if (!id) return
    setLoading(true)
    setError(null)
    void getIncident(id)
      .then(async (response) => {
        if (response.error) {
          setError(response.error.message)
          setLoading(false)
          return
        }
        setIncident(response.data)
        if (response.data) {
          const [userResponse, environmentResponse] = await Promise.all([
            getUser(response.data.userId),
            getEnvironmentalHistory(response.data.userId),
          ])
          setUser(userResponse.data)
          setEnvironment(environmentResponse.data?.at(-1) ?? null)
          if (userResponse.error) setError(userResponse.error.message)
          if (environmentResponse.error) setError(environmentResponse.error.message)
        }
        setLoading(false)
      })
      .catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : t('common.error'))
        setLoading(false)
      })
  }, [id, t])

  useEffect(() => {
    const timer = window.setTimeout(loadIncident, 0)
    return () => window.clearTimeout(timer)
  }, [loadIncident])

  const seconds = useMemo(() => {
    if (!incident) return 0
    return incident.id === 'simulated-incident' ? demoSlaSeconds : getSecondsUntil(incident.slaDeadline)
  }, [demoSlaSeconds, incident])

  async function handleAcknowledge() {
    if (!incident) return
    const previous = incident
    setIncident({
      ...incident,
      acknowledgedBy: 'Caregiver',
      acknowledgedAt: new Date().toISOString(),
      stage: EscalationStage.Acknowledged,
    })
    const response = await acknowledgeIncident(incident.id, 'Caregiver')
    if (response.data) {
      setIncident(response.data)
      toast.success(t('incidents.actionAcknowledged'))
    } else {
      setIncident(previous)
      if (response.error) toast.error(response.error.message)
    }
  }

  async function handleOverride(action: 'false_alarm' | 'snooze', minutes?: number) {
    if (!incident) return
    const previous = incident
    setIncident({
      ...incident,
      stage: EscalationStage.Resolved,
      resolution: action === 'false_alarm' ? 'false_alarm' : 'snoozed',
    })
    setOverrideOpen(false)

    const response =
      action === 'false_alarm' ? await markFalseAlarm(incident.id) : await snoozeIncident(incident.id, minutes)

    if (response.data) {
      setIncident(response.data)
      toast.success(
        action === 'false_alarm' ? t('incidents.actionFalseAlarm') : `${t('incidents.actionSnoozed')} ${minutes ?? ''}`,
      )
    } else {
      setIncident(previous)
      if (response.error) toast.error(response.error.message)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="card" />
        <LoadingSkeleton variant="card" />
        <LoadingSkeleton variant="list" rows={3} />
      </div>
    )
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadIncident} />
  }

  if (!incident || !user) {
    return <EmptyState message={t('incidents.notFound')} />
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t('incidents.detail')}
        subtitle={incident.id}
        action={
          <div className="flex items-center gap-2">
            <SeverityPill severity={incident.severity} />
            <StatusBadge status={incident.stage} />
          </div>
        }
      />

      <Card variant="glass">
        <CardContent className="grid gap-6 p-6 lg:grid-cols-[1fr_auto]">
          <div className="flex items-start gap-4">
            <Avatar className="size-14">
              <AvatarFallback className="bg-primary/15 text-lg text-primary">{initials(user.name)}</AvatarFallback>
            </Avatar>
            <div>
              <p className="font-display text-2xl font-semibold">{user.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {user.city} · {user.location.address}
              </p>
              <p className="mt-3 text-sm text-muted-foreground">
                {t('incidents.lastCheckIn')}: {formatRelativeTime(incident.lastCheckInAt)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {t('incidents.currentStage')}: {t(stageLabelKeys[incident.stage])}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-center">
            <SLACountdown seconds={seconds} label={t('incidents.liveSla')} className="size-28" />
          </div>
        </CardContent>
      </Card>

      <Card variant="glass">
        <CardHeader>
          <CardTitle>{t('incidents.escalationLadder')}</CardTitle>
        </CardHeader>
        <CardContent>
          <EscalationStepper incident={incident} />
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1fr_.85fr]">
        <IncidentTimeline incident={incident} />
        <IncidentContext user={user} environment={environment} />
      </div>

      <Card variant="glass">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap">
          <Button onClick={() => void handleAcknowledge()} disabled={incident.acknowledgedBy !== undefined}>
            <CheckCircle2 className="mr-2 size-4" />
            {t('incidents.acknowledge')}
          </Button>
          <Button asChild variant="outline">
            <a href={`tel:${user.caregiver.phone}`} onClick={() => toast.success(t('incidents.actionCall'))}>
              <Phone className="mr-2 size-4" />
              {t('incidents.callCaregiver')}
            </a>
          </Button>
          <Button variant="outline" onClick={() => setOverrideOpen(true)}>
            <ShieldAlert className="mr-2 size-4" />
            {t('incidents.falseAlarmSnooze')}
          </Button>
          <Button asChild variant="ghost">
            <Link
              to={incident.reportId ? `/reports/${incident.reportId}` : '/reports'}
              onClick={() => toast.success(t('incidents.actionReport'))}
            >
              <FileText className="mr-2 size-4" />
              {t('incidents.viewEmergencyReport')}
            </Link>
          </Button>
        </CardContent>
      </Card>

      <AlertDialog open={overrideOpen} onOpenChange={setOverrideOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('incidents.confirmOverride')}</AlertDialogTitle>
            <AlertDialogDescription>{t('incidents.confirmOverrideDescription')}</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button variant="destructive" onClick={() => void handleOverride('false_alarm')}>
              {t('incidents.falseAlarm')}
            </Button>
            <Button variant="outline" onClick={() => void handleOverride('snooze', 15)}>
              {t('incidents.snooze15')}
            </Button>
            <Button variant="outline" onClick={() => void handleOverride('snooze', 30)}>
              {t('incidents.snooze30')}
            </Button>
            <Button variant="outline" onClick={() => void handleOverride('snooze', 60)}>
              {t('incidents.snooze60')}
            </Button>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function initials(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}
