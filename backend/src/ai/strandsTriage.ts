import { Agent, BedrockModel, StructuredOutputError, tool } from '@strands-agents/sdk'
import { z } from 'zod'
import { env } from '../shared/env'
import { getIncident } from '../services/incidentService'
import { getLatestReading } from '../services/environmentService'
import { getUser } from '../services/userService'
import { latestCheckInForUser } from '../services/checkinService'
import { computeRisk } from '../services/riskEngine'
import type { TriageMessage, UserSignals } from '../models/types'
import { listIncidentsForUser } from '../services/incidentService'
import { getHistory as getEnvironmentalHistory } from '../services/environmentService'
import { getMonitoringSettings } from '../services/settingsService'

export const CareRecommendationsSchema = z.object({
  summary: z.string().min(1).max(1000),
  priorityOrder: z.array(z.string().min(1).max(200)).max(10),
  actions: z.array(z.object({
    title: z.string().min(1).max(200),
    detail: z.string().min(1).max(500),
    priority: z.enum(['low', 'medium', 'high']),
  })).max(10),
})

export type CareRecommendations = z.infer<typeof CareRecommendationsSchema>

export const TriageResultSchema = z.object({
  classification: z.enum([
    'safe',
    'help_requested',
    'ambiguous',
    'unwell',
    'breathing_difficulty',
    'cold',
    'no_response',
  ]),
  explicitHelpRequest: z.boolean(),
  followUpQuestion: z.string().min(1).max(300),
  reply: z.string().min(1).max(500),
  emergencySummary: z
    .object({
      summary: z.string().max(1000),
      hazards: z.array(z.string()).max(20),
      immediateNeeds: z.array(z.string()).max(20),
    })
    .nullable(),
  aiRecommendedEscalation: z.enum(['none', 'checkin', 'level1', 'level2']),
})

export type TriageAgentResult = z.infer<typeof TriageResultSchema>

export interface TriageAgentInput {
  incidentId: string
  incoming: TriageMessage
  history: TriageMessage[]
}

const classificationFallback = (incoming: TriageMessage): TriageAgentResult => {
  const text = incoming.text.trim().toLowerCase()
  const breathingDifficulty =
    /can't breathe|cannot breathe|difficulty breathing|shortness of breath|trouble breathing|सांस नहीं|सांस लेने में|दम घुट/.test(
      text,
    )
  const unwell = ['unwell', 'sick', 'not feeling well', 'बीमार', 'तबीयत खराब'].some((word) => text.includes(word))
  const explicitlySafe =
    /^(i am |i'm |we are |we're )?(safe|okay|ok|fine|warm and safe)\b|^(मैं )?(सुरक्षित हूं|ठीक हूं|मैं ठीक हूं)/.test(text)
  const explicitEmergency =
    /\bsos\b|call (?:an? )?(?:ambulance|emergency services|911|112)|need emergency help|help me now|send help|मुझे मदद चाहिए|मदद भेजें|आपातकालीन सहायता|एम्बुलेंस/i.test(text)
  const noResponse = ['no response', 'no_response', 'none', 'nonresponsive']
  const negatedHelp =
    /\b(?:do not|don't|dont|no need to|not)\b.{0,30}\b(?:help|sos|call|ambulance|emergency)\b|मदद नहीं चाहिए|एम्बुलेंस मत|आपातकालीन सहायता नहीं/i.test(text)
  const help = !negatedHelp && (explicitEmergency || ['help', 'madad', 'मदद', 'pain', 'dard', 'stranded', 'cold', 'ठंड'].some((word) => text.includes(word)))

  if (noResponse.some((word) => text.includes(word))) {
    return {
      classification: 'no_response',
      explicitHelpRequest: false,
      followUpQuestion: incoming.lang === 'hi' ? 'क्या आप ठीक हैं?' : 'Are you warm and able to respond?',
      reply: incoming.lang === 'hi'
        ? 'कोई जवाब नहीं मिला। कृपया जब आप सुरक्षित हों तो तुरंत जवाब दें।'
        : 'No response was received. Please reply when you are able.',
      emergencySummary: null,
      aiRecommendedEscalation: 'checkin',
    }
  }
  if (breathingDifficulty || unwell) {
    return {
      classification: breathingDifficulty ? 'breathing_difficulty' : 'unwell',
      explicitHelpRequest: true,
      followUpQuestion: incoming.lang === 'hi'
        ? 'क्या आपको अभी सांस लेने में तकलीफ हो रही है?'
        : 'Are you having trouble breathing right now?',
      reply: incoming.lang === 'hi'
        ? 'मैंने आपकी बात समझी। कृपया सुरक्षित जगह पर रहें और तुरंत स्थानीय आपातकालीन सहायता लें।'
        : 'I understand. Please stay somewhere safe and seek local emergency help now.',
      emergencySummary: {
        summary: incoming.lang === 'hi'
          ? 'उपयोगकर्ता ने सांस लेने में कठिनाई या अस्वस्थता बताई।'
          : 'The user reported breathing difficulty or feeling unwell.',
        hazards: breathingDifficulty ? ['reported breathing difficulty'] : ['reported feeling unwell'],
        immediateNeeds: ['confirm immediate safety', 'urgent human review'],
      },
      aiRecommendedEscalation: 'level2',
    }
  }
  if (explicitlySafe && !explicitEmergency && !help && !breathingDifficulty && !unwell) {
    return {
      classification: 'safe',
      explicitHelpRequest: false,
      followUpQuestion: incoming.lang === 'hi' ? 'क्या कमरे में हीटर ठीक चल रहा है?' : 'Is the heater working normally?',
      reply: incoming.lang === 'hi'
        ? 'ठीक है, आप सुरक्षित हैं यह जानकर अच्छा लगा। हम निगरानी जारी रखेंगे।'
        : "Good to hear you're safe. We'll keep monitoring quietly tonight.",
      emergencySummary: null,
      aiRecommendedEscalation: 'none',
    }
  }
  if (!negatedHelp && (explicitEmergency || ['help', 'madad', 'मदद', 'pain', 'dard', 'stranded', 'cold', 'ठंड'].some((word) => text.includes(word)))) {
    const cold = ['cold', 'ठंड'].some((word) => text.includes(word))
    return {
      classification: cold ? 'cold' : 'help_requested',
      explicitHelpRequest: true,
      followUpQuestion: incoming.lang === 'hi'
        ? 'क्या आपको अभी मदद चाहिए?'
        : 'Do you need help right now?',
      reply: incoming.lang === 'hi'
        ? 'समझ गया। कृपया सुरक्षित स्थान पर रहें और निर्धारित सहायता प्रक्रिया का इंतजार करें।'
        : 'Understood. Please remain in a safe place and wait for the approved safety process.',
      emergencySummary: {
        summary: incoming.lang === 'hi'
          ? 'उपयोगकर्ता ने सहायता या असामान्य ठंड का संकेत दिया।'
          : 'The user indicated a need for assistance or unusual cold.',
        hazards: cold ? ['unusually cold'] : [],
        immediateNeeds: ['confirm immediate safety', 'approved caregiver review'],
      },
      aiRecommendedEscalation: 'level1',
    }
  }
  return {
    classification: 'ambiguous',
    explicitHelpRequest: false,
    followUpQuestion: incoming.lang === 'hi'
      ? 'क्या आप सुरक्षित और गर्म हैं, या आपको मदद चाहिए?'
      : 'Are you warm and safe, or do you need help?',
    reply: incoming.lang === 'hi'
      ? 'कृपया बताएं कि आप सुरक्षित हैं या सहायता चाहते हैं।'
      : 'Please tell me whether you are safe or need help.',
    emergencySummary: null,
    aiRecommendedEscalation: 'checkin',
  }
}

function withTimeout<T>(promise: Promise<T>, milliseconds: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Strands agent timed out after ${milliseconds}ms`)), milliseconds)
  })
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer)
  })
}

export function fallbackTriageResult(incoming: TriageMessage): TriageAgentResult {
  return classificationFallback(incoming)
}

export async function runStrandsCareRecommendations(input: {
  userId: string
  language: 'en' | 'hi'
  factualReport: Record<string, unknown>
}): Promise<CareRecommendations> {
  if (process.env.LOCAL_MODE === 'true') {
    throw new Error('Strands unavailable in local mock mode')
  }
  const [incidents, environment, checkIn, monitoring] = await Promise.all([
    listIncidentsForUser(input.userId),
    getEnvironmentalHistory(input.userId, 24),
    latestCheckInForUser(input.userId),
    getMonitoringSettings(input.userId),
  ])
  const incidentTool = tool({
    name: 'fetch_overnight_incident_history',
    description: 'Retrieve retrieved incident records only. Read-only.',
    inputSchema: z.object({}),
    callback: () => incidents.map((incident) => ({
      id: incident.id,
      startedAt: incident.startedAt,
      stage: incident.stage,
      resolution: incident.resolution,
      acknowledgedAt: incident.acknowledgedAt,
    })),
  })
  const environmentTool = tool({
    name: 'fetch_environmental_trends',
    description: 'Retrieve retrieved KavachSense environmental readings. Read-only.',
    inputSchema: z.object({}),
    callback: () => environment,
  })
  const checkInTool = tool({
    name: 'fetch_checkin_history',
    description: 'Retrieve the latest check-in record and schedule context. Read-only.',
    inputSchema: z.object({}),
    callback: () => ({ latestCheckIn: checkIn ?? null, monitoring }),
  })
  const reportTool = tool({
    name: 'fetch_sensor_health_and_report',
    description: 'Retrieve the deterministic morning report and sensor-health facts. Read-only.',
    inputSchema: z.object({}),
    callback: () => input.factualReport,
  })
  const model = new BedrockModel({
    region: env.region,
    modelId: env.bedrockModelId,
    maxTokens: 700,
    temperature: 0.1,
  })
  const agent = new Agent({
    model,
    tools: [incidentTool, environmentTool, checkInTool, reportTool],
    structuredOutputSchema: CareRecommendationsSchema,
    systemPrompt: `You are KavachCare, explaining a deterministic overnight safety report.
Write in ${input.language === 'hi' ? 'Hindi' : 'English'}.
Use only retrieved facts. Never diagnose, recommend medication, invent health conditions,
or claim missing telemetry means safety. Explain and prioritise the provided source data.
The deterministic report and escalation policy remain authoritative.`,
  })
  const invoke = agent.invoke('Prioritize factual caregiver follow-up actions from the retrieved overnight data.')
  const result = await withTimeout(invoke, env.aiTimeoutMs)
  if (!result.structuredOutput) throw new StructuredOutputError('Strands returned no structured care output')
  return CareRecommendationsSchema.parse(result.structuredOutput)
}

export async function runStrandsTriage(input: TriageAgentInput): Promise<TriageAgentResult> {
  if (process.env.LOCAL_MODE === 'true') return fallbackTriageResult(input.incoming)

  const incident = await getIncident(input.incidentId)
  const [user, reading, checkIn] = await Promise.all([
    getUser(incident.userId),
    getLatestReading(incident.userId),
    latestCheckInForUser(incident.userId),
  ])

  const environmentalTool = tool({
    name: 'fetch_microclimate_risk',
    description: 'Read the latest KavachSense microclimate risk and anomalies. This tool is read-only.',
    inputSchema: z.object({}),
    callback: () => {
      if (!reading) return { available: false, assessment: null }
      const signals: UserSignals = {
        missedCheckIns: checkIn ? 0 : 2,
        heartRateAbnormal: false,
        gpsStalled: false,
        manualSos: false,
      }
      return {
        available: true,
        reading,
        assessment: computeRisk(reading, incident.userId, signals),
      }
    },
  })

  const telemetryTool = tool({
    name: 'check_user_safety_telemetry',
    description: 'Read check-in and known user safety telemetry. This tool cannot dispatch anything.',
    inputSchema: z.object({}),
    callback: () => ({
      userId: incident.userId,
      status: user.status,
      lastCheckIn: user.lastCheckIn,
      latestCheckIn: checkIn ?? null,
    }),
  })

  const incidentTool = tool({
    name: 'get_relevant_incident',
    description: 'Retrieve the relevant incident record. This tool is read-only.',
    inputSchema: z.object({}),
    callback: () => incident,
  })

  const emergencyBriefTool = tool({
    name: 'generate_emergency_brief',
    description: 'Generate an in-memory emergency-context summary. It must not notify or escalate.',
    inputSchema: z.object({
      includeMedicalContext: z.boolean().default(false),
    }),
    callback: ({ includeMedicalContext }) => {
      const hazards: string[] = []
      if (reading) {
        if (reading.outdoorTempC <= 2) hazards.push('cold-wave exposure')
        if (reading.apparentTempC <= -1) hazards.push('dangerously low apparent temperature')
        if ((reading.visibilityM ?? 5000) <= 1000) hazards.push('dense fog')
        if (reading.aqi >= 300) hazards.push('severe smog')
        if (reading.heaterStatus === 'faulty' || (reading.coPpm !== undefined && reading.coPpm >= 9)) hazards.push('heater or CO hazard')
      }
      return {
        incidentId: incident.id,
        user: {
          id: user.id,
          name: user.name,
          age: user.age,
          city: user.city,
          location: includeMedicalContext ? user.location : undefined,
          medicalConditions: includeMedicalContext ? user.medicalConditions : undefined,
          medications: includeMedicalContext ? user.medications : undefined,
        },
        hazards,
        summary: `${user.name} in ${user.city} has a safety incident requiring policy review.`,
      }
    },
  })

  const model = new BedrockModel({
    region: env.region,
    modelId: env.bedrockModelId,
    maxTokens: 500,
    temperature: 0.1,
  })

  const transcript = [...input.history, input.incoming]
    .map((message) => `${message.role.toUpperCase()}: ${message.text}`)
    .join('\n')

  const agent = new Agent({
    model,
    tools: [environmentalTool, telemetryTool, incidentTool, emergencyBriefTool],
    structuredOutputSchema: TriageResultSchema,
    systemPrompt: `You are KavachNight's interpretive safety triage agent.
Respond only to the current transcript in the user's language (${input.incoming.lang === 'hi' ? 'Hindi' : 'English'}).
Classify the response; identify explicit help requests; ask one calm contextual follow-up.
Never call notifications, emergency responders, or incident-resolution actions.
aiRecommendedEscalation is advice only. Backend policy decides every action.
Never diagnose medically. For unresponsive or explicit-help cases, be calm and factual.
Use the read-only tools only to obtain context.`,
  })

  const invoke = agent.invoke(`Analyze this safety transcript and return the structured triage result:\n${transcript}`)
  const result = await withTimeout(invoke, env.aiTimeoutMs)
  if (!result.structuredOutput) throw new StructuredOutputError('Strands returned no structured output')
  return TriageResultSchema.parse(result.structuredOutput)
}
