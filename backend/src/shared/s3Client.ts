import { S3Client } from '@aws-sdk/client-s3'
import { env } from './env'
import { isLocalMode, localS3 } from './localAwsClients'
import type { DocumentClientLike } from './dynamoClient'

export const s3: DocumentClientLike = isLocalMode ? localS3 : new S3Client({ region: env.region })
