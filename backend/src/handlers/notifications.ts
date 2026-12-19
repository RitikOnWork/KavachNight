import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { parseBody, Router } from '../shared/http'
import { getNotificationPreferences, putNotificationPreferences } from '../services/settingsService'
import type { NotificationPreferences } from '../models/types'

const router = new Router()
  .add('GET', '/notifications/{userId}/preferences', (_event, params) => getNotificationPreferences(params.userId))
  .add('PUT', '/notifications/{userId}/preferences', (event, params) =>
    putNotificationPreferences(params.userId, parseBody<NotificationPreferences>(event)),
  )

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
