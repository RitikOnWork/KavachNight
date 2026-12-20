import { randomUUID } from 'node:crypto'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import { GetCommand, PutCommand, QueryCommand, ScanCommand } from '@aws-sdk/lib-dynamodb'
import { ddb } from '../shared/dynamoClient'
import { env } from '../shared/env'
import { s3 } from '../shared/s3Client'
import { badRequest, notFound } from '../shared/http'
import { getUser, listUsers } from './userService'
import { getMonitoringSettings } from './settingsService'
import { runStrandsCareRecommendations } from '../ai/strandsTriage'
import type {
  CareAction,
  CheckInResponse,
  EnvironmentalReading,
  Incident,
  KavachCareReport,
  MonitoringSettings,
  TriageMessage,
  User,
} from '../models/types'

export interface AuditPeriod {
  periodStart: string
  periodEnd: string
  timezone: string
}

function auditId(userId: string, periodStart: string): string {
  return `care-${userId}-${periodStart}`
}

export function resolveAuditPeriod(
  at = new Date(),
  timezone = env.defaults.morningAuditTimezone,
  hours = env.defaults.morningAuditHours,
): AuditPeriod {
  const periodEnd = at.toISOString()
  return {
    periodStart: new Date(at.getTime() - hours * 60 * 60 * 1000).toISOString(),
    periodEnd,
    timezone,
  }
}

export function localClockParts(date: Date, timezone: string): { time: string; date: string } {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date)
    const value = Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]))
    return { time: `${value.hour}:${value.minute}`, date: `${value.year}-${value.month}-${value.day}` }
  } catch {
    throw badRequest(`Invalid timezone: ${timezone}`)
  }
}

export function isMorningAuditDue(
  at: Date,
  settings: MonitoringSettings,
): boolean {
  const timezone = settings.timezone || env.defaults.morningAuditTimezone
  const clock = localClockParts(at, timezone)
  const requested = settings.morningAuditTime || env.defaults.morningAuditTime
  return clock.time === requested
}

async function getEnvironmentalData(userId: string, period: AuditPeriod): Promise<EnvironmentalReading[]> {
  const result = await ddb.send(new QueryCommand({
    TableName: env.tables.environmentalReadings,
    KeyConditionExpression: 'userId = :userId',
    ExpressionAttributeValues: { ':userId': userId },
    ScanIndexForward: true,
  }))
  return ((result.Items ?? []) as Record<string, unknown>[])
    .map((item: Record<string, unknown>) => {
      const { userId: _userId, ...reading } = item
      return reading as unknown as EnvironmentalReading
    })
    .filter((reading) => {
      const timestamp = new Date(reading.timestamp).getTime()
      return timestamp >= new Date(period.periodStart).getTime()
        && timestamp <= new Date(period.periodEnd).getTime()
    })
}

async function getCheckInsData(userId: string, period: AuditPeriod): Promise<CheckInResponse[]> {
  const result = await ddb.send(new QueryCommand({
    TableName: env.tables.checkIns,
    IndexName: 'byUser',
    KeyConditionExpression: 'userId = :userId',
    ExpressionAttributeValues: { ':userId': userId },
    ScanIndexForward: true,
  }))
  return ((result.Items ?? []) as Record<string, unknown>[]).filter((item) => {
    const sentAt = new Date(String(item.sentAt)).getTime()
    return sentAt >= new Date(period.periodStart).getTime()
      && sentAt <= new Date(period.periodEnd).getTime()
  }) as unknown as CheckInResponse[]
}

async function getIncidentsData(userId: string, period: AuditPeriod): Promise<Incident[]> {
  const result = await ddb.send(new QueryCommand({
    TableName: env.tables.incidents,
    IndexName: 'byUser',
    KeyConditionExpression: 'userId = :userId',
    ExpressionAttributeValues: { ':userId': userId },
    ScanIndexForward: true,
  }))
  return ((result.Items ?? []) as Record<string, unknown>[]).filter((item) => {
    const startedAt = new Date(String(item.startedAt)).getTime()
    return startedAt >= new Date(period.periodStart).getTime()
      && startedAt <= new Date(period.periodEnd).getTime()
  }) as unknown as Incident[]
}

async function getTriageData(incidents: Incident[]): Promise<TriageMessage[]> {
  const results = await Promise.all(incidents.map(async (incident) => {
    const result = await ddb.send(new QueryCommand({
      TableName: env.tables.triageMessages,
      KeyConditionExpression: 'incidentId = :incidentId',
      ExpressionAttributeValues: { ':incidentId': incident.id },
      ScanIndexForward: true,
    }))
    return ((result.Items ?? []) as Record<string, unknown>[]).map((item: Record<string, unknown>) => {
      const { incidentId: _incidentId, ...message } = item
      return message as unknown as TriageMessage
    })
  }))
  return results.flat()
}

async function getSensorAnomalies(userId: string): Promise<Record<string, unknown>[]> {
  const result = await ddb.send(new ScanCommand({ TableName: env.tables.environmentalAlerts }))
  return ((result.Items ?? []) as Record<string, unknown>[]).filter((item) => item.userId === userId)
}

function previousRecommendations(): Promise<KavachCareReport[]> {
  return Promise.resolve([])
}

export function validateCareReport(report: KavachCareReport): KavachCareReport {
  if (!report.userId || !report.periodStart || !report.periodEnd) {
    throw badRequest('Care report is missing required audit period or user')
  }
  if (!Array.isArray(report.recommendedActions) || !Array.isArray(report.dataQuality.warnings)) {
    throw badRequest('Malformed care report structure')
  }
  return report
}

function makeActions(
  reportContext: {
    readings: EnvironmentalReading[]
    checkIns: CheckInResponse[]
    incidents: Incident[]
    anomalies: Record<string, unknown>[]
  },
  language: 'en' | 'hi',
): CareAction[] {
  const actions: CareAction[] = []
  const add = (title: string, detail: string, priority: CareAction['priority'], sourceEvents: string[]) => {
    actions.push({
      id: `action-${randomUUID()}`,
      title,
      detail,
      priority,
      status: 'pending',
      sourceEvents,
    })
  }
  const failedCheckIns = reportContext.checkIns.filter((checkIn) => checkIn.status !== 'responded')
  if (failedCheckIns.length >= 2) {
    add(
      language === 'hi' ? 'चेक-इन अनुवर्ती जांचें' : 'Follow up on repeated missed check-ins',
      language === 'hi'
        ? 'दो या अधिक चेक-इन का कोई जवाब नहीं मिला। रात की जांच व्यवस्था की समीक्षा करें।'
        : 'Two or more check-ins received no response. Review the overnight check-in schedule.',
      'high',
      failedCheckIns.map((item) => item.id),
    )
  }
  const disconnected = reportContext.anomalies.filter((item) =>
    item.anomalyType === 'sensor-disconnected' || item.type === 'sensor-disconnected')
  if (disconnected.length || reportContext.readings.some((item) => item.sensorConnected === false)) {
    add(
      language === 'hi' ? 'सेंसर कनेक्टिविटी जांचें' : 'Inspect sensor connectivity',
      language === 'hi'
        ? 'रिपोर्ट अवधि में एक या अधिक सेंसर डिस्कनेक्ट हुए। कनेक्शन और पावर की जांच करें।'
        : 'One or more sensors were disconnected during the audit period. Inspect power and connectivity.',
      'high',
      disconnected.map((item) => String(item.id)),
    )
  }
  if (reportContext.readings.some((item) => item.heaterStatus === 'faulty')) {
    add(
      language === 'hi' ? 'हीटर कार्यप्रणाली जांचें' : 'Verify heater functionality',
      language === 'hi'
        ? 'हीटर ने दोष बताया। सुरक्षित रूप से हीटर स्थिति और कमरे का तापमान जांचें।'
        : 'The heater reported a fault. Safely verify heater operation and room temperature.',
      'high',
      ['heater-status'],
    )
  }
  const unresolved = reportContext.incidents.filter((incident) =>
    incident.stage !== 'resolved' && incident.resolution !== 'resolved')
  if (unresolved.length) {
    add(
      language === 'hi' ? 'अनसुलझी आपात स्थिति की समीक्षा करें' : 'Review unresolved emergency incidents',
      language === 'hi'
        ? 'ऑडिट अवधि में एक आपात घटना अनसुलझी है। उसे और देखभालकर्ता प्रतिक्रिया की समीक्षा करें।'
        : 'An emergency incident remains unresolved. Review its status and caregiver response.',
      'high',
      unresolved.map((item) => item.id),
    )
  }
  if (!actions.length) {
    add(
      language === 'hi' ? 'नियमित रात्रि जांच जारी रखें' : 'Continue routine overnight monitoring',
      language === 'hi'
        ? 'ऑडिट डेटा में कोई अनसुलझी हाई-प्राथमिकता चिंता नहीं मिली। निर्धारित निगरानी जारी रखें।'
        : 'No unresolved high-priority concern was found in the retrieved audit data. Continue the existing monitoring schedule.',
      'low',
      [],
    )
  }
  return actions
}

export async function generateKavachCareReport(
  userId: string,
  options: { period?: AuditPeriod; periodEnd?: string; allowExisting?: boolean } = {},
): Promise<KavachCareReport> {
  const user = await getUser(userId)
  const settings = await getMonitoringSettings(userId)
  const timezone = options.period?.timezone || settings.timezone || env.defaults.morningAuditTimezone
  const periodEnd = options.period?.periodEnd
    ? new Date(options.period.periodEnd)
    : options.periodEnd
      ? new Date(options.periodEnd)
      : new Date()
  if (Number.isNaN(periodEnd.getTime())) throw badRequest('periodEnd must be a valid timestamp')
  const period = options.period ?? resolveAuditPeriod(periodEnd, timezone, env.defaults.morningAuditHours)
  const id = auditId(userId, period.periodStart)

  if (options.allowExisting !== false) {
    const existing = await ddb.send(new GetCommand({
      TableName: env.tables.careReports,
      Key: { id },
    }))
    if (existing.Item) return validateCareReport(existing.Item.report as KavachCareReport)
  }

  const warnings: string[] = []
  let partialDataFailure = false
  const settled = await Promise.allSettled([
    getEnvironmentalData(userId, period),
    getCheckInsData(userId, period),
    getIncidentsData(userId, period),
  ])
  settled.forEach((result, index) => {
    if (result.status === 'rejected') {
      partialDataFailure = true
      warnings.push(['Environmental retrieval', 'Check-in retrieval', 'Incident retrieval'][index] + ' was unavailable')
    }
  })
  const readings = settled[0].status === 'fulfilled' ? settled[0].value : []
  const checkIns = settled[1].status === 'fulfilled' ? settled[1].value : []
  const incidents = settled[2].status === 'fulfilled' ? settled[2].value : []

  let triage: TriageMessage[] = []
  let anomalies: Record<string, unknown>[] = []
  try {
    triage = await getTriageData(incidents)
  } catch {
    partialDataFailure = true
    warnings.push('Voice or text triage retrieval was unavailable')
  }
  try {
    anomalies = await getSensorAnomalies(userId)
  } catch {
    partialDataFailure = true
    warnings.push('Sensor anomaly retrieval was unavailable')
  }

  if (!readings.length) warnings.push('No environmental readings were retrieved for the audit period')

  const realReadings = readings.filter((reading) =>
    reading.indoorDataSource !== 'Simulated' && reading.observationKind !== 'simulated')
  const simulatedReadings = readings.filter((reading) =>
    reading.indoorDataSource === 'Simulated' || reading.observationKind === 'simulated')
  const missed = checkIns.filter((checkIn) => checkIn.status !== 'responded')
  const responded = checkIns.filter((checkIn) => checkIn.status === 'responded')
  const unresolved = incidents.filter((incident) =>
    incident.stage !== 'resolved' && incident.resolution !== 'resolved')
  const acknowledged = incidents.filter((incident) => incident.acknowledgedAt)
  const acknowledgementMinutes = acknowledged
    .map((incident) => incident.acknowledgedAt
      ? (new Date(incident.acknowledgedAt).getTime() - new Date(incident.startedAt).getTime()) / 60_000
      : undefined)
    .filter((value): value is number => value !== undefined)
  const indoorTemps = readings.map((reading) => reading.indoorTempC).filter(Number.isFinite)
  const outdoorTemps = readings.map((reading) => reading.outdoorTempC).filter(Number.isFinite)
  const aqis = readings.map((reading) => reading.aqi).filter(Number.isFinite)
  const language = user.language

  const anomalyDetails = anomalies
    .filter((item) => {
      const timestamp = item.detectionTimestamp ?? item.startedAt
      return typeof timestamp === 'string'
        && new Date(timestamp).getTime() >= new Date(period.periodStart).getTime()
        && new Date(timestamp).getTime() <= new Date(period.periodEnd).getTime()
    })
    .map((item) => ({
      type: String(item.anomalyType ?? item.type ?? 'unknown'),
      confirmation: (item.confirmed as KavachCareReport['environmental']['anomalies'][number]['confirmation'])
        ?? 'suspected',
      detail: String(item.explanation ?? item.description ?? 'Environmental anomaly recorded'),
    }))

  const disconnected = readings.filter((reading) =>
    reading.sensorConnected === false || reading.coSensorStatus === 'disconnected').length
  const stale = readings.filter((reading) => reading.stale).length
  const actions = makeActions({ readings, checkIns, incidents, anomalies }, language)
  let overallStatus: KavachCareReport['overallStatus'] = 'stable'
  if (unresolved.length || (missed.length >= 2) || anomalies.some((item) => item.severity === 'critical')) {
    overallStatus = 'critical'
  } else if (anomalyDetails.length || missed.length || disconnected || stale) {
    overallStatus = 'attention'
  }

  const summary = language === 'hi'
    ? `${user.name} के लिए रात का ऑडिट ${period.periodStart} से ${period.periodEnd} तक पूरा हुआ। ${incidents.length} घटनाएं, ${missed.length} अनुत्तरित चेक-इन और ${anomalyDetails.length} पर्यावरणीय असामान्यताएं दर्ज हैं।`
    : `Overnight audit for ${user.name} covers ${period.periodStart} through ${period.periodEnd}. Retrieved data shows ${incidents.length} incidents, ${missed.length} unanswered check-ins, and ${anomalyDetails.length} environmental anomalies.`

  const report: KavachCareReport = validateCareReport({
    id,
    userId,
    periodStart: period.periodStart,
    periodEnd: period.periodEnd,
    generatedAt: new Date().toISOString(),
    timezone,
    language,
    summary,
    overallStatus,
    environmental: {
      readingCount: readings.length,
      realReadingCount: realReadings.length,
      simulatedReadingCount: simulatedReadings.length,
      missingReadingWarning: readings.length === 0,
      minIndoorTempC: indoorTemps.length ? Math.min(...indoorTemps) : undefined,
      maxIndoorTempC: indoorTemps.length ? Math.max(...indoorTemps) : undefined,
      minOutdoorTempC: outdoorTemps.length ? Math.min(...outdoorTemps) : undefined,
      maxAqi: aqis.length ? Math.max(...aqis) : undefined,
      anomalies: anomalyDetails,
    },
    checkIns: {
      sent: checkIns.length,
      responded: responded.length,
      missed: missed.length,
      successfulSafe: responded.filter((item) => item.response === 'safe').length,
      helpResponses: responded.filter((item) => item.response === 'help').length,
    },
    incidents: {
      total: incidents.length,
      unresolved: unresolved.length,
      acknowledged: acknowledged.length,
      averageAcknowledgementMinutes: acknowledgementMinutes.length
        ? acknowledgementMinutes.reduce((sum, value) => sum + value, 0) / acknowledgementMinutes.length
        : undefined,
      timeline: incidents.map((incident) => ({
        incidentId: incident.id,
        startedAt: incident.startedAt,
        stage: incident.stage,
        resolution: incident.resolution,
        detail: incident.timeline.length
          ? incident.timeline.map((event) => event.title).join('; ')
          : 'Incident timeline had no retrieved events',
      })),
    },
    voiceTriage: {
      interactions: triage.length,
      helpRequested: triage.filter((message) => /help|madad|मदद|sos/i.test(message.text)).length,
    },
    sensorHealth: {
      disconnected,
      stale,
      missingTelemetry: readings.length === 0,
    },
    unresolvedConcerns: unresolved.map((incident) => `Incident ${incident.id} remains ${incident.stage}`),
    recommendedActions: actions,
    dataQuality: { warnings, partialDataFailure },
    aiGenerated: false,
  })

  if (process.env.LOCAL_MODE !== 'true') {
    try {
      const careAi = await runStrandsCareRecommendations({
        userId,
        language,
        factualReport: report as unknown as Record<string, unknown>,
      })
      // Keep the human-readable summary deterministic; AI may only prioritise
      // recommendations that correspond to already-generated source actions.
      const aiPriorities = new Map(careAi.actions.map((action) => [action.title.toLowerCase(), action.priority]))
      report.recommendedActions = report.recommendedActions.map((action) => ({
        ...action,
        priority: aiPriorities.get(action.title.toLowerCase()) ?? action.priority,
      }))
      report.aiGenerated = true
    } catch (error) {
      report.aiGenerated = false
      report.dataQuality.warnings.push('AI caregiver recommendation unavailable; deterministic report retained')
      report.dataQuality.partialDataFailure = true
      console.error(JSON.stringify({
        event: 'kavachcare.strands.fallback',
        errorName: error instanceof Error ? error.name : 'UnknownError',
      }))
    }
  }

  await ddb.send(new PutCommand({
    TableName: env.tables.careReports,
    Item: { id, userId, periodStart: period.periodStart, periodEnd: period.periodEnd, report },
  }))

  const key = `care-reports/${userId}/${id}.json`
  try {
    await s3.send(new PutObjectCommand({
      Bucket: env.reportsBucket,
      Key: key,
      Body: JSON.stringify(report, null, 2),
      ContentType: 'application/json',
      ServerSideEncryption: 'AES256',
    }))
    report.s3Url = `s3://${env.reportsBucket}/${key}`
  } catch {
    partialDataFailure = true
    warnings.push('Larger report document storage was unavailable')
    report.dataQuality.warnings.push('Larger report document storage was unavailable')
    report.dataQuality.partialDataFailure = true
  }
  await ddb.send(new PutCommand({
    TableName: env.tables.careReports,
    Item: { id, userId, periodStart: period.periodStart, periodEnd: period.periodEnd, report },
  }))
  return report
}

export async function getLatestCareReport(userId: string): Promise<KavachCareReport> {
  const result = await ddb.send(new ScanCommand({ TableName: env.tables.careReports }))
  const reports = ((result.Items ?? []) as Record<string, unknown>[])
    .filter((item) => item.userId === userId)
    .map((item) => item.report as KavachCareReport)
    .sort((a: KavachCareReport, b: KavachCareReport) => b.generatedAt.localeCompare(a.generatedAt))
  if (!reports[0]) throw notFound(`No KavachCare report found for ${userId}`)
  return reports[0]
}

export async function getCareReport(id: string, userId?: string): Promise<KavachCareReport> {
  const result = await ddb.send(new GetCommand({
    TableName: env.tables.careReports,
    Key: { id },
  }))
  if (!result.Item) throw notFound(`KavachCare report ${id} not found`)
  const report = result.Item.report as KavachCareReport
  if (userId && report.userId !== userId) throw notFound('KavachCare report not found')
  return report
}

export async function getCareReportHistory(userId: string): Promise<KavachCareReport[]> {
  const result = await ddb.send(new ScanCommand({ TableName: env.tables.careReports }))
  return ((result.Items ?? []) as Record<string, unknown>[])
    .filter((item) => item.userId === userId)
    .map((item) => item.report as KavachCareReport)
    .sort((a: KavachCareReport, b: KavachCareReport) => b.generatedAt.localeCompare(a.generatedAt))
}

export async function updateCareActionStatus(
  id: string,
  actionId: string,
  status: CareAction['status'],
  userId?: string,
): Promise<KavachCareReport> {
  if (!['pending', 'completed', 'dismissed'].includes(status)) {
    throw badRequest('status must be pending, completed, or dismissed')
  }
  const report = await getCareReport(id, userId)
  const action = report.recommendedActions.find((item) => item.id === actionId)
  if (!action) throw notFound(`Care action ${actionId} not found`)
  action.status = status
  await ddb.send(new PutCommand({
    TableName: env.tables.careReports,
    Item: { id, userId: report.userId, periodStart: report.periodStart, periodEnd: report.periodEnd, report },
  }))
  return report
}

export async function runScheduledKavachCare(at: Date = new Date()): Promise<KavachCareReport[]> {
  const reports: KavachCareReport[] = []
  const users = await listUsers()
  for (const user of users) {
    const settings = await getMonitoringSettings(user.id)
    const timezone = settings.timezone || env.defaults.morningAuditTimezone
    if (!isMorningAuditDue(at, settings)) continue
    try {
      reports.push(await generateKavachCareReport(user.id, {
        period: resolveAuditPeriod(at, timezone, env.defaults.morningAuditHours),
      }))
    } catch (error) {
      console.error(JSON.stringify({
        event: 'kavachcare.scheduled.partial_failure',
        userId: user.id,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      }))
    }
  }
  return reports
}
