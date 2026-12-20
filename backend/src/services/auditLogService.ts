import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { ddb } from '../shared/dynamoClient'
import { env } from '../shared/env'
import type { AuditLogEntry } from '../models/types'

/** AuditLogsTable: a queryable index of every policy-guarded action, in
 * addition to the append-only S3 JSON audit trail (reportService.auditTrail
 * writes both). DynamoDB makes "show me everything that happened on this
 * incident" a cheap query instead of an S3 list+get. */
export async function writeAuditLog(entry: AuditLogEntry): Promise<void> {
  await ddb.send(new PutCommand({ TableName: env.tables.auditLogs, Item: entry }))
}

export async function listAuditLogs(incidentId: string): Promise<AuditLogEntry[]> {
  const result = await ddb.send(
    new QueryCommand({
      TableName: env.tables.auditLogs,
      KeyConditionExpression: 'incidentId = :incidentId',
      ExpressionAttributeValues: { ':incidentId': incidentId },
      ScanIndexForward: true,
    }),
  )
  return (result.Items ?? []) as AuditLogEntry[]
}
