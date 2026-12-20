import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { badRequest, notFound, Router } from '../shared/http'
import { generatePreArrivalBrief, listClinics, nearestClinics } from '../services/routeService'
import { getLatestReading } from '../services/environmentService'
import { getUser } from '../services/userService'

const router = new Router()
  .add('GET', '/route/clinics', () => listClinics())
  .add('GET', '/route/nearest', async (event) => {
    const lat = Number(event.queryStringParameters?.lat)
    const lng = Number(event.queryStringParameters?.lng)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw badRequest('lat and lng query params are required')
    const userId = event.queryStringParameters?.userId
    const environment = userId ? await getLatestReading(userId) : undefined
    return nearestClinics({ lat, lng }, environment)
  })
  .add('POST', '/route/incidents/{incidentId}/brief', async (_event, params) => {
    const userId = _event.queryStringParameters?.userId
    if (!userId) throw badRequest('userId query param is required')
    const [user, environment] = await Promise.all([getUser(userId), getLatestReading(userId)])
    const brief = await generatePreArrivalBrief(params.incidentId, user, environment)
    if (!brief) throw notFound('No clinics are configured to generate a pre-arrival brief')
    return brief
  })

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
