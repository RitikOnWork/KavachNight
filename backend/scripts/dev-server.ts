/**
 * Local dev server: runs the real Lambda handlers (dashboard, users,
 * environment, risk, incidents, checkin, triage, reports, notifications,
 * settings) behind a plain Node HTTP server, with in-memory DynamoDB/S3/SNS
 * stand-ins (see src/shared/localAwsClients.ts) instead of real AWS.
 *
 * This is for fast local frontend<->backend testing without an AWS deploy;
 * the watchdog/escalation Lambdas and CDK infra are unaffected and still
 * only run for real once deployed.
 *
 *   LOCAL_MODE=true npx tsx scripts/dev-server.ts
 */
process.env.LOCAL_MODE = 'true'

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'

const PORT = Number(process.env.PORT ?? 4000)

type HandlerModule = { handler: (event: APIGatewayProxyEventV2) => Promise<APIGatewayProxyResultV2> }

// Lazily imported *after* LOCAL_MODE is set, so every module-level AWS
// client picks the in-memory implementation.
async function loadHandlers() {
  const [
    dashboard,
    users,
    environment,
    risk,
    incidents,
    checkin,
    triage,
    reports,
    notifications,
    settings,
    kavachCare,
    signals,
    relay,
    route,
  ] = await Promise.all([
    import('../src/handlers/dashboard'),
    import('../src/handlers/users'),
    import('../src/handlers/environment'),
    import('../src/handlers/risk'),
    import('../src/handlers/incidents'),
    import('../src/handlers/checkin'),
    import('../src/handlers/triage'),
    import('../src/handlers/reports'),
    import('../src/handlers/notifications'),
    import('../src/handlers/settings'),
    import('../src/handlers/kavachCare'),
    import('../src/handlers/signals'),
    import('../src/handlers/relay'),
    import('../src/handlers/route'),
  ])

  // Matched by prefix against the request path; order matters only in that
  // more specific prefixes should come first (none overlap here).
  const routes: { prefix: string; module: HandlerModule }[] = [
    { prefix: '/dashboard', module: dashboard },
    { prefix: '/users', module: users },
    { prefix: '/environment', module: environment },
    { prefix: '/risk', module: risk },
    { prefix: '/incidents', module: incidents },
    { prefix: '/checkin', module: checkin },
    { prefix: '/triage', module: triage },
    { prefix: '/reports', module: reports },
    { prefix: '/notifications', module: notifications },
    { prefix: '/signals', module: signals },
    { prefix: '/relay', module: relay },
    { prefix: '/route', module: route },
    { prefix: '/settings', module: settings },
    { prefix: '/care', module: kavachCare },
  ]
  return routes
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (chunk) => (data += chunk))
    req.on('end', () => resolve(data))
    req.on('error', reject)
  })
}

async function main() {
  const routes = await loadHandlers()
  // Demo data so the dashboard/users/environment views aren't empty.
  const { seedDemoData } = await import('./demoData')
  await seedDemoData()

  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? '/', `http://localhost:${PORT}`)
    const route = routes.find((r) => url.pathname === r.prefix || url.pathname.startsWith(`${r.prefix}/`))

    if (!route) {
      res.writeHead(404, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ code: 'NOT_FOUND', message: `No route for ${req.method} ${url.pathname}` }))
      return
    }

    const body = req.method === 'GET' || req.method === 'OPTIONS' ? undefined : await readBody(req)
    const event: APIGatewayProxyEventV2 = {
      version: '2.0',
      routeKey: `${req.method} ${route.prefix}`,
      rawPath: url.pathname,
      rawQueryString: url.search.replace(/^\?/, ''),
      queryStringParameters: Object.fromEntries(url.searchParams.entries()),
      headers: Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k, Array.isArray(v) ? v.join(',') : v])) as Record<
        string,
        string
      >,
      requestContext: {
        http: { method: req.method ?? 'GET', path: url.pathname, protocol: 'HTTP/1.1', sourceIp: '127.0.0.1', userAgent: 'local' },
      } as APIGatewayProxyEventV2['requestContext'],
      body,
      isBase64Encoded: false,
    }

    try {
      const result = await route.module.handler(event)
      const statusCode = result.statusCode ?? 200
      const headers = (result.headers ?? {}) as Record<string, string>
      res.writeHead(statusCode, headers)
      res.end(result.body ?? '')
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(err)
      res.writeHead(500, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ code: 'INTERNAL_ERROR', message: err instanceof Error ? err.message : 'Unknown error' }))
    }
  })

  server.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`KavachNight local backend listening on http://localhost:${PORT} (LOCAL_MODE, in-memory storage)`)
  })
}

main()
