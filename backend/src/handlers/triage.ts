import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { badRequest, parseBody, Router } from '../shared/http'
import { triageReply } from '../services/triageService'
import type { TriageMessage } from '../models/types'

const router = new Router().add('POST', '/triage/message', (event) => {
  const body = parseBody<{ incidentId: string; message: TriageMessage }>(event)
  if (!body.incidentId || !body.message?.text) throw badRequest('incidentId and message.text are required')
  return triageReply(body.incidentId, body.message)
})

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
