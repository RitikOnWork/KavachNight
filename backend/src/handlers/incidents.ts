import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { badRequest, parseBody, Router } from '../shared/http'
import { acknowledge, getIncident, listIncidents, listIncidentsForUser, markFalseAlarm, markResponderAccepted, markResponderLookup, openIncident, resolve, snooze } from '../services/incidentService'
import { requireJwt, requireUserAccess } from '../shared/http'
import { getLatestReading } from '../services/environmentService'
import { computeRisk } from '../services/riskEngine'
import { getUser } from '../services/userService'
import { getMonitoringSettings } from '../services/settingsService'
import { listAuditLogs } from '../services/auditLogService'

const router = new Router()
  .add('POST', '/incidents/{id}/responder/lookup', (event, params) =>
    getIncident(params.id).then((incident) => {
      requireUserAccess(event, incident.userId)
      return markResponderLookup(params.id)
    }),
  )
  .add('POST', '/incidents/{id}/responder/accept', (event, params) =>
    getIncident(params.id).then((incident) => {
      requireUserAccess(event, incident.userId)
      const body = parseBody<{ responderName: string }>(event)
      if (!body.responderName) throw badRequest('responderName is required')
      return markResponderAccepted(params.id, body.responderName)
    }),
  )
  .add('POST', '/incidents/manual-sos', async (event) => {
    const body = parseBody<{ userId: string }>(event)
    if (!body.userId) throw badRequest('userId is required')
    requireUserAccess(event, body.userId)
    const existing = await listIncidentsForUser(body.userId)
    const alreadyOpen = existing.find((incident) => incident.stage !== 'resolved' && incident.resolution === undefined)
    if (alreadyOpen) return alreadyOpen
    const [user, reading, monitoring] = await Promise.all([
      getUser(body.userId),
      getLatestReading(body.userId),
      getMonitoringSettings(body.userId),
    ])
    const environment = reading ?? {
      timestamp: new Date().toISOString(),
      outdoorTempC: 0,
      apparentTempC: 0,
      windKmh: 0,
      humidity: 0,
      aqi: 0,
      aqiCategory: 'unknown',
      pm25: 0,
      indoorTempC: 20,
      heaterStatus: 'off' as const,
      coPpm: undefined,
      coSensorStatus: 'unknown' as const,
      indoorDataSource: 'Unknown' as const,
      observationKind: 'observation' as const,
    }
    const assessment = computeRisk(environment, body.userId, {
      missedCheckIns: 0,
      heartRateAbnormal: false,
      gpsStalled: false,
      manualSos: true,
    })
    return openIncident(body.userId, assessment, user.lastCheckIn, monitoring.slaSeconds, true)
  })
  .add('GET', '/incidents', (event) => {
    const claims = requireJwt(event)
    const groups = String(claims['cognito:groups'] ?? '').split(',').map((value) => value.trim())
    if (groups.includes('admin') || groups.includes('caregiver')) return listIncidents()
    const userId = claims['custom:userId'] ?? claims.sub
    return listIncidentsForUser(String(userId))
  })
  .add('GET', '/incidents/{id}/audit', async (event, params) => {
    const incident = await getIncident(params.id)
    requireUserAccess(event, incident.userId)
    return listAuditLogs(params.id)
  })
  .add('GET', '/incidents/{id}', async (event, params) => {
    requireJwt(event)
    const incident = await getIncident(params.id)
    requireUserAccess(event, incident.userId)
    return incident
  })
  .add('POST', '/incidents/{id}/acknowledge', (event, params) => {
    return getIncident(params.id).then((incident) => {
      requireUserAccess(event, incident.userId)
      const body = parseBody<{ acknowledgedBy: string }>(event)
      if (!body.acknowledgedBy) throw badRequest('acknowledgedBy is required')
      return acknowledge(params.id, body.acknowledgedBy)
    })
  })
  .add('POST', '/incidents/{id}/false-alarm', (event, params) => {
    return getIncident(params.id).then((incident) => {
      requireUserAccess(event, incident.userId)
      const body = parseBody<{ reason?: string }>(event)
      return markFalseAlarm(params.id, body.reason)
    })
  })
  .add('POST', '/incidents/{id}/snooze', (event, params) => {
    return getIncident(params.id).then((incident) => {
      requireUserAccess(event, incident.userId)
      const body = parseBody<{ minutes: number }>(event)
      return snooze(params.id, body.minutes)
    })
  })
  .add('POST', '/incidents/{id}/resolve', (event, params) => {
    return getIncident(params.id).then((incident) => {
      requireUserAccess(event, incident.userId)
      const body = parseBody<{ resolution: 'resolved' | 'false_alarm' | 'snoozed' }>(event)
      if (!body.resolution) throw badRequest('resolution is required')
      return resolve(params.id, body.resolution)
    })
  })

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
