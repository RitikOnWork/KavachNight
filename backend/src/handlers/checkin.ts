import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { badRequest, parseBody, Router } from '../shared/http'
import { sendCheckIn } from '../services/checkinService'
import type { CheckInRequest } from '../models/types'
import { requireUserAccess } from '../shared/http'

const router = new Router().add('POST', '/checkin', (event) => {
  const body = parseBody<CheckInRequest>(event)
  if (!body.userId || !body.channel || !body.language) {
    throw badRequest('userId, channel and language are required')
  }
  requireUserAccess(event, body.userId)
  return sendCheckIn(body)
})

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
