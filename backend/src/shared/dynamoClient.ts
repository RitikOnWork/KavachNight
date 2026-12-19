import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'
import { env } from './env'
import { isLocalMode, localDdb } from './localAwsClients'

const base = new DynamoDBClient({ region: env.region })

/** Narrowed to the one method every service actually calls, so the local
 * in-memory stand-in and the real DynamoDBDocumentClient are interchangeable. */
export interface DocumentClientLike {
  send(command: unknown): Promise<any>
}

export const ddb: DocumentClientLike = isLocalMode
  ? localDdb
  : DynamoDBDocumentClient.from(base, {
      marshallOptions: { removeUndefinedValues: true, convertEmptyValues: false },
    })
