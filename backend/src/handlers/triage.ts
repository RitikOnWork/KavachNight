import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { badRequest, parseBody, Router } from '../shared/http'
import { triageReply } from '../services/triageService'
import type { TriageMessage } from '../models/types'
import { requireJwt, requireUserAccess } from '../shared/http'
import { getIncident } from '../services/incidentService'

const router = new Router().add('POST', '/triage/message', (event) => {
  requireJwt(event)
  const body = parseBody<{ incidentId: string; message: TriageMessage }>(event)
  if (!body.incidentId || !body.message?.text) throw badRequest('incidentId and message.text are required')
  return getIncident(body.incidentId).then((incident) => {
    requireUserAccess(event, incident.userId)
    return triageReply(body.incidentId, body.message)
  })
})

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
