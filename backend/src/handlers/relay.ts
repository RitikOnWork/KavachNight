import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { badRequest, parseBody, Router } from '../shared/http'
import {
  acknowledgeDispatch,
  dispatchesForIncident,
  findNearbyResponders,
  listResponders,
  verifyResponderOtp,
} from '../services/relayService'

const router = new Router()
  .add('GET', '/relay/responders', () => listResponders())
  .add('GET', '/relay/nearby', (event) => {
    const lat = Number(event.queryStringParameters?.lat)
    const lng = Number(event.queryStringParameters?.lng)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw badRequest('lat and lng query params are required')
    return findNearbyResponders({ lat, lng })
  })
  .add('GET', '/relay/incidents/{incidentId}/dispatches', (_event, params) => dispatchesForIncident(params.incidentId))
  .add('POST', '/relay/dispatches/{id}/verify', (event, params) => {
    const body = parseBody<{ otp: string }>(event)
    if (!body.otp) throw badRequest('otp is required')
    return verifyResponderOtp(params.id, body.otp)
  })
  .add('POST', '/relay/dispatches/{id}/acknowledge', (_event, params) => acknowledgeDispatch(params.id))

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
