import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { Router } from '../shared/http'
import { getDashboardMetrics } from '../services/dashboardService'
import { requireCaregiverOrAdmin } from '../shared/http'

const router = new Router().add('GET', '/dashboard/metrics', (event) => {
  requireCaregiverOrAdmin(event)
  return getDashboardMetrics()
})

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
