import { randomUUID } from 'node:crypto'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import { GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { GetCommand, PutCommand, QueryCommand, ScanCommand } from '@aws-sdk/lib-dynamodb'
import { ddb } from '../shared/dynamoClient'
import { env } from '../shared/env'
import { notFound } from '../shared/http'
import { s3 } from '../shared/s3Client'
import { writeAuditLog } from './auditLogService'
import { EscalationStage, type EmergencyReport, type EnvironmentalReading, type Incident, type Report, type StructuredEmergencyBrief, type User } from '../models/types'
import { latestCheckInForUser } from './checkinService'

export async function listReports(): Promise<Report[]> {
  const result = await ddb.send(new ScanCommand({ TableName: env.tables.reports }))
  return ((result.Items ?? []) as Record<string, unknown>[])
    .map((item: Record<string, unknown>) => item.report as EmergencyReport)
    .map(toSummary)
}

export async function listReportsForUser(userId: string): Promise<Report[]> {
  const result = await ddb.send(new ScanCommand({ TableName: env.tables.reports }))
  return ((result.Items ?? []) as Record<string, unknown>[])
    .map((item: Record<string, unknown>) => item.report as EmergencyReport)
    .filter((report) => report.user.id === userId)
    .map(toSummary)
}

export async function getReport(id: string): Promise<EmergencyReport> {
  const result = await ddb.send(new GetCommand({ TableName: env.tables.reports, Key: { id } }))
  if (!result.Item) throw notFound(`Report ${id} not found`)
  return result.Item.report as EmergencyReport
}

function toSummary(report: EmergencyReport): Report {
  return {
    id: report.id,
    incidentId: report.incidentId,
    title: `${report.user.city} ${report.environment.outdoorTempC <= 2 ? 'cold-wave' : 'risk'} emergency brief`,
    summary: report.summary,
    status: EscalationStage.Level2Escalated,
    createdAt: report.generatedAt,
  }
}

/**
 * Generates the 1-page Emergency Context Brief for a Level 2 escalation:
 * exact GPS/address, medical conditions/meds, environmental readings, and
 * the full timeline of missed check-ins, then stores it in S3 for audit.
 */
export async function generateEmergencyReport(
  incident: Incident,
  user: User,
  environment: EnvironmentalReading,
  actionsTaken: string[],
): Promise<EmergencyReport> {
  const generatedAt = new Date().toISOString()
  const missingOrStale: string[] = []
  if (!environment.timestamp) missingOrStale.push('Environmental timestamp')
  if ((Date.now() - new Date(environment.timestamp).getTime()) / 60_000 > env.defaults.staleTelemetryMinutes) {
    missingOrStale.push('Environmental telemetry is stale')
  }
  if (environment.indoorDataSource === 'Simulated' || environment.observationKind === 'simulated') {
    missingOrStale.push('Indoor readings are simulated')
  }
  if (environment.coPpm === undefined || environment.coSensorStatus !== 'connected') {
    missingOrStale.push('Verified CO reading unavailable')
  }
  let checkIns = { sent: 0, responded: 0, missed: 0 }
  try {
    const latest = await latestCheckInForUser(user.id)
    checkIns = latest
      ? {
          sent: 1,
          responded: latest.status === 'responded' ? 1 : 0,
          missed: latest.status === 'responded' ? 0 : 1,
        }
      : { sent: 0, responded: 0, missed: 0 }
  } catch {
    missingOrStale.push('Check-in history unavailable')
  }

  const language = user.language
  const emergencyBrief: StructuredEmergencyBrief = {
    language,
    summary: language === 'hi'
      ? `${user.name} के लिए गंभीरता ${incident.severity} की घटना ${incident.id} चल रही है।`
      : `${user.name} has incident ${incident.id} at ${incident.severity} severity.`,
    incident: { id: incident.id, severity: incident.severity, level: incident.level, stage: incident.stage },
    environmental: {
      source: environment.dataSource,
      indoorTempC: environment.indoorTempC,
      coPpm: environment.coPpm,
      coSensorStatus: environment.coSensorStatus,
      outdoorTempC: environment.outdoorTempC,
      apparentTempC: environment.apparentTempC,
      aqi: environment.aqi,
      simulated: environment.indoorDataSource === 'Simulated' || environment.observationKind === 'simulated',
    },
    missingOrStale,
    location: user.location
      ? { lat: user.location.lat, lng: user.location.lng, address: user.location.address }
      : null,
    caregiverAcknowledgement: incident.acknowledgedAt ? 'acknowledged' : 'not_acknowledged',
    voiceTriageSummary: incident.timeline
      .filter((event) => event.type === 'triage')
      .map((event) => event.detail)
      .pop() ?? null,
    checkIns,
    actionsTaken,
    recommendedNextAction: incident.acknowledgedAt
      ? (language === 'hi' ? 'अनुमोदित उत्तरदाता प्रक्रिया जारी रखें।' : 'Continue the authorised responder workflow.')
      : (language === 'hi' ? 'देखभालकर्ता से तत्काल पुष्टि करें या आपातकालीन सहायता लें।' : 'Obtain immediate caregiver confirmation or follow emergency services guidance.'),
  }
  const report: EmergencyReport = {
    id: `report-${randomUUID()}`,
    incidentId: incident.id,
    summary: buildSummary(user, environment, incident),
    user,
    environment,
    medicalInfo: { conditions: user.medicalConditions, medications: user.medications },
    gps: user.location,
    timeline: incident.timeline,
    actionsTaken,
    generatedAt,
    emergencyBrief,
  }

  const key = `reports/${report.id}.json`
  await s3.send(
    new PutObjectCommand({
      Bucket: env.reportsBucket,
      Key: key,
      Body: JSON.stringify(report, null, 2),
      ContentType: 'application/json',
      ServerSideEncryption: 'AES256',
    }),
  )
  report.s3Url = `s3://${env.reportsBucket}/${key}`
  try {
    report.briefAccessUrl = await getSignedUrl(
      s3 as never,
      new GetObjectCommand({ Bucket: env.reportsBucket, Key: key }),
      { expiresIn: 900 },
    )
    report.briefAccessExpiresInSeconds = 900
  } catch {
    report.briefAccessUrl = undefined
  }

  await ddb.send(new PutCommand({ TableName: env.tables.reports, Item: { id: report.id, incidentId: incident.id, report } }))
  await auditTrail(incident, 'emergency_report_generated', { reportId: report.id, s3Url: report.s3Url })

  return report
}

function buildSummary(user: User, environment: EnvironmentalReading, incident: Incident): string {
  const hazards: string[] = []
  if (environment.outdoorTempC <= 2) hazards.push('cold-wave exposure')
  if (environment.visibilityM !== undefined && environment.visibilityM <= 1000) hazards.push('dense fog')
  if (environment.aqi >= 300) hazards.push('severe smog')
  if (environment.heaterStatus === 'faulty' || (environment.coPpm !== undefined && environment.coPpm >= 9)) hazards.push('indoor heater/CO hazard')
  const hazardText = hazards.length ? hazards.join(', ') : 'environmental danger'
  return `${hazardText} coincided with an unresolved vulnerability signal for ${user.name} (${user.age}, ${user.city}). Incident ${incident.id} escalated to level ${incident.level}.`
}

/** Append-only JSON audit record for every policy-guarded action taken,
 * written to both S3 (immutable trail) and DynamoDB (cheap per-incident
 * query via listAuditLogs). */
export async function auditTrail(incident: Incident, action: string, details: Record<string, unknown>): Promise<void> {
  const at = new Date().toISOString()
  const key = `audit/${incident.id}/${at}-${action}.json`
  await Promise.all([
    s3.send(
      new PutObjectCommand({
        Bucket: env.auditBucket,
        Key: key,
        Body: JSON.stringify({ incidentId: incident.id, action, at, details }, null, 2),
        ContentType: 'application/json',
        ServerSideEncryption: 'AES256',
      }),
    ),
    writeAuditLog({ incidentId: incident.id, at, action, details }),
  ])
}
