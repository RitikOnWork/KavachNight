import { randomUUID } from 'node:crypto'
import { GetCommand, PutCommand, QueryCommand, ScanCommand } from '@aws-sdk/lib-dynamodb'
import { SFNClient, StartExecutionCommand } from '@aws-sdk/client-sfn'
import { ddb } from '../shared/dynamoClient'
import { env } from '../shared/env'
import { badRequest, notFound } from '../shared/http'
import { EscalationStage, type Incident, type RiskAssessment, type TimelineActor, type TimelineEvent } from '../models/types'

const sfn = new SFNClient({ region: env.region })

export async function listIncidents(): Promise<Incident[]> {
  const result = await ddb.send(new ScanCommand({ TableName: env.tables.incidents }))
  return (result.Items ?? []) as Incident[]
}

export async function getIncident(id: string): Promise<Incident> {
  const result = await ddb.send(new GetCommand({ TableName: env.tables.incidents, Key: { id } }))
  if (!result.Item) throw notFound(`Incident ${id} not found`)
  return result.Item as Incident
}

export async function listIncidentsForUser(userId: string): Promise<Incident[]> {
  const result = await ddb.send(
    new QueryCommand({
      TableName: env.tables.incidents,
      IndexName: 'byUser',
      KeyConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: { ':userId': userId },
    }),
  )
  return (result.Items ?? []) as Incident[]
}

function addEvent(incident: Incident, actor: TimelineActor, type: string, title: string, detail: string): Incident {
  const event: TimelineEvent = {
    id: `${incident.id}-${incident.timeline.length + 1}`,
    at: new Date().toISOString(),
    actor,
    type,
    title,
    detail,
  }
  return { ...incident, timeline: [...incident.timeline, event] }
}

async function save(incident: Incident): Promise<Incident> {
  await ddb.send(new PutCommand({ TableName: env.tables.incidents, Item: incident }))
  return incident
}

/**
 * Called only when the zero-spam correlation passes (environmentalDanger &&
 * vulnerabilitySignal). Opens an incident, starts the Step Functions
 * escalation ladder, and returns the new record.
 */
export async function openIncident(
  userId: string,
  assessment: RiskAssessment,
  lastCheckInAt: string,
  slaSeconds: number,
  urgentHelpRequested = false,
): Promise<Incident> {
  const existing = await listIncidentsForUser(userId)
  const alreadyOpen = existing.find(
    (incident) => incident.stage !== EscalationStage.Resolved && incident.resolution === undefined,
  )
  if (alreadyOpen) return alreadyOpen // zero-spam: never open a second concurrent incident per user

  const startedAt = new Date().toISOString()
  const level = assessment.level === 'critical' ? 2 : 1
  let incident: Incident = {
    id: `incident-${randomUUID()}`,
    userId,
    severity: assessment.level,
    level,
    stage: EscalationStage.Monitoring,
    startedAt,
    lastCheckInAt,
    slaDeadline: new Date(Date.now() + slaSeconds * 1000).toISOString(),
    timeline: [],
    correlationId: `${userId}-${startedAt}`,
  }
  incident = addEvent(
    incident,
    'system',
    'correlation',
    'Zero-spam correlation matched',
    `Environmental danger and vulnerability signal coincided (score ${assessment.score}, level ${assessment.level}).`,
  )
  await save(incident)

  if (env.stateMachineArn) {
    await sfn.send(
      new StartExecutionCommand({
        stateMachineArn: env.stateMachineArn,
        name: incident.id,
        input: JSON.stringify({ incidentId: incident.id, userId, slaSeconds, urgentHelpRequested }),
      }),
    )
  }

  return incident
}

export async function transitionStage(
  id: string,
  stage: EscalationStage,
  actor: TimelineActor,
  type: string,
  title: string,
  detail: string,
): Promise<Incident> {
  const incident = await getIncident(id)
  const updated = addEvent({ ...incident, stage }, actor, type, title, detail)
  return save(updated)
}

export async function appendIncidentTimeline(
  id: string,
  actor: TimelineActor,
  type: string,
  title: string,
  detail: string,
): Promise<Incident> {
  const incident = await getIncident(id)
  return save(addEvent(incident, actor, type, title, detail))
}

export async function acknowledge(id: string, acknowledgedBy: string): Promise<Incident> {
  const incident = await getIncident(id)
  const updated = addEvent(
    { ...incident, stage: EscalationStage.Acknowledged, acknowledgedBy, acknowledgedAt: new Date().toISOString() },
    'caregiver',
    'acknowledge',
    'Caregiver acknowledged',
    `${acknowledgedBy} took ownership of the incident.`,
  )
  return save(updated)
}

export async function markFalseAlarm(id: string, reason?: string): Promise<Incident> {
  const incident = await getIncident(id)
  const updated = addEvent(
    { ...incident, stage: EscalationStage.Resolved, resolution: 'false_alarm' },
    'caregiver',
    'false_alarm',
    'Marked as false alarm',
    reason ?? 'Caregiver used the one-tap false alarm override.',
  )
  return save(updated)
}

export async function snooze(id: string, minutes: number): Promise<Incident> {
  if (!Number.isFinite(minutes) || minutes <= 0) throw badRequest('minutes must be a positive number')
  const incident = await getIncident(id)
  const snoozedUntil = new Date(Date.now() + minutes * 60_000).toISOString()
  const updated = addEvent(
    { ...incident, resolution: 'snoozed', snoozedUntil },
    'caregiver',
    'snooze',
    'Incident snoozed',
    `Escalation paused for ${minutes} minutes.`,
  )
  return save(updated)
}

export async function attachReport(id: string, reportId: string): Promise<Incident> {
  const incident = await getIncident(id)
  return save({ ...incident, reportId })
}

export async function resolve(
  id: string,
  resolution: 'resolved' | 'false_alarm' | 'snoozed',
): Promise<Incident> {
  const incident = await getIncident(id)
  const stage = resolution === 'snoozed' ? incident.stage : EscalationStage.Resolved
  const updated = addEvent(
    { ...incident, stage, resolution },
    'caregiver',
    'resolve',
    'Incident resolved',
    `Resolution recorded as ${resolution}.`,
  )
  return save(updated)
}

export async function markResponderLookup(id: string): Promise<Incident> {
  const incident = await getIncident(id)
  const updated = addEvent(
    { ...incident, responderStatus: 'pending_lookup' },
    'policy_engine',
    'responder_lookup',
    'Responder lookup started',
    'Authorised responder lookup is pending.',
  )
  return save(updated)
}

export async function markResponderAccepted(id: string, responderName: string): Promise<Incident> {
  if (!responderName.trim()) throw badRequest('responderName is required')
  const incident = await getIncident(id)
  const updated = addEvent(
    {
      ...incident,
      responderStatus: 'accepted',
      responderName: responderName.trim(),
      responderAt: new Date().toISOString(),
    },
    'caregiver',
    'responder_acceptance',
    'Responder accepted',
    `${responderName.trim()} accepted the incident for response.`,
  )
  return save(updated)
}
