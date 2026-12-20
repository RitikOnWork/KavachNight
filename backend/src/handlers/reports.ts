import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { Router } from '../shared/http'
import { getReport, listReports, listReportsForUser } from '../services/reportService'
import { requireJwt, requireUserAccess } from '../shared/http'

const router = new Router()
  .add('GET', '/reports', (event) => {
    const claims = requireJwt(event)
    const groups = String(claims['cognito:groups'] ?? '').split(',').map((value) => value.trim())
    if (groups.includes('admin') || groups.includes('caregiver')) return listReports()
    const userId = claims['custom:userId'] ?? claims.sub
    return listReportsForUser(String(userId))
  })
  .add('GET', '/reports/{id}', async (event, params) => {
    requireJwt(event)
    const report = await getReport(params.id)
    requireUserAccess(event, report.user.id)
    return report
  })

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
