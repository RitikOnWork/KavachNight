import { Bot, HeartHandshake, ShieldCheck, UserRound } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import { formatRelativeTime } from '@/lib/utils'
import type { Incident, TimelineActor } from '@/types'
import { getActorKey } from '@/features/incidents/incident-utils'

interface IncidentTimelineProps {
  incident: Incident
}

function ActorIcon({ actor }: { actor: TimelineActor }) {
  if (actor === 'ai_agent') return <Bot className="size-4" />
  if (actor === 'policy_engine') return <ShieldCheck className="size-4" />
  if (actor === 'caregiver') return <HeartHandshake className="size-4" />
  return <UserRound className="size-4" />
}

export function IncidentTimeline({ incident }: IncidentTimelineProps) {
  const { t } = useTranslation()

  return (
    <Card variant="glass">
      <CardHeader>
        <CardTitle>{t('incidents.fullTimeline')}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="relative space-y-5">
          <div className="absolute bottom-4 left-4 top-4 w-px bg-border/70" aria-hidden="true" />
          {[...incident.timeline].reverse().map((event) => (
            <div key={event.id} className="relative flex gap-4">
              <span className="relative z-10 grid size-8 shrink-0 place-items-center rounded-full border border-primary/30 bg-primary/10 text-primary">
                <ActorIcon actor={event.actor} />
              </span>
              <div className="min-w-0 flex-1 rounded-xl border border-border/60 bg-background/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{event.title}</p>
                  <span className="text-xs text-muted-foreground">{t(getActorKey(event.actor))}</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{event.detail}</p>
                <p className="mt-2 text-xs text-muted-foreground">{formatRelativeTime(event.at)}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
