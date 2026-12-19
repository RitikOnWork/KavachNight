import { EscalationStage, type Incident, type TimelineActor } from '@/types'

export type IncidentFilter = 'all' | 'active' | 'acknowledged' | 'resolved'
export type IncidentSort = 'severity' | 'time'

export const escalationSteps = [
  EscalationStage.Monitoring,
  EscalationStage.CheckinSent,
  EscalationStage.AwaitingResponse,
  EscalationStage.Level1Action,
  EscalationStage.Level2Escalated,
  EscalationStage.Acknowledged,
] as const

export function filterIncidents(
  incidents: Incident[],
  filter: IncidentFilter,
  search: string,
  userNameById: Map<string, string>,
): Incident[] {
  const normalizedSearch = search.trim().toLowerCase()

  return incidents.filter((incident) => {
    const matchesSearch =
      !normalizedSearch ||
      (userNameById.get(incident.userId) ?? incident.userId).toLowerCase().includes(normalizedSearch)

    if (!matchesSearch) return false
    if (filter === 'all') return true
    if (filter === 'active')
      return incident.stage !== EscalationStage.Acknowledged && incident.stage !== EscalationStage.Resolved
    if (filter === 'acknowledged') return incident.stage === EscalationStage.Acknowledged
    return incident.stage === EscalationStage.Resolved
  })
}

export function sortIncidents(incidents: Incident[], sort: IncidentSort): Incident[] {
  const severityRank = { low: 0, medium: 1, high: 2, critical: 3 }
  return [...incidents].sort((a, b) =>
    sort === 'severity'
      ? severityRank[b.severity] - severityRank[a.severity]
      : new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
  )
}

export function getEscalationIndex(stage: EscalationStage): number {
  if (stage === EscalationStage.Resolved) return escalationSteps.length - 1
  return escalationSteps.indexOf(stage)
}

export function getActorKey(actor: TimelineActor): string {
  const keys: Record<TimelineActor, string> = {
    system: 'incidents.actorSystem',
    ai_agent: 'incidents.actorAi',
    policy_engine: 'incidents.actorPolicy',
    user: 'incidents.actorUser',
    caregiver: 'incidents.actorCaregiver',
  }
  return keys[actor]
}
