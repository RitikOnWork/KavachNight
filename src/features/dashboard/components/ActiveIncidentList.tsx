import { useState } from 'react'
import { CheckCircle2, Clock3, ShieldAlert } from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { SeverityPill } from '@/components/common/SeverityPill'
import { SLACountdown } from '@/components/common/SLACountdown'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import { getSecondsUntil } from '@/lib/utils'
import type { Incident, User } from '@/types'

type OverrideAction = 'false_alarm' | 'snoozed'

interface ActiveIncidentListProps {
  incidents: Incident[]
  users: User[]
  selectedIncidentId: string
  demoSlaSeconds: number
  onSelect: (incidentId: string) => void
  onAcknowledge: (incidentId: string) => void
  onOverride: (incidentId: string, action: OverrideAction) => void
}

function stageKey(stage: Incident['stage']): string {
  const keys: Record<Incident['stage'], string> = {
    monitoring: 'incidents.monitoring',
    checkin_sent: 'incidents.checkinSent',
    awaiting_response: 'incidents.awaiting',
    level1_action: 'incidents.level1',
    level2_escalated: 'incidents.level2',
    acknowledged: 'incidents.acknowledged',
    resolved: 'incidents.resolved',
  }
  return keys[stage]
}

export function ActiveIncidentList({
  incidents,
  users,
  selectedIncidentId,
  demoSlaSeconds,
  onSelect,
  onAcknowledge,
  onOverride,
}: ActiveIncidentListProps) {
  const { t } = useTranslation()
  const [pendingIncidentId, setPendingIncidentId] = useState<string | null>(null)
  const userById = new Map(users.map((user) => [user.id, user]))

  return (
    <Card variant="glass">
      <CardHeader>
        <CardTitle>{t('dashboard.activeIncidentsTitle')}</CardTitle>
      </CardHeader>
      <CardContent>
        {incidents.length === 0 ? (
          <EmptyState message={t('dashboard.allQuiet')} />
        ) : (
          <div className="space-y-3">
            {incidents.map((incident) => {
              const seconds =
                incident.id === 'simulated-incident' ? demoSlaSeconds : getSecondsUntil(incident.slaDeadline)

              return (
                <div
                  key={incident.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelect(incident.id)}
                  onKeyDown={(event) => event.key === 'Enter' && onSelect(incident.id)}
                  className={`flex flex-col gap-4 rounded-xl border p-4 transition-colors sm:flex-row sm:items-center ${
                    selectedIncidentId === incident.id
                      ? 'border-primary/50 bg-primary/8'
                      : 'border-border/60 bg-background/40 hover:border-primary/30'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityPill severity={incident.severity} />
                      <span className="text-sm font-medium">{t(stageKey(incident.stage))}</span>
                    </div>
                    <p className="mt-2 font-medium">{userById.get(incident.userId)?.name ?? incident.userId}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{incident.id}</p>
                  </div>
                  <SLACountdown seconds={seconds} label={t('dashboard.sla')} className="size-20" />
                  <div className="flex flex-wrap gap-2" onClick={(event) => event.stopPropagation()}>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onAcknowledge(incident.id)}
                      disabled={incident.stage === 'acknowledged'}
                    >
                      <CheckCircle2 className="mr-2 size-4" />
                      {t('dashboard.acknowledge')}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setPendingIncidentId(incident.id)}>
                      <Clock3 className="mr-2 size-4" />
                      {t('dashboard.falseAlarmSnooze')}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>

      <AlertDialog open={pendingIncidentId !== null} onOpenChange={(open) => !open && setPendingIncidentId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('dashboard.confirmOverride')}</AlertDialogTitle>
            <AlertDialogDescription>{t('dashboard.confirmOverrideDescription')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingIncidentId) onOverride(pendingIncidentId, 'false_alarm')
                setPendingIncidentId(null)
              }}
            >
              <ShieldAlert className="mr-2 size-4" />
              {t('dashboard.falseAlarm')}
            </AlertDialogAction>
            <AlertDialogAction
              onClick={() => {
                if (pendingIncidentId) onOverride(pendingIncidentId, 'snoozed')
                setPendingIncidentId(null)
              }}
            >
              <Clock3 className="mr-2 size-4" />
              {t('dashboard.snooze')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
