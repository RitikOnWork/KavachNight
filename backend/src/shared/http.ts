import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import type { ApiError } from '../models/types'

const CORS_HEADERS = {
  'content-type': 'application/json',
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type,authorization',
  'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
}

export class HttpError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public details?: Record<string, unknown>,
  ) {
    super(message)
  }
}

export const badRequest = (message: string, details?: Record<string, unknown>) =>
  new HttpError(400, 'VALIDATION_ERROR', message, details)

export const notFound = (message: string) => new HttpError(404, 'NOT_FOUND', message)

export const unauthorized = (message = 'Missing or invalid credentials') => new HttpError(401, 'UNAUTHORIZED', message)

export type JwtClaimsEvent = APIGatewayProxyEventV2 & {
  requestContext: APIGatewayProxyEventV2['requestContext'] & {
    authorizer?: { jwt?: { claims?: Record<string, unknown> } }
  }
}

export function jwtClaims(event: APIGatewayProxyEventV2): Record<string, unknown> | undefined {
  return (event as JwtClaimsEvent).requestContext.authorizer?.jwt?.claims
}

export function authenticatedUserId(event: APIGatewayProxyEventV2): string | undefined {
  if (process.env.LOCAL_MODE === 'true') return undefined
  const claims = jwtClaims(event)
  const value = claims?.['custom:userId'] ?? claims?.sub
  return typeof value === 'string' && value.length ? value : undefined
}

export function requireJwt(event: APIGatewayProxyEventV2): Record<string, unknown> {
  if (process.env.LOCAL_MODE === 'true') return {}
  const claims = jwtClaims(event)
  if (!claims) throw unauthorized()
  return claims
}

export function requireUserAccess(event: APIGatewayProxyEventV2, userId: string): void {
  if (process.env.LOCAL_MODE === 'true') return
  const claims = requireJwt(event)
  const groups = String(claims['cognito:groups'] ?? '')
    .split(',')
    .map((value) => value.trim())
  if (groups.includes('admin')) return
  if (groups.includes('caregiver')) {
    const raw = claims['custom:linkedUserIds'] ?? claims.linkedUserIds
    const linked = typeof raw === 'string'
      ? raw.split(',').map((value) => value.trim())
      : Array.isArray(raw)
        ? raw.map((value) => String(value))
        : []
    if (linked.includes(userId)) return
    throw notFound('User record not found')
  }
  const claimedUserId = claims['custom:userId'] ?? claims.sub
  if (String(claimedUserId) !== userId) throw notFound('User record not found')
}

export function requireAdmin(event: APIGatewayProxyEventV2): void {
  if (process.env.LOCAL_MODE === 'true') return
  const claims = requireJwt(event)
  const groups = String(claims['cognito:groups'] ?? '')
  if (!groups.split(',').map((value) => value.trim()).includes('admin')) throw unauthorized('Administrator access required')
}

export function requireCaregiverOrAdmin(event: APIGatewayProxyEventV2): void {
  if (process.env.LOCAL_MODE === 'true') return
  const claims = requireJwt(event)
  const groups = String(claims['cognito:groups'] ?? '')
    .split(',')
    .map((value) => value.trim())
  if (!groups.includes('caregiver') && !groups.includes('admin')) {
    throw unauthorized('Caregiver or administrator access required')
  }
}

/** Backend endpoints return the raw payload; the frontend wraps it in ApiResponse<T>. */
export function ok(body: unknown, statusCode = 200): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(body ?? null),
  }
}

export function errorResponse(err: unknown): APIGatewayProxyResultV2 {
  if (err instanceof HttpError) {
    const payload: ApiError = { code: err.code, message: err.message, details: err.details }
    return { statusCode: err.statusCode, headers: CORS_HEADERS, body: JSON.stringify(payload) }
  }
  // eslint-disable-next-line no-console
  console.error('Unhandled error', err)
  const payload: ApiError = {
    code: 'INTERNAL_ERROR',
    message: err instanceof Error ? err.message : 'Unexpected server error',
  }
  return { statusCode: 500, headers: CORS_HEADERS, body: JSON.stringify(payload) }
}

export function parseBody<T>(event: APIGatewayProxyEventV2): T {
  if (!event.body) return {} as T
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf-8') : event.body
    return JSON.parse(raw) as T
  } catch {
    throw badRequest('Request body is not valid JSON')
  }
}

export function requireParam(event: APIGatewayProxyEventV2, name: string): string {
  const value = event.pathParameters?.[name]
  if (!value) throw badRequest(`Missing path parameter: ${name}`)
  return value
}

/** Cognito bearer token is forwarded by API Gateway JWT authorizer; this is a defensive fallback check. */
export function requireAuthHeader(event: APIGatewayProxyEventV2): string {
  const header = event.headers?.authorization ?? event.headers?.Authorization
  if (!header?.startsWith('Bearer ')) throw unauthorized()
  return header.slice('Bearer '.length)
}

type Route = {
  method: string
  pattern: RegExp
  paramNames: string[]
  handle: (event: APIGatewayProxyEventV2, params: Record<string, string>) => Promise<unknown>
}

/**
 * Minimal path router so one Lambda can own a whole resource group
 * (e.g. all /incidents/* routes) instead of one function per endpoint.
 */
export class Router {
  private routes: Route[] = []

  add(method: string, path: string, handle: Route['handle']) {
    const paramNames: string[] = []
    const pattern = new RegExp(
      '^' +
        path
          .split('/')
          .map((segment) => {
            if (segment.startsWith('{') && segment.endsWith('}')) {
              paramNames.push(segment.slice(1, -1))
              return '([^/]+)'
            }
            return segment
          })
          .join('/') +
        '$',
    )
    this.routes.push({ method: method.toUpperCase(), pattern, paramNames, handle })
    return this
  }

  async dispatch(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
    const method = event.requestContext.http.method.toUpperCase()
    if (method === 'OPTIONS') return { statusCode: 204, headers: CORS_HEADERS, body: '' }

    const path = event.rawPath.replace(/\/+$/, '') || '/'
    for (const route of this.routes) {
      if (route.method !== method) continue
      const match = route.pattern.exec(path)
      if (!match) continue
      const params: Record<string, string> = {}
      route.paramNames.forEach((name, index) => {
        params[name] = decodeURIComponent(match[index + 1])
      })
      try {
        const result = await route.handle(event, params)
        return ok(result)
      } catch (err) {
        return errorResponse(err)
      }
    }
    return errorResponse(notFound(`No route for ${method} ${path}`))
  }
}
