import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { badRequest, notFound, parseBody, Router } from '../shared/http'
import {
  generateKavachCareReport,
  getCareReport,
  getCareReportHistory,
  getLatestCareReport,
  runScheduledKavachCare,
  updateCareActionStatus,
} from '../services/kavachCareService'
import type { CareAction } from '../models/types'

interface JWTClaimsEvent extends APIGatewayProxyEventV2 {
  requestContext: APIGatewayProxyEventV2['requestContext'] & {
    authorizer?: { jwt?: { claims?: Record<string, unknown> } }
  }
}

function requireUserAccess(event: APIGatewayProxyEventV2, userId: string): void {
  if (process.env.LOCAL_MODE === 'true') return
  const claims = (event as JWTClaimsEvent).requestContext.authorizer?.jwt?.claims
  if (!claims) throw notFound('User report not found')
  const groups = String(claims['cognito:groups'] ?? '')
  const groupList = groups.split(',').map((value) => value.trim())
  if (groupList.includes('admin')) return
  if (groupList.includes('caregiver')) {
    const raw = claims['custom:linkedUserIds'] ?? claims.linkedUserIds
    const linked = typeof raw === 'string'
      ? raw.split(',').map((value) => value.trim())
      : Array.isArray(raw)
        ? raw.map((value) => String(value))
        : []
    if (linked.includes(userId)) return
  }
  const claimedUserId = claims['custom:userId'] ?? claims.sub
  if (String(claimedUserId) !== userId) throw notFound('User report not found')
}

const router = new Router()
  .add('POST', '/care/{userId}/generate', (event, params) => {
    requireUserAccess(event, params.userId)
    const body = parseBody<{ periodStart?: string; periodEnd?: string }>(event)
    if (body.periodStart || body.periodEnd) {
      if (!body.periodStart || !body.periodEnd) throw badRequest('periodStart and periodEnd must be provided together')
      if (Number.isNaN(new Date(body.periodStart).getTime()) || Number.isNaN(new Date(body.periodEnd).getTime())) {
        throw badRequest('periodStart and periodEnd must be valid timestamps')
      }
      return generateKavachCareReport(params.userId, {
        period: {
          periodStart: body.periodStart,
          periodEnd: body.periodEnd,
          timezone: 'UTC',
        },
      })
    }
    return generateKavachCareReport(params.userId)
  })
  .add('GET', '/care/{userId}/latest', (event, params) => {
    requireUserAccess(event, params.userId)
    return getLatestCareReport(params.userId)
  })
  .add('GET', '/care/{userId}/history', (event, params) => {
    requireUserAccess(event, params.userId)
    return getCareReportHistory(params.userId)
  })
  .add('GET', '/care/{userId}/reports/{id}', (event, params) => {
    requireUserAccess(event, params.userId)
    return getCareReport(params.id, params.userId)
  })
  .add('PUT', '/care/{userId}/reports/{id}/actions/{actionId}', (event, params) => {
    requireUserAccess(event, params.userId)
    const body = parseBody<{ status: CareAction['status'] }>(event)
    if (!body.status) throw badRequest('status is required')
    return updateCareActionStatus(params.id, params.actionId, body.status, params.userId)
  })

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  if (!event.requestContext || !event.requestContext.http) {
    return runScheduledKavachCare().then(() => ({ statusCode: 200, body: JSON.stringify({ scheduled: true }) }))
  }
  return router.dispatch(event)
}
