import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { parseBody, Router } from '../shared/http'
import { computeRisk } from '../services/riskEngine'
import type { EnvironmentalReading, UserSignals } from '../models/types'
import { requireJwt } from '../shared/http'

interface RiskAssessmentRequest {
  environment: EnvironmentalReading
  userId: string
  signals: UserSignals
  previousEnvironment?: EnvironmentalReading
}

const router = new Router().add('POST', '/risk/assessment', (event) => {
  requireJwt(event)
  const body = parseBody<RiskAssessmentRequest>(event)
  return Promise.resolve(computeRisk(
    body.environment,
    body.userId,
    body.signals,
    new Date().toISOString(),
    body.previousEnvironment,
  ))
})

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
