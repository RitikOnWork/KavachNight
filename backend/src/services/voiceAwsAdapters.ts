import { S3Client, HeadObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { PollyClient, SynthesizeSpeechCommand } from '@aws-sdk/client-polly'
import {
  GetTranscriptionJobCommand,
  type LanguageCode as TranscribeLanguageCode,
  StartTranscriptionJobCommand,
  TranscribeClient,
} from '@aws-sdk/client-transcribe'
import { GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { SFNClient, StartExecutionCommand } from '@aws-sdk/client-sfn'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { ddb } from '../shared/dynamoClient'
import { env } from '../shared/env'
import { HttpError } from '../shared/http'
import { getIncident } from './incidentService'
import { sendCheckIn, recordResponse } from './checkinService'
import { triageWithAnalysis } from './triageService'
import { VoiceSession, VoiceSessionStore, VoiceTranscript, createVoiceService } from './voiceService'

const s3 = new S3Client({ region: env.region })
const transcribe = new TranscribeClient({ region: env.region })
const polly = new PollyClient({ region: env.region })
const stepFunctions = new SFNClient({ region: env.region })

const store: VoiceSessionStore = {
  async create(session) {
    await ddb.send(new PutCommand({ TableName: env.tables.voiceSessions, Item: session }))
  },
  async get(sessionId) {
    const result = await ddb.send(
      new GetCommand({ TableName: env.tables.voiceSessions, Key: { sessionId } }),
    )
    return result.Item as VoiceSession | undefined
  },
  async save(session) {
    await ddb.send(new PutCommand({ TableName: env.tables.voiceSessions, Item: session }))
  },
  async claim(sessionId, expected, next) {
    try {
      await ddb.send(
        new UpdateCommand({
          TableName: env.tables.voiceSessions,
          Key: { sessionId },
          UpdateExpression: 'SET #status = :next, updatedAt = :updatedAt',
          ConditionExpression: '#status = :expected',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: {
            ':expected': expected,
            ':next': next,
            ':updatedAt': new Date().toISOString(),
          },
        }),
      )
      return true
    } catch (error) {
      if (error instanceof Error && error.name === 'ConditionalCheckFailedException') return false
      throw error
    }
  },
}

function log(event: string, fields: Record<string, string | number | boolean | undefined>): void {
  // Keep the transcript and audio content out of logs.
  console.info(JSON.stringify({ event, ...fields, at: new Date().toISOString() }))
}

const adapters = {
  store,
  async verifyIncidentUser(userId: string, incidentId: string) {
    try {
      const incident = await getIncident(incidentId)
      return incident.userId === userId && incident.resolution === undefined
    } catch (error) {
      if (error instanceof HttpError && error.statusCode === 404) return false
      throw error
    }
  },
  async createVoiceCheckIn(userId: string, incidentId: string, language: 'en' | 'hi') {
    const checkIn = await sendCheckIn({ userId, incidentId, channel: 'call', language })
    return checkIn.id
  },
  async createUploadUrl(key: string, contentType: string, expiresIn: number) {
    return getSignedUrl(
      s3,
      new PutObjectCommand({
        Bucket: env.voiceBucket,
        Key: key,
        ContentType: contentType,
        ServerSideEncryption: 'AES256',
      }),
      { expiresIn },
    )
  },
  async headAudio(key: string) {
    try {
      const result = await s3.send(new HeadObjectCommand({ Bucket: env.voiceBucket, Key: key }))
      return { contentLength: result.ContentLength, contentType: result.ContentType }
    } catch (error) {
      if (error instanceof Error && (error.name === 'NotFound' || error.name === 'NoSuchKey')) return undefined
      throw error
    }
  },
  async startTranscription(input: {
    jobName: string
    audioKey: string
    transcriptKey: string
    format: 'webm' | 'wav' | 'mp3' | 'mp4' | 'm4a' | 'ogg' | 'flac' | 'amr'
    language: 'en' | 'hi' | 'auto'
  }) {
    const languageInput =
      input.language === 'auto'
        ? { IdentifyLanguage: true as const, LanguageOptions: ['en-IN', 'hi-IN'] as TranscribeLanguageCode[] }
        : { LanguageCode: input.language === 'hi' ? ('hi-IN' as const) : ('en-IN' as const) }
    await transcribe.send(
      new StartTranscriptionJobCommand({
        TranscriptionJobName: input.jobName,
        MediaFormat: input.format,
        Media: { MediaFileUri: `s3://${env.voiceBucket}/${input.audioKey}` },
        OutputBucketName: env.voiceBucket,
        OutputKey: input.transcriptKey,
        JobExecutionSettings: env.voiceTranscribeRoleArn
          ? { DataAccessRoleArn: env.voiceTranscribeRoleArn }
          : undefined,
        ...languageInput,
      }),
    )
  },
  async getTranscription(jobName: string) {
    const response = await transcribe.send(
      new GetTranscriptionJobCommand({ TranscriptionJobName: jobName }),
    )
    const job = response.TranscriptionJob
    const status = job?.TranscriptionJobStatus
    if (status !== 'QUEUED' && status !== 'IN_PROGRESS' && status !== 'COMPLETED' && status !== 'FAILED') {
      throw new Error('Transcribe returned an unknown job status')
    }
    return { status, reason: job?.FailureReason }
  },
  async readTranscript(key: string): Promise<VoiceTranscript> {
    const response = await s3.send(new GetObjectCommand({ Bucket: env.voiceBucket, Key: key }))
    if (!response.Body) throw new Error('Transcription output object is empty')
    const data = JSON.parse(await response.Body.transformToString()) as {
      results?: { transcripts?: { transcript?: string }[] }
      jobName?: string
      language_code?: string
    }
    return {
      text: data.results?.transcripts?.[0]?.transcript ?? '',
      languageCode: data.language_code,
    }
  },
  triage: triageWithAnalysis,
  async recordCheckInResponse(checkInId: string, response: 'safe' | 'help') {
    await recordResponse(checkInId, response)
  },
  async startUrgentWorkflow(input: { incidentId: string; userId: string; sessionId: string }) {
    if (!env.stateMachineArn) throw new Error('Escalation state machine is not configured')
    try {
      await stepFunctions.send(
        new StartExecutionCommand({
          stateMachineArn: env.stateMachineArn,
          name: `voice-${input.sessionId}`,
          input: JSON.stringify({
            incidentId: input.incidentId,
            userId: input.userId,
            slaSeconds: env.defaults.slaSeconds,
            urgentHelpRequested: true,
          }),
        }),
      )
    } catch (error) {
      if (error instanceof Error && error.name === 'ExecutionAlreadyExists') return
      throw error
    }
  },
  async synthesizeSpeech(text: string, language: 'en' | 'hi') {
    const result = await polly.send(
      new SynthesizeSpeechCommand({
        Text: text.slice(0, 1000),
        TextType: 'text',
        OutputFormat: 'mp3',
        VoiceId: 'Kajal',
        LanguageCode: language === 'hi' ? 'hi-IN' : 'en-IN',
        Engine: 'neural',
      }),
    )
    if (!result.AudioStream) throw new Error('Polly returned no audio')
    return result.AudioStream.transformToByteArray()
  },
  async savePlayback(key: string, audio: Uint8Array) {
    await s3.send(
      new PutObjectCommand({
        Bucket: env.voiceBucket,
        Key: key,
        Body: audio,
        ContentType: 'audio/mpeg',
        ServerSideEncryption: 'AES256',
      }),
    )
  },
  async createPlaybackUrl(key: string, expiresIn: number) {
    return getSignedUrl(
      s3,
      new GetObjectCommand({ Bucket: env.voiceBucket, Key: key }),
      { expiresIn },
    )
  },
  log,
}

export const voiceService = createVoiceService(adapters, {
  uploadExpiresSeconds: env.voiceUploadExpiresSeconds,
  playbackExpiresSeconds: env.voicePlaybackExpiresSeconds,
  maxAudioBytes: env.voiceMaxAudioBytes,
  retentionDays: env.voiceRetentionDays,
})
