import { Bot, HeartHandshake, ShieldCheck, UserRound } from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import { formatRelativeTime } from '@/lib/utils'
import { EscalationStage, type Incident, type TimelineActor } from '@/types'

interface EscalationTimelineProps {
  incident: Incident | null
}

const stepStages = [
  EscalationStage.Monitoring,
  EscalationStage.CheckinSent,
  EscalationStage.AwaitingResponse,
  EscalationStage.Level1Action,
  EscalationStage.Level2Escalated,
  EscalationStage.Acknowledged,
] as const

function stageIndex(stage: EscalationStage) {
  if (stage === EscalationStage.Resolved) return stepStages.length - 1
  return stepStages.indexOf(stage)
}

function actorKey(actor: TimelineActor): string {
  const keys: Record<TimelineActor, string> = {
    system: 'dashboard.timelineSystem',
    ai_agent: 'dashboard.timelineAi',
    policy_engine: 'dashboard.timelinePolicy',
    user: 'dashboard.timelineUser',
    caregiver: 'dashboard.timelineCaregiver',
  }
  return keys[actor]
}

function ActorIcon({ actor }: { actor: TimelineActor }) {
  if (actor === 'ai_agent') return <Bot className="size-4" />
  if (actor === 'policy_engine') return <ShieldCheck className="size-4" />
  if (actor === 'caregiver') return <HeartHandshake className="size-4" />
  return <UserRound className="size-4" />
}

export function EscalationTimeline({ incident }: EscalationTimelineProps) {
  const { t } = useTranslation()
  const currentIndex = incident ? stageIndex(incident.stage) : -1

  const stepLabels: Record<EscalationStage, string> = {
    [EscalationStage.Monitoring]: t('incidents.monitoring'),
    [EscalationStage.CheckinSent]: t('incidents.checkinSent'),
    [EscalationStage.AwaitingResponse]: t('incidents.awaiting'),
    [EscalationStage.Level1Action]: t('incidents.level1'),
    [EscalationStage.Level2Escalated]: t('incidents.level2'),
    [EscalationStage.Acknowledged]: t('incidents.acknowledged'),
    [EscalationStage.Resolved]: t('incidents.resolved'),
  }

  return (
    <Card variant="glass">
      <CardHeader>
        <CardTitle>{t('dashboard.escalationTimeline')}</CardTitle>
      </CardHeader>
      <CardContent>
        {!incident ? (
          <EmptyState message={t('dashboard.noIncidentSelected')} />
        ) : (
          <div className="relative space-y-5">
            <div className="absolute bottom-5 left-4 top-5 w-px bg-border/70" aria-hidden="true" />
            {stepStages.map((stage, index) => {
              const isCurrent = index === currentIndex
              const isComplete = index < currentIndex
              const events = incident.timeline.filter((item) =>
                stage === EscalationStage.Monitoring
                  ? item.type === 'correlation' || item.type === 'triage'
                  : stage === EscalationStage.CheckinSent
                    ? item.type === 'checkin'
                    : stage === EscalationStage.Level1Action || stage === EscalationStage.Level2Escalated
                      ? item.type === 'escalation'
                      : stage === EscalationStage.Acknowledged
                        ? item.type === 'acknowledge'
                        : false,
              )

              return (
                <div key={stage} className="relative flex gap-4">
                  <span
                    className={`relative z-10 grid size-8 shrink-0 place-items-center rounded-full border ${
                      isCurrent
                        ? 'border-primary bg-primary text-primary-foreground shadow-[0_0_20px_rgba(47,107,255,.7)]'
                        : isComplete
                          ? 'border-accent/40 bg-accent/15 text-accent'
                          : 'border-border bg-card text-muted-foreground'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1 pb-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className={`text-sm font-medium ${isCurrent ? 'text-primary' : ''}`}>{stepLabels[stage]}</p>
                      {events.map((event) => (
                        <span key={event.id} className="flex items-center gap-1 text-xs text-muted-foreground">
                          <ActorIcon actor={event.actor} />
                          {t(actorKey(event.actor))}
                        </span>
                      ))}
                    </div>
                    {events.length ? (
                      events.map((event) => (
                        <div key={event.id} className="mt-2">
                          <p className="text-sm">{event.title}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{event.detail}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{formatRelativeTime(event.at)}</p>
                        </div>
                      ))
                    ) : (
                      <p className="mt-1 text-xs text-muted-foreground">{t('dashboard.pendingStep')}</p>
                    )}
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
