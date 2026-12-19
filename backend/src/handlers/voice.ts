import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from 'aws-lambda'
import { HttpError, parseBody, Router, unauthorized } from '../shared/http'
import { voiceService } from '../services/voiceAwsAdapters'

function authenticatedUserId(event: APIGatewayProxyEventV2): string {
  const claims = (event as APIGatewayProxyEventV2WithJWTAuthorizer).requestContext.authorizer?.jwt?.claims
  const userId = claims?.['custom:userId'] ?? claims?.sub
  if (typeof userId !== 'string' || userId.length === 0) throw unauthorized()
  return userId
}

const unavailableInLocalMode = () => {
  if (process.env.LOCAL_MODE === 'true') {
    throw new HttpError(503, 'VOICE_UNAVAILABLE', 'Voice uploads require deployed S3, Transcribe, and Polly services')
  }
}

const router = new Router()
  .add('POST', '/triage/voice/sessions', (event) => {
    unavailableInLocalMode()
    const userId = authenticatedUserId(event)
    const request = parseBody<Record<string, unknown>>(event)
    return voiceService.createSession({ ...request, userId })
  })
  .add('POST', '/triage/voice/sessions/{sessionId}/complete', (event, params) => {
    unavailableInLocalMode()
    return voiceService.completeUpload(params.sessionId, authenticatedUserId(event))
  })
  .add('GET', '/triage/voice/sessions/{sessionId}', (event, params) => {
    unavailableInLocalMode()
    return voiceService.getStatus(params.sessionId, authenticatedUserId(event))
  })

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
