import { PutCommand, QueryCommand, ScanCommand } from '@aws-sdk/lib-dynamodb'
import { ddb } from '../shared/dynamoClient'
import { env } from '../shared/env'
import type { EnvironmentalAlert, EnvironmentalReading } from '../models/types'

export async function getAlerts(): Promise<EnvironmentalAlert[]> {
  const result = await ddb.send(new ScanCommand({ TableName: env.tables.environmentalAlerts }))
  return (result.Items ?? []) as EnvironmentalAlert[]
}

export async function getHistory(userId: string, hours = 24): Promise<EnvironmentalReading[]> {
  const result = await ddb.send(
    new QueryCommand({
      TableName: env.tables.environmentalReadings,
      KeyConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: { ':userId': userId },
      ScanIndexForward: true,
      Limit: hours,
    }),
  )
  return (result.Items ?? []).map((item: Record<string, unknown>) => {
    const { userId: _userId, ...reading } = item
    return reading as unknown as EnvironmentalReading
  })
}

export async function getLatestReading(userId: string): Promise<EnvironmentalReading | undefined> {
  const result = await ddb.send(
    new QueryCommand({
      TableName: env.tables.environmentalReadings,
      KeyConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: { ':userId': userId },
      ScanIndexForward: false,
      Limit: 1,
    }),
  )
  const item = result.Items?.[0]
  if (!item) return undefined
  const { userId: _userId, ...reading } = item
  return reading as EnvironmentalReading
}

export async function recordReading(userId: string, reading: EnvironmentalReading): Promise<void> {
  await ddb.send(
    new PutCommand({
      TableName: env.tables.environmentalReadings,
      Item: { userId, ...reading },
    }),
  )
}

export async function upsertAlert(alert: EnvironmentalAlert): Promise<void> {
  await ddb.send(new PutCommand({ TableName: env.tables.environmentalAlerts, Item: alert }))
}
