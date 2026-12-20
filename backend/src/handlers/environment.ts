import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { badRequest, parseBody, requireJwt, Router } from '../shared/http'
import {
  getAlerts,
  getAnomalies,
  getHistory,
  getLatestReading,
  refreshOutdoorReading,
  submitIndoorTelemetry,
  type IndoorTelemetryInput,
} from '../services/environmentService'
import { computeRisk } from '../services/riskEngine'
import { requireUserAccess } from '../shared/http'
import type { UserSignals } from '../models/types'

const router = new Router()
  .add('GET', '/environment/alerts', (event) => { requireJwt(event); return getAlerts() })
  .add('GET', '/environment/{userId}/current', async (event, params) => {
    requireUserAccess(event, params.userId)
    return (await getLatestReading(params.userId)) ?? { available: false }
  })
  .add('GET', '/environment/{userId}/outdoor', (event, params) => {
    requireUserAccess(event, params.userId)
    return refreshOutdoorReading(params.userId)
  })
  .add('GET', '/environment/{userId}/anomalies', (event, params) => {
    requireUserAccess(event, params.userId)
    return getAnomalies(params.userId)
  })
  .add('GET', '/environment/{userId}/risk', async (event, params) => {
    requireUserAccess(event, params.userId)
    const reading = await getLatestReading(params.userId)
    if (!reading) return { available: false, assessment: null, anomalies: [] }
    const history = await getHistory(params.userId, 24)
    const previous = history.find((item) => item.timestamp !== reading.timestamp)
    const signals: UserSignals = {
      missedCheckIns: 0,
      heartRateAbnormal: false,
      gpsStalled: false,
    }
    const assessment = computeRisk(reading, params.userId, signals, new Date().toISOString(), previous)
    return { available: true, reading, assessment, anomalies: assessment.anomalies ?? [] }
  })
  .add('POST', '/environment/{userId}/telemetry', (event, params) => {
    requireUserAccess(event, params.userId)
    const body = parseBody<IndoorTelemetryInput>(event)
    if (!body || typeof body.indoorTempC !== 'number') throw badRequest('indoorTempC is required')
    if (!body.heaterStatus) throw badRequest('heaterStatus is required')
    return submitIndoorTelemetry(params.userId, body)
  })
  .add('GET', '/environment/{userId}', (event, params) => {
    requireUserAccess(event, params.userId)
    return getHistory(params.userId)
  })

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
