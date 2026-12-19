import type { APIGatewayProxyEventV2 } from 'aws-lambda'
import { describe, expect, it } from 'vitest'
import { handler } from '../src/handlers/voice'

describe('voice API authentication', () => {
  it('rejects session creation without verified JWT claims', async () => {
    const previousLocalMode = process.env.LOCAL_MODE
    process.env.LOCAL_MODE = 'false'
    const event = {
      rawPath: '/triage/voice/sessions',
      body: JSON.stringify({
        userId: 'user-1',
        incidentId: 'incident-1',
        language: 'en',
        contentType: 'audio/webm',
      }),
      isBase64Encoded: false,
      requestContext: { http: { method: 'POST' } },
    } as unknown as APIGatewayProxyEventV2

    try {
      const response = await handler(event)
      expect(response).toMatchObject({
        statusCode: 401,
        body: expect.stringContaining('UNAUTHORIZED'),
      })
    } finally {
      if (previousLocalMode === undefined) delete process.env.LOCAL_MODE
      else process.env.LOCAL_MODE = previousLocalMode
    }
  })
})
