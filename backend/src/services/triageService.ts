import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime'
import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { ddb } from '../shared/dynamoClient'
import { env } from '../shared/env'
import type { TriageMessage } from '../models/types'

const bedrock = new BedrockRuntimeClient({ region: env.region })

const SYSTEM_PROMPT = `You are KavachNight, a calm overnight safety check-in agent for elderly people and
night-shift workers during cold-wave emergencies in North India. Keep replies to one or two short sentences,
zero jargon, in the same language as the user (English or Hindi). Ask only whether they are warm and safe,
whether they need help, or whether this is a false alarm. Never give medical diagnoses. If the person says
they are unwell, stranded, in pain, or does not respond clearly, say you are alerting their caregiver now.`

/**
 * Interactive voice/message triage agent (Bedrock + Strands Agents pattern).
 * Falls back to a deterministic, still-safe reply if Bedrock is unavailable
 * so the escalation ladder is never blocked by a model outage.
 */
export async function triageReply(incidentId: string, incoming: TriageMessage): Promise<TriageMessage> {
  const history = await getHistory(incidentId)
  const reply = await generateReply(history, incoming)
  await append(incidentId, incoming)
  await append(incidentId, reply)
  return reply
}

async function generateReply(history: TriageMessage[], incoming: TriageMessage): Promise<TriageMessage> {
  if (process.env.LOCAL_MODE === 'true') {
    return { role: 'assistant', text: fallbackReply(incoming), lang: incoming.lang, at: new Date().toISOString() }
  }
  try {
    const transcript = [...history, incoming]
      .map((message) => `${message.role.toUpperCase()}: ${message.text}`)
      .join('\n')

    const response = await bedrock.send(
      new InvokeModelCommand({
        modelId: env.bedrockModelId,
        contentType: 'application/json',
        accept: 'application/json',
        body: JSON.stringify({
          anthropic_version: 'bedrock-2023-05-31',
          max_tokens: 200,
          system: SYSTEM_PROMPT,
          messages: [{ role: 'user', content: `${transcript}\n\nReply as KavachNight, in ${incoming.lang}.` }],
        }),
      }),
    )
    const payload = JSON.parse(Buffer.from(response.body as Uint8Array).toString('utf-8'))
    const text: string = payload.content?.[0]?.text ?? fallbackReply(incoming)
    return { role: 'assistant', text, lang: incoming.lang, at: new Date().toISOString() }
  } catch {
    return { role: 'assistant', text: fallbackReply(incoming), lang: incoming.lang, at: new Date().toISOString() }
  }
}

function fallbackReply(incoming: TriageMessage): string {
  const normalized = incoming.text.trim().toLowerCase()
  const safeWords = ['ok', 'safe', 'theek', 'ठीक']
  if (safeWords.some((word) => normalized.includes(word))) {
    return incoming.lang === 'hi'
      ? 'ठीक है, आप सुरक्षित हैं यह जानकर अच्छा लगा। हम निगरानी जारी रखेंगे।'
      : "Good to hear you're safe. We'll keep monitoring quietly tonight."
  }
  return incoming.lang === 'hi'
    ? 'हम आपकी देखभाल करने वाले को तुरंत सूचित कर रहे हैं। कृपया सुरक्षित रहें, मदद आ रही है।'
    : "I'm alerting your caregiver right now. Please stay where you are, help is on the way."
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
