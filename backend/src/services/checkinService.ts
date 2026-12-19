import { randomUUID } from 'node:crypto'
import { GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { ddb } from '../shared/dynamoClient'
import { env } from '../shared/env'
import { notFound } from '../shared/http'
import type { CheckInRequest, CheckInResponse } from '../models/types'

const PROMPTS: Record<'en' | 'hi', string> = {
  en: "It's cold outside and fog is dense tonight. Tap or reply 'OK' if you're warm and safe.",
  hi: 'बाहर ठंड और घना कोहरा है। अगर आप सुरक्षित और गर्म हैं तो "ठीक है" पर टैप करें या जवाब दें।',
}

export function checkInPrompt(language: 'en' | 'hi'): string {
  return PROMPTS[language]
}

export async function sendCheckIn(request: CheckInRequest): Promise<CheckInResponse> {
  const id = `checkin-${randomUUID()}`
  const sentAt = new Date().toISOString()
  const record: CheckInResponse & { userId: string; incidentId?: string; channel: string; language: string } = {
    id,
    status: 'sent',
    sentAt,
    userId: request.userId,
    incidentId: request.incidentId,
    channel: request.channel,
    language: request.language,
  }
  await ddb.send(new PutCommand({ TableName: env.tables.checkIns, Item: record }))
  return { id, status: 'sent', sentAt }
}

export async function recordResponse(
  id: string,
  response: 'safe' | 'help' | 'false_alarm',
): Promise<CheckInResponse> {
  const existing = await ddb.send(new GetCommand({ TableName: env.tables.checkIns, Key: { id } }))
  if (!existing.Item) throw notFound(`Check-in ${id} not found`)
  const respondedAt = new Date().toISOString()
  const updated = { ...existing.Item, status: 'responded', response, respondedAt }
  await ddb.send(new PutCommand({ TableName: env.tables.checkIns, Item: updated }))
  return { id, status: 'responded', response, sentAt: existing.Item.sentAt, respondedAt }
}

export async function latestCheckInForUser(userId: string): Promise<CheckInResponse | undefined> {
  const result = await ddb.send(
    new QueryCommand({
      TableName: env.tables.checkIns,
      IndexName: 'byUser',
      KeyConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: { ':userId': userId },
      ScanIndexForward: false,
      Limit: 1,
    }),
  )
  return result.Items?.[0] as CheckInResponse | undefined
}
