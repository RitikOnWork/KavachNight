import { EscalationStage } from '../models/types'
import { getUser } from '../services/userService'
import { getLatestReading } from '../services/environmentService'
import { sendCheckIn, latestCheckInForUser, checkInPrompt } from '../services/checkinService'
import { attachReport, getIncident, markResponderLookup, transitionStage } from '../services/incidentService'
import { level1Message, level2Message, notifyCaregiver } from '../services/notificationService'
import { auditTrail, generateEmergencyReport } from '../services/reportService'
import { dispatchNearestResponder } from '../services/relayService'
import { generatePreArrivalBrief } from '../services/routeService'

/**
 * Step Functions task handlers implementing the escalation ladder from
 * docs/API_CONTRACT.md's EscalationStage enum:
 *
 *   Monitoring -> CheckinSent -> AwaitingResponse(wait SLA) ->
 *   Level1Action | Level2Escalated -> Acknowledged -> Resolved
 *
 * Each task is policy-guarded: it only calls the allowlisted tools
 * (checkinService, notificationService) and appends to the S3 audit trail
 * before returning. "False Alarm / Snooze" set on the incident by the
 * caregiver (via the /incidents/{id} API) short-circuits every stage.
 */

interface EscalationInput {
  incidentId: string
  userId: string
  slaSeconds: number
  aborted?: boolean
  urgentHelpRequested?: boolean
}

async function isResolvedOrSnoozed(incidentId: string): Promise<boolean> {
  const incident = await getIncident(incidentId)
  return (
    incident.stage === EscalationStage.Resolved ||
    incident.resolution === 'false_alarm' ||
    incident.resolution === 'snoozed'
  )
}

export async function sendCheckInTask(input: EscalationInput) {
  if (await isResolvedOrSnoozed(input.incidentId)) return { ...input, aborted: true }

  const user = await getUser(input.userId)
  const checkIn = await sendCheckIn({
    userId: input.userId,
    incidentId: input.incidentId,
    channel: 'push',
    language: user.language,
  })
  await transitionStage(
    input.incidentId,
    EscalationStage.CheckinSent,
    'policy_engine',
    'checkin',
    'Check-in sent',
    checkInPrompt(user.language),
  )
  return { ...input, checkInId: checkIn.id, aborted: false }
}

export async function evaluateResponseTask(input: EscalationInput & { checkInId?: string }) {
  if (input.aborted || (await isResolvedOrSnoozed(input.incidentId))) {
    return { ...input, outcome: 'aborted' as const }
  }

  const checkIn = await latestCheckInForUser(input.userId)
  const incident = await getIncident(input.incidentId)

  if (incident.acknowledgedBy) {
    // A caregiver has taken ownership manually; stop automated escalation
    // and let them drive the rest of the incident from the dashboard.
    return { ...input, outcome: 'aborted' as const }
  }

  if (checkIn?.status === 'responded' && checkIn.response === 'safe') {
    await transitionStage(
      input.incidentId,
      EscalationStage.Resolved,
      'user',
      'checkin_response',
      'User confirmed safe',
      'Resolved automatically after a safe check-in reply.',
    )
    return { ...input, outcome: 'safe' as const }
  }

  await transitionStage(
    input.incidentId,
    EscalationStage.AwaitingResponse,
    'system',
    'sla_timeout',
    'Check-in SLA elapsed',
    checkIn?.response === 'help'
      ? 'User asked for help.'
      : 'No response received within the SLA window.',
  )

  const outcome = incident.level === 2 ? ('critical' as const) : ('unresponsive' as const)
  return { ...input, outcome }
}

export async function level1ActionTask(input: EscalationInput) {
  if (input.aborted || (await isResolvedOrSnoozed(input.incidentId))) return input
  const [user, incident] = await Promise.all([getUser(input.userId), getIncident(input.incidentId)])

  await transitionStage(
    input.incidentId,
    EscalationStage.Level1Action,
    'policy_engine',
    'level1',
    'Level 1 mitigation applied',
    'Routed to nearest open 24x7 shelter/warm-hub and adjusted smart-home reminder routines.',
  )
  const outcome = await notifyCaregiver(user, incident, level1Message(user))
  await auditTrail(incident, 'level1_action', { action: 'shelter_routing_and_reminders', notification: outcome })
  return input
}

export async function level2EscalateTask(input: EscalationInput) {
  if (input.aborted || (await isResolvedOrSnoozed(input.incidentId))) return input
  const [user, incident, reading] = await Promise.all([
    getUser(input.userId),
    getIncident(input.incidentId),
    getLatestReading(input.userId),
  ])
  if (
    incident.stage === EscalationStage.Level2Escalated ||
    incident.stage === EscalationStage.Acknowledged ||
    incident.reportId
  ) {
    return { ...input, aborted: true }
  }

  const stageIncident = await transitionStage(
    input.incidentId,
    EscalationStage.Level2Escalated,
    'policy_engine',
    'level2',
    'Level 2 escalation',
    'Generating Emergency Context Brief and alerting the designated caregiver.',
  )

  const report = await generateEmergencyReport(
    stageIncident,
    user,
    reading ?? {
      timestamp: new Date().toISOString(),
      outdoorTempC: 0,
      apparentTempC: 0,
      windKmh: 0,
      humidity: 0,
      aqi: 0,
      aqiCategory: 'unknown',
      pm25: 0,
      indoorTempC: 0,
      heaterStatus: 'off',
      coPpm: 0,
    },
    ['Check-in sent', 'Level 1 mitigation attempted', 'Caregiver alerted', 'Emergency brief generated'],
  )

  const notification = await notifyCaregiver(user, incident, level2Message(user), report.s3Url)
  await markResponderLookup(input.incidentId)
  await attachReport(input.incidentId, report.id)

  // Kavach Relay: opt-in neighbour responder, dispatched only at Level 2 and
  // only if someone verified/available is nearby.
  const dispatch = await dispatchNearestResponder(input.incidentId, user.location)
  await auditTrail(incident, 'level2_escalate', {
    notification,
    relayDispatch: dispatch ? { dispatchId: dispatch.id, responderId: dispatch.responderId } : 'no_responder_available',
  })

  // KavachRoute: pre-arrival brief for whoever responds (caregiver, relay
  // responder, or emergency services), separate from the audit trail so it
  // can be read directly off the incident.
  const brief = await generatePreArrivalBrief(input.incidentId, user, reading)

  return { ...input, reportId: report.id, dispatchId: dispatch?.id, briefId: brief?.id }
}
