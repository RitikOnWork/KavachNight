import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { ddb } from '../shared/dynamoClient'
import { env } from '../shared/env'
import type { TriageMessage } from '../models/types'
import { fallbackTriageResult, runStrandsTriage, type TriageAgentResult } from '../ai/strandsTriage'
import { appendIncidentTimeline } from './incidentService'

export interface TriageWithAnalysisResult {
  reply: TriageMessage
  analysis: TriageAgentResult
}

/**
 * Interactive voice/message triage agent (Bedrock + Strands Agents pattern).
 * Falls back to a deterministic, still-safe reply if Bedrock is unavailable
 * so the escalation ladder is never blocked by a model outage.
 */
export async function triageReply(incidentId: string, incoming: TriageMessage): Promise<TriageMessage> {
  return (await triageWithAnalysis(incidentId, incoming)).reply
}

export async function triageWithAnalysis(
  incidentId: string,
  incoming: TriageMessage,
): Promise<TriageWithAnalysisResult> {
  const history = await getHistory(incidentId)
  const analysis = await generateAnalysis(incidentId, history, incoming)
  const reply: TriageMessage = {
    role: 'assistant',
    text: analysis.reply,
    lang: incoming.lang,
    at: new Date().toISOString(),
  }
  await append(incidentId, incoming)
  await append(incidentId, reply)
  await appendIncidentTimeline(
    incidentId,
    'ai_agent',
    'triage',
    'AI triage interpreted response',
    `Classification: ${analysis.classification}; explicit help: ${analysis.explicitHelpRequest}; AI recommendation: ${analysis.aiRecommendedEscalation}.`,
  )

  return { reply, analysis }
}

async function generateAnalysis(
  incidentId: string,
  history: TriageMessage[],
  incoming: TriageMessage,
): Promise<TriageAgentResult> {
  if (process.env.LOCAL_MODE === 'true') return fallbackTriageResult(incoming)
  try {
    return await runStrandsTriage({
      incidentId,
      incoming,
      history,
    })
  } catch (error) {
    console.error(JSON.stringify({
      event: 'triage.strands.fallback',
      errorName: error instanceof Error ? error.name : 'UnknownError',
    }))
    return fallbackTriageResult(incoming)
  }
}

async function getHistory(incidentId: string): Promise<TriageMessage[]> {
  const result = await ddb.send(
    new QueryCommand({
      TableName: env.tables.triageMessages,
      KeyConditionExpression: 'incidentId = :incidentId',
      ExpressionAttributeValues: { ':incidentId': incidentId },
      ScanIndexForward: true,
    }),
  )
  return (result.Items ?? []).map((item: Record<string, unknown>) => {
    const { incidentId: _incidentId, ...message } = item
    return message as unknown as TriageMessage
  })
}

async function append(incidentId: string, message: TriageMessage): Promise<void> {
  await ddb.send(
    new PutCommand({ TableName: env.tables.triageMessages, Item: { incidentId, ...message } }),
  )
}
