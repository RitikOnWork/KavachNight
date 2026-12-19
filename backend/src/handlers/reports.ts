import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { Router } from '../shared/http'
import { getReport, listReports } from '../services/reportService'

const router = new Router()
  .add('GET', '/reports', () => listReports())
  .add('GET', '/reports/{id}', (_event, params) => getReport(params.id))

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
