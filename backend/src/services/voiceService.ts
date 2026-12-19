import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { badRequest, notFound } from '../shared/http'
import { fallbackTriageResult, type TriageAgentResult } from '../ai/strandsTriage'
import { getVoiceRiskClassification, isExplicitSafeConfirmation, isUrgentVoiceRequest } from '../ai/voiceIntent'
import type { TriageMessage, UserLanguage } from '../models/types'
import type { TriageWithAnalysisResult } from './triageService'

export type VoiceLanguage = UserLanguage | 'auto'
export type VoiceSessionStatus = 'awaiting_upload' | 'transcribing' | 'processing' | 'complete' | 'repeat_required' | 'failed'
export type VoiceAudioFormat = 'webm' | 'wav' | 'mp3' | 'mp4' | 'm4a' | 'ogg' | 'flac' | 'amr'

export interface VoiceTranscript {
  text: string
  languageCode?: string
}

export interface VoiceTriageResult {
  transcript: string
  detectedLanguage: UserLanguage
  intent: TriageAgentResult['classification']
  riskClassification: 'safe' | 'needs_clarification' | 'distress' | 'unwell' | 'no_response'
  explanation: string
  recommendedNextResponse: string
  needsClarification: boolean
  urgentWorkflowStatus: 'not_requested' | 'started' | 'failed'
  playbackUrl?: string
  playbackExpiresInSeconds?: number
  audioUnavailable?: boolean
}

export interface VoiceSession {
  sessionId: string
  incidentId: string
  userId: string
  requestedLanguage: VoiceLanguage
  contentType: string
  format: VoiceAudioFormat
  audioKey: string
  transcriptKey: string
  transcribeJobName: string
  checkInId: string
  status: VoiceSessionStatus
  createdAt: string
  updatedAt: string
  expiresAt: number
  result?: VoiceTriageResult
  userMessage?: string
}

export interface VoiceSessionStore {
  create(session: VoiceSession): Promise<void>
  get(sessionId: string): Promise<VoiceSession | undefined>
  save(session: VoiceSession): Promise<void>
  claim(sessionId: string, expected: VoiceSessionStatus, next: VoiceSessionStatus): Promise<boolean>
}

export interface VoiceAdapters {
  store: VoiceSessionStore
  verifyIncidentUser(userId: string, incidentId: string): Promise<boolean>
  createVoiceCheckIn(userId: string, incidentId: string, language: 'en' | 'hi'): Promise<string>
  createUploadUrl(key: string, contentType: string, expiresIn: number): Promise<string>
  headAudio(key: string): Promise<{ contentLength?: number; contentType?: string } | undefined>
  startTranscription(input: {
    jobName: string
    audioKey: string
    transcriptKey: string
    format: VoiceAudioFormat
    language: VoiceLanguage
  }): Promise<void>
  getTranscription(jobName: string): Promise<{ status: 'QUEUED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED'; reason?: string }>
  readTranscript(key: string): Promise<VoiceTranscript>
  triage(incidentId: string, message: TriageMessage): Promise<TriageWithAnalysisResult>
  recordCheckInResponse(incidentId: string, response: 'safe' | 'help'): Promise<void>
  startUrgentWorkflow(input: { incidentId: string; userId: string; sessionId: string }): Promise<void>
  synthesizeSpeech(text: string, language: UserLanguage): Promise<Uint8Array>
  savePlayback(key: string, audio: Uint8Array): Promise<void>
  createPlaybackUrl(key: string, expiresIn: number): Promise<string>
  log(event: string, fields: Record<string, string | number | boolean | undefined>): void
}

const MIME_FORMATS: Record<string, VoiceAudioFormat> = {
  'audio/webm': 'webm',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'mp4',
  'audio/x-m4a': 'm4a',
  'audio/ogg': 'ogg',
  'audio/flac': 'flac',
  'audio/amr': 'amr',
}

const sessionRequestSchema = z.object({
  userId: z.string().min(1).max(128),
  incidentId: z.string().min(1).max(128),
  language: z.enum(['en', 'hi', 'auto']),
  contentType: z.string().min(1).max(100),
})

export const MAX_VOICE_AUDIO_BYTES = 10 * 1024 * 1024
export const VOICE_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60

function normalizeContentType(contentType: string): string {
  return contentType.split(';', 1)[0].trim().toLowerCase()
}

function detectedLanguage(transcript: VoiceTranscript, requested: VoiceLanguage): UserLanguage {
  if (transcript.languageCode?.toLowerCase().startsWith('hi')) return 'hi'
  if (transcript.languageCode?.toLowerCase().startsWith('en')) return 'en'
  return requested === 'hi' ? 'hi' : 'en'
}

function triageExplanation(result: TriageAgentResult): string {
  const explanations: Record<TriageAgentResult['classification'], string> = {
    safe: 'The transcript indicates that the user is safe.',
    help_requested: 'The transcript indicates that the user is asking for help.',
    ambiguous: 'The transcript is unclear; safety has not been confirmed.',
    unwell: 'The transcript indicates that the user may be unwell.',
    breathing_difficulty: 'The transcript reports possible breathing difficulty.',
    cold: 'The transcript indicates unusual cold or discomfort.',
    no_response: 'No usable response was received.',
  }
  return explanations[result.classification]
}

export function createVoiceService(adapters: VoiceAdapters, config: {
  uploadExpiresSeconds: number
  playbackExpiresSeconds: number
  maxAudioBytes?: number
  retentionDays?: number
}) {
  const maxAudioBytes = config.maxAudioBytes ?? MAX_VOICE_AUDIO_BYTES

  async function getSession(sessionId: string, userId: string): Promise<VoiceSession> {
    const session = await adapters.store.get(sessionId)
    if (!session) throw notFound(`Voice session ${sessionId} not found`)
    if (session.userId !== userId) throw notFound(`Voice session ${sessionId} not found`)
    return session
  }

  async function createSession(input: unknown) {
    const parsed = sessionRequestSchema.safeParse(input)
    if (!parsed.success) throw badRequest('userId, incidentId, language and supported contentType are required')
    const contentType = normalizeContentType(parsed.data.contentType)
    const format = MIME_FORMATS[contentType]
    if (!format) throw badRequest('Unsupported audio format', { supportedFormats: Object.keys(MIME_FORMATS) })
    if (!(await adapters.verifyIncidentUser(parsed.data.userId, parsed.data.incidentId))) {
      throw badRequest('The incident does not belong to the supplied user')
    }

    const sessionId = randomUUID()
    const audioKey = `voice/${sessionId}/source.${format}`
    const transcriptKey = `voice/${sessionId}/transcript.json`
    const now = new Date()
    const language = parsed.data.language === 'auto' ? 'en' : parsed.data.language
    const checkInId = await adapters.createVoiceCheckIn(parsed.data.userId, parsed.data.incidentId, language)
    const session: VoiceSession = {
      sessionId,
      incidentId: parsed.data.incidentId,
      userId: parsed.data.userId,
      requestedLanguage: parsed.data.language,
      contentType,
      format,
      audioKey,
      transcriptKey,
      transcribeJobName: `kn-voice-${sessionId}`,
      checkInId,
      status: 'awaiting_upload',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      expiresAt:
        Math.floor(now.getTime() / 1000) +
        Math.min(Math.max(config.retentionDays ?? 7, 1), 30) * 24 * 60 * 60,
      userMessage: 'Upload your recording, then submit it for transcription.',
    }
    await adapters.store.create(session)
    const uploadUrl = await adapters.createUploadUrl(audioKey, contentType, config.uploadExpiresSeconds)
    adapters.log('voice.session.created', { sessionId, incidentId: session.incidentId, userId: session.userId })
    return {
      sessionId,
      status: session.status,
      uploadUrl,
      uploadMethod: 'PUT' as const,
      uploadHeaders: {
        'Content-Type': contentType,
        'x-amz-server-side-encryption': 'AES256',
      },
      maxAudioBytes,
      uploadExpiresInSeconds: config.uploadExpiresSeconds,
    }
  }

  async function completeUpload(sessionId: string, userId: string) {
    const session = await getSession(sessionId, userId)
    if (session.status !== 'awaiting_upload') {
      return { sessionId, status: session.status, userMessage: session.userMessage }
    }
    const audio = await adapters.headAudio(session.audioKey)
    if (!audio || !audio.contentLength) throw badRequest('Audio upload is missing or empty')
    if (audio.contentLength > maxAudioBytes) throw badRequest(`Audio exceeds the ${maxAudioBytes} byte limit`)
    if (normalizeContentType(audio.contentType ?? '') !== session.contentType) {
      throw badRequest('Uploaded audio content type does not match the requested format')
    }

    const processing: VoiceSession = {
      ...session,
      status: 'transcribing',
      updatedAt: new Date().toISOString(),
      userMessage: 'Recording received. Transcription is in progress.',
    }
    await adapters.store.save(processing)
    try {
      await adapters.startTranscription({
        jobName: session.transcribeJobName,
        audioKey: session.audioKey,
        transcriptKey: session.transcriptKey,
        format: session.format,
        language: session.requestedLanguage,
      })
    } catch (error) {
      adapters.log('voice.transcribe.start_failed', {
        sessionId,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      })
      const failed: VoiceSession = {
        ...processing,
        status: 'failed',
        updatedAt: new Date().toISOString(),
        userMessage: 'We could not process that recording. Please record and try again.',
      }
      await adapters.store.save(failed)
      return { sessionId, status: failed.status, userMessage: failed.userMessage }
    }

    adapters.log('voice.transcribe.started', { sessionId })
    return { sessionId, status: processing.status, userMessage: processing.userMessage }
  }

  async function getStatus(sessionId: string, userId: string) {
    let session = await getSession(sessionId, userId)
    if (session.status !== 'transcribing') return publicSession(session)

    let job: Awaited<ReturnType<VoiceAdapters['getTranscription']>>
    try {
      job = await adapters.getTranscription(session.transcribeJobName)
    } catch (error) {
      adapters.log('voice.transcribe.status_failed', {
        sessionId,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      })
      return publicSession({
        ...session,
        userMessage: 'Transcription status is temporarily unavailable. Please check again shortly.',
      })
    }
    if (job.status === 'QUEUED' || job.status === 'IN_PROGRESS') return publicSession(session)
    if (job.status === 'FAILED') {
      session = {
        ...session,
        status: 'failed',
        updatedAt: new Date().toISOString(),
        userMessage: 'We could not understand that recording. Please try again or use the emergency call option.',
      }
      await adapters.store.save(session)
      adapters.log('voice.transcribe.failed', { sessionId, reason: job.reason })
      return publicSession(session)
    }
    if (!(await adapters.store.claim(sessionId, 'transcribing', 'processing'))) {
      return publicSession(await getSession(sessionId, userId))
    }
    session = { ...session, status: 'processing', updatedAt: new Date().toISOString() }

    let transcript: VoiceTranscript
    try {
      transcript = await adapters.readTranscript(session.transcriptKey)
    } catch (error) {
      adapters.log('voice.transcript.read_failed', {
        sessionId,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      })
      return saveRepeatRequired(session, 'We could not read that recording. Please try again.')
    }
    const text = transcript.text.trim()
    if (!text || text.length > 10_000) {
      return saveRepeatRequired(
        session,
        text ? 'That recording was too long to process. Please use a shorter recording.' : 'We did not hear any speech. Please repeat your response.',
      )
    }

    const language = detectedLanguage(transcript, session.requestedLanguage)
    const incoming: TriageMessage = {
      role: 'user',
      text,
      lang: language,
      at: new Date().toISOString(),
    }

    let urgentWorkflowStatus: VoiceTriageResult['urgentWorkflowStatus'] = 'not_requested'
    if (isUrgentVoiceRequest(text)) {
      try {
        await adapters.recordCheckInResponse(session.checkInId, 'help')
      } catch (error) {
        adapters.log('voice.urgent_response.record_failed', {
          sessionId,
          errorName: error instanceof Error ? error.name : 'UnknownError',
        })
      }
      try {
        await adapters.startUrgentWorkflow({
          incidentId: session.incidentId,
          userId: session.userId,
          sessionId,
        })
        urgentWorkflowStatus = 'started'
        adapters.log('voice.urgent_workflow.started', { sessionId, incidentId: session.incidentId })
      } catch (error) {
        urgentWorkflowStatus = 'failed'
        adapters.log('voice.urgent_workflow.failed', {
          sessionId,
          incidentId: session.incidentId,
          errorName: error instanceof Error ? error.name : 'UnknownError',
        })
      }
    } else if (isExplicitSafeConfirmation(text)) {
      await adapters.recordCheckInResponse(session.checkInId, 'safe')
    }

    let triage: TriageWithAnalysisResult
    try {
      triage = await adapters.triage(session.incidentId, incoming)
    } catch (error) {
      adapters.log('voice.triage.fallback', {
        sessionId,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      })
      const analysis = fallbackTriageResult(incoming)
      triage = {
        analysis,
        reply: {
          role: 'assistant',
          text: analysis.reply,
          lang: language,
          at: new Date().toISOString(),
        },
      }
    }

    const result: VoiceTriageResult = {
      transcript: text,
      detectedLanguage: language,
      intent: triage.analysis.classification,
      riskClassification: getVoiceRiskClassification(triage.analysis),
      explanation: triageExplanation(triage.analysis),
      recommendedNextResponse: triage.reply.text,
      needsClarification: triage.analysis.classification === 'ambiguous',
      urgentWorkflowStatus,
    }
    try {
      const audio = await adapters.synthesizeSpeech(triage.reply.text, language)
      const playbackKey = `voice/${sessionId}/reply.mp3`
      await adapters.savePlayback(playbackKey, audio)
      result.playbackUrl = await adapters.createPlaybackUrl(playbackKey, config.playbackExpiresSeconds)
      result.playbackExpiresInSeconds = config.playbackExpiresSeconds
    } catch (error) {
      result.audioUnavailable = true
      adapters.log('voice.polly.failed', {
        sessionId,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      })
    }

    session = {
      ...session,
      status: 'complete',
      updatedAt: new Date().toISOString(),
      result,
      userMessage: urgentWorkflowStatus === 'failed'
        ? 'Your request was understood, but we could not connect to the safety workflow. Use the emergency call option now.'
        : triage.reply.text,
    }
    await adapters.store.save(session)
    adapters.log('voice.triage.completed', {
      sessionId,
      intent: result.intent,
      detectedLanguage: language,
      urgentWorkflowStatus,
      audioUnavailable: result.audioUnavailable === true,
    })
    return publicSession(session)
  }

  async function saveRepeatRequired(session: VoiceSession, message: string) {
    const updated: VoiceSession = {
      ...session,
      status: 'repeat_required',
      updatedAt: new Date().toISOString(),
      userMessage: message,
    }
    await adapters.store.save(updated)
    adapters.log('voice.transcribe.repeat_required', { sessionId: session.sessionId })
    return publicSession(updated)
  }

  return { createSession, completeUpload, getStatus }
}

function publicSession(session: VoiceSession) {
  return {
    sessionId: session.sessionId,
    status: session.status,
    result: session.result,
    userMessage: session.userMessage,
    updatedAt: session.updatedAt,
  }
}
