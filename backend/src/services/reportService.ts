import { randomUUID } from 'node:crypto'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import { GetCommand, PutCommand, QueryCommand, ScanCommand } from '@aws-sdk/lib-dynamodb'
import { ddb } from '../shared/dynamoClient'
import { env } from '../shared/env'
import { notFound } from '../shared/http'
import { s3 } from '../shared/s3Client'
import { EscalationStage, type EmergencyReport, type EnvironmentalReading, type Incident, type Report, type User } from '../models/types'

export async function listReports(): Promise<Report[]> {
  const result = await ddb.send(new ScanCommand({ TableName: env.tables.reports }))
  return (result.Items ?? [])
    .map((item: Record<string, unknown>) => item.report as EmergencyReport)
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

  await ddb.send(new PutCommand({ TableName: env.tables.reports, Item: { id: report.id, incidentId: incident.id, report } }))
  await auditTrail(incident, 'emergency_report_generated', { reportId: report.id, s3Url: report.s3Url })

  return report
}

function buildSummary(user: User, environment: EnvironmentalReading, incident: Incident): string {
  const hazards: string[] = []
  if (environment.outdoorTempC <= 2) hazards.push('cold-wave exposure')
  if (environment.visibilityM !== undefined && environment.visibilityM <= 1000) hazards.push('dense fog')
  if (environment.aqi >= 300) hazards.push('severe smog')
  if (environment.heaterStatus === 'faulty' || environment.coPpm >= 9) hazards.push('indoor heater/CO hazard')
  const hazardText = hazards.length ? hazards.join(', ') : 'environmental danger'
  return `${hazardText} coincided with an unresolved vulnerability signal for ${user.name} (${user.age}, ${user.city}). Incident ${incident.id} escalated to level ${incident.level}.`
}

/** Append-only JSON audit record for every policy-guarded action taken. */
export async function auditTrail(incident: Incident, action: string, details: Record<string, unknown>): Promise<void> {
  const key = `audit/${incident.id}/${new Date().toISOString()}-${action}.json`
  await s3.send(
    new PutObjectCommand({
      Bucket: env.auditBucket,
      Key: key,
      Body: JSON.stringify({ incidentId: incident.id, action, at: new Date().toISOString(), details }, null, 2),
      ContentType: 'application/json',
      ServerSideEncryption: 'AES256',
    }),
  )
}
