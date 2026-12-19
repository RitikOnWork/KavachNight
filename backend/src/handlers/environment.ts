import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { Router } from '../shared/http'
import { getAlerts, getHistory } from '../services/environmentService'

const router = new Router()
  .add('GET', '/environment/alerts', () => getAlerts())
  .add('GET', '/environment/{userId}', (_event, params) => getHistory(params.userId))

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
