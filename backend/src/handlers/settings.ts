import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { parseBody, Router } from '../shared/http'
import { getMonitoringSettings, putMonitoringSettings } from '../services/settingsService'
import type { MonitoringSettings } from '../models/types'
import { requireUserAccess } from '../shared/http'

const router = new Router()
  .add('GET', '/settings/{userId}/monitoring', (event, params) => {
    requireUserAccess(event, params.userId)
    return getMonitoringSettings(params.userId)
  })
  .add('PUT', '/settings/{userId}/monitoring', (event, params) => {
    requireUserAccess(event, params.userId)
    return putMonitoringSettings(params.userId, parseBody<MonitoringSettings>(event))
  })

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
