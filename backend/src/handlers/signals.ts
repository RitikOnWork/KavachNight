import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { badRequest, parseBody, Router } from '../shared/http'
import { recordSignal } from '../services/signalService'
import type { SignalEvent } from '../models/types'

/**
 * Telemetry ingestion for wearables/phones (heart rate, GPS, manual SOS).
 * Not part of the original frontend API_CONTRACT.md (that contract has no
 * device-ingestion surface), but required for the watchdog's vulnerability
 * signal to come from real devices instead of being inferred.
 */
const router = new Router().add('POST', '/signals', (event) => {
  const body = parseBody<SignalEvent>(event)
  if (!body.userId || !body.type) throw badRequest('userId and type are required')
  return recordSignal({ ...body, at: body.at ?? new Date().toISOString() })
})

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
