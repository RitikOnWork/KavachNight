import { EscalationStage, type DashboardMetrics, type Incident, type User } from '../models/types'
import { getAlerts } from './environmentService'
import { listIncidents } from './incidentService'
import { listUsers } from './userService'

const EMPTY_STAGE_COUNTS: Record<EscalationStage, number> = {
  [EscalationStage.Monitoring]: 0,
  [EscalationStage.CheckinSent]: 0,
  [EscalationStage.AwaitingResponse]: 0,
  [EscalationStage.Level1Action]: 0,
  [EscalationStage.Level2Escalated]: 0,
  [EscalationStage.Acknowledged]: 0,
  [EscalationStage.Resolved]: 0,
}

function isToday(iso: string): boolean {
  const date = new Date(iso)
  const now = new Date()
  return (
    date.getUTCFullYear() === now.getUTCFullYear() &&
    date.getUTCMonth() === now.getUTCMonth() &&
    date.getUTCDate() === now.getUTCDate()
  )
}

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const [users, incidents, alerts] = await Promise.all([listUsers(), listIncidents(), getAlerts()])

  const usersByRole = users.reduce(
    (acc, user: User) => {
      acc[user.role] += 1
      return acc
    },
    { elderly: 0, night_worker: 0 },
  )

  const incidentsByStatus = incidents.reduce(
    (acc, incident: Incident) => {
      acc[incident.stage] += 1
      return acc
    },
    { ...EMPTY_STAGE_COUNTS },
  )

  const activeIncidents = incidents.filter((incident) => incident.stage !== EscalationStage.Resolved)
  const resolvedToday = incidents.filter(
    (incident) => incident.stage === EscalationStage.Resolved && incident.acknowledgedAt && isToday(incident.acknowledgedAt),
  )
  const criticalIncidents = activeIncidents.filter((incident) => incident.severity === 'critical')

  const responseTimes = incidents
    .filter((incident) => incident.acknowledgedAt)
    .map((incident) => (new Date(incident.acknowledgedAt!).getTime() - new Date(incident.startedAt).getTime()) / 60_000)
  const avgResponseTime = responseTimes.length
    ? Number((responseTimes.reduce((sum, value) => sum + value, 0) / responseTimes.length).toFixed(1))
    : 0

  const compliant = users.filter((user) => user.status === 'safe').length
  const checkInCompliance = users.length ? Math.round((compliant / users.length) * 100) : 100

  return {
    totalUsers: users.length,
    activeIncidents: activeIncidents.length,
    criticalIncidents: criticalIncidents.length,
    resolvedToday: resolvedToday.length,
    avgResponseTime,
    checkInCompliance,
    usersByRole,
    incidentsByStatus,
    environmentalAlerts: alerts,
  }
}
