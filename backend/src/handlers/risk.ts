import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { parseBody, Router } from '../shared/http'
import { computeRisk } from '../services/riskEngine'
import type { EnvironmentalReading, UserSignals } from '../models/types'

interface RiskAssessmentRequest {
  environment: EnvironmentalReading
  userId: string
  signals: UserSignals
}

const router = new Router().add('POST', '/risk/assessment', (event) => {
  const body = parseBody<RiskAssessmentRequest>(event)
  return Promise.resolve(computeRisk(body.environment, body.userId, body.signals))
})

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
