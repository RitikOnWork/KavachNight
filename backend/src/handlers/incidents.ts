import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { badRequest, parseBody, Router } from '../shared/http'
import { acknowledge, getIncident, listIncidents, markFalseAlarm, resolve, snooze } from '../services/incidentService'

const router = new Router()
  .add('GET', '/incidents', () => listIncidents())
  .add('GET', '/incidents/{id}', (_event, params) => getIncident(params.id))
  .add('POST', '/incidents/{id}/acknowledge', (event, params) => {
    const body = parseBody<{ acknowledgedBy: string }>(event)
    if (!body.acknowledgedBy) throw badRequest('acknowledgedBy is required')
    return acknowledge(params.id, body.acknowledgedBy)
  })
  .add('POST', '/incidents/{id}/false-alarm', (event, params) => {
    const body = parseBody<{ reason?: string }>(event)
    return markFalseAlarm(params.id, body.reason)
  })
  .add('POST', '/incidents/{id}/snooze', (event, params) => {
    const body = parseBody<{ minutes: number }>(event)
    return snooze(params.id, body.minutes)
  })
  .add('POST', '/incidents/{id}/resolve', (event, params) => {
    const body = parseBody<{ resolution: 'resolved' | 'false_alarm' | 'snoozed' }>(event)
    if (!body.resolution) throw badRequest('resolution is required')
    return resolve(params.id, body.resolution)
  })

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
