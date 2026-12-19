import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { parseBody, Router } from '../shared/http'
import { getMonitoringSettings, putMonitoringSettings } from '../services/settingsService'
import type { MonitoringSettings } from '../models/types'

const router = new Router()
  .add('GET', '/settings/{userId}/monitoring', (_event, params) => getMonitoringSettings(params.userId))
  .add('PUT', '/settings/{userId}/monitoring', (event, params) =>
    putMonitoringSettings(params.userId, parseBody<MonitoringSettings>(event)),
  )

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
