import { SNSClient } from '@aws-sdk/client-sns'
import { env } from './env'
import { isLocalMode, localSns } from './localAwsClients'
import type { DocumentClientLike } from './dynamoClient'

export const sns: DocumentClientLike = isLocalMode ? localSns : new SNSClient({ region: env.region })
