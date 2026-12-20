import { describe, expect, it } from 'vitest'
import { fallbackTriageResult } from '../src/ai/strandsTriage'
import { createVoiceService, MAX_VOICE_AUDIO_BYTES, type VoiceAdapters, type VoiceSession } from '../src/services/voiceService'

function makeFixture(options: {
  transcript?: string
  languageCode?: string
  transcribeStatus?: 'QUEUED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED'
  pollyFails?: boolean
  triageFails?: boolean
  audio?: { contentLength?: number; contentType?: string }
  incidentBelongsToUser?: boolean
} = {}) {
  const sessions = new Map<string, VoiceSession>()
  const state = {
    recordedResponses: [] as string[],
    urgentWorkflowStarts: [] as string[],
    logs: [] as string[],
    uploadedAudio: options.audio ?? { contentLength: 100, contentType: 'audio/webm' },
  }
  const adapters: VoiceAdapters = {
    store: {
      async create(session) {
        sessions.set(session.sessionId, session)
      },
      async get(sessionId) {
        return sessions.get(sessionId)
      },
      async save(session) {
        sessions.set(session.sessionId, session)
      },
      async claim(sessionId, expected, next) {
        const session = sessions.get(sessionId)
        if (!session || session.status !== expected) return false
        sessions.set(sessionId, { ...session, status: next })
        return true
      },
    },
    async verifyIncidentUser() {
      return options.incidentBelongsToUser ?? true
    },
    async createVoiceCheckIn() {
      return 'checkin-test'
    },
    async createUploadUrl() {
      return 'https://private-upload.invalid/signed'
    },
    async headAudio() {
      return state.uploadedAudio
    },
    async startTranscription() {},
    async getTranscription() {
      return { status: options.transcribeStatus ?? 'COMPLETED' }
    },
    async readTranscript() {
      return { text: options.transcript ?? 'Please help me', languageCode: options.languageCode ?? 'en-IN' }
    },
    async triage(_incidentId, message) {
      if (options.triageFails) throw new Error('bedrock unavailable')
      const analysis = fallbackTriageResult(message)
      return {
        analysis,
        reply: {
          role: 'assistant',
          text: analysis.reply,
          lang: message.lang,
          at: new Date().toISOString(),
        },
      }
    },
    async recordCheckInResponse(_checkInId, response) {
      state.recordedResponses.push(response)
    },
    async startUrgentWorkflow(input) {
      state.urgentWorkflowStarts.push(input.sessionId)
    },
    async synthesizeSpeech() {
      if (options.pollyFails) throw new Error('polly unavailable')
      return new Uint8Array([1, 2, 3])
    },
    async savePlayback() {},
    async createPlaybackUrl() {
      return 'https://private-playback.invalid/signed'
    },
    log(event) {
      state.logs.push(event)
    },
  }
  const service = createVoiceService(adapters, {
    uploadExpiresSeconds: 600,
    playbackExpiresSeconds: 300,
    maxAudioBytes: MAX_VOICE_AUDIO_BYTES,
    retentionDays: 7,
  })
  return { service, state, sessions }
}

async function submitRecording(
  fixture: ReturnType<typeof makeFixture>,
  overrides: Record<string, unknown> = {},
) {
  const started = await fixture.service.createSession({
    userId: 'user-1',
    incidentId: 'incident-1',
    language: 'en',
    contentType: 'audio/webm',
    ...overrides,
  })
  await fixture.service.completeUpload(started.sessionId, 'user-1')
  return { sessionId: started.sessionId, result: await fixture.service.getStatus(started.sessionId, 'user-1') }
}

describe('Kavach Voice', () => {
  it('transcribes and triages English voice input', async () => {
    const fixture = makeFixture({ transcript: 'Please help me', languageCode: 'en-IN' })
    const { result } = await submitRecording(fixture)
    expect(result.status).toBe('complete')
    expect(result.result?.transcript).toBe('Please help me')
    expect(result.result?.detectedLanguage).toBe('en')
  })

  it('returns the encryption header required by the signed S3 upload', async () => {
    const fixture = makeFixture()
    const session = await fixture.service.createSession({
      userId: 'user-1',
      incidentId: 'incident-1',
      language: 'en',
      contentType: 'audio/webm',
    })
    expect(session.uploadHeaders).toEqual({
      'Content-Type': 'audio/webm',
      'x-amz-server-side-encryption': 'AES256',
    })
  })

  it('transcribes and triages Hindi voice input', async () => {
    const fixture = makeFixture({ transcript: 'मुझे मदद चाहिए', languageCode: 'hi-IN' })
    const { result } = await submitRecording(fixture, { language: 'hi' })
    expect(result.result?.transcript).toBe('मुझे मदद चाहिए')
    expect(result.result?.detectedLanguage).toBe('hi')
  })

  it('starts the authorized workflow immediately for a clear SOS', async () => {
    const fixture = makeFixture({ transcript: 'SOS, please call an ambulance' })
    const { result } = await submitRecording(fixture)
    expect(result.result?.urgentWorkflowStatus).toBe('started')
    expect(fixture.state.recordedResponses).toEqual(['help'])
    expect(fixture.state.urgentWorkflowStarts).toHaveLength(1)
  })

  it('records an explicit safe confirmation for deterministic policy evaluation', async () => {
    const fixture = makeFixture({ transcript: "I'm safe and warm" })
    const { result } = await submitRecording(fixture)
    expect(result.result?.riskClassification).toBe('safe')
    expect(fixture.state.recordedResponses).toEqual(['safe'])
    expect(fixture.state.urgentWorkflowStarts).toHaveLength(0)
  })

  it('classifies a report of extreme cold', async () => {
    const fixture = makeFixture({ transcript: "I'm feeling extremely cold" })
    const { result } = await submitRecording(fixture)
    expect(result.result?.intent).toBe('cold')
  })

  it('classifies breathing difficulty as urgent distress', async () => {
    const fixture = makeFixture({ transcript: "I can't breathe" })
    const { result } = await submitRecording(fixture)
    expect(result.result?.intent).toBe('breathing_difficulty')
    expect(result.result?.urgentWorkflowStatus).toBe('started')
  })

  it('requests clarification for an unclear transcript without treating it as safe', async () => {
    const fixture = makeFixture({ transcript: 'Maybe, I do not know' })
    const { result } = await submitRecording(fixture)
    expect(result.result?.needsClarification).toBe(true)
    expect(result.result?.riskClassification).toBe('needs_clarification')
    expect(fixture.state.recordedResponses).toHaveLength(0)
  })

  it('requests the user to repeat an empty transcription', async () => {
    const fixture = makeFixture({ transcript: '' })
    const { result } = await submitRecording(fixture)
    expect(result.status).toBe('repeat_required')
    expect(result.userMessage).toContain('did not hear')
  })

  it('returns a retry message when Transcribe fails', async () => {
    const fixture = makeFixture({ transcribeStatus: 'FAILED' })
    const started = await fixture.service.createSession({
      userId: 'user-1', incidentId: 'incident-1', language: 'en', contentType: 'audio/webm',
    })
    await fixture.service.completeUpload(started.sessionId, 'user-1')
    const result = await fixture.service.getStatus(started.sessionId, 'user-1')
    expect(result.status).toBe('failed')
    expect(result.userMessage).toContain('try again')
  })

  it('returns the text reply if Polly fails', async () => {
    const fixture = makeFixture({ transcript: "I'm safe and warm", pollyFails: true })
    const { result } = await submitRecording(fixture)
    expect(result.result?.recommendedNextResponse).toContain('safe')
    expect(result.result?.audioUnavailable).toBe(true)
    expect(result.result?.playbackUrl).toBeUndefined()
  })

  it('falls back to deterministic triage when Bedrock/Strands is unavailable', async () => {
    const fixture = makeFixture({ transcript: "I'm safe and warm", triageFails: true })
    const { result } = await submitRecording(fixture)
    expect(result.status).toBe('complete')
    expect(result.result?.intent).toBe('safe')
  })

  it('does not authorize workflow actions from an AI recommendation alone', async () => {
    const fixture = makeFixture({ transcript: 'I feel cold' })
    const { result } = await submitRecording(fixture)
    expect(result.result?.intent).toBe('cold')
    expect(result.result?.urgentWorkflowStatus).toBe('not_requested')
    expect(fixture.state.urgentWorkflowStarts).toHaveLength(0)
  })

  it('handles contradictory Hindi and Hinglish urgent wording safely', async () => {
    const fixture = makeFixture({ transcript: 'मैं सुरक्षित हूँ लेकिन मुझे मदद चाहिए', languageCode: 'hi-IN' })
    const { result } = await submitRecording(fixture, { language: 'hi' })
    expect(result.result?.urgentWorkflowStatus).toBe('started')
  })

  it('does not start an urgent workflow for a negated emergency sentence', async () => {
    const fixture = makeFixture({ transcript: 'Please do not call an ambulance, I am safe' })
    const { result } = await submitRecording(fixture)
    expect(result.result?.urgentWorkflowStatus).toBe('not_requested')
  })

  it('rejects unsupported upload formats', async () => {
    const fixture = makeFixture()
    await expect(
      fixture.service.createSession({
        userId: 'user-1', incidentId: 'incident-1', language: 'en', contentType: 'application/octet-stream',
      }),
    ).rejects.toThrow('Unsupported audio format')
  })

  it('rejects a session for an incident owned by a different user', async () => {
    const fixture = makeFixture({ incidentBelongsToUser: false })
    await expect(
      fixture.service.createSession({
        userId: 'user-1', incidentId: 'incident-other', language: 'en', contentType: 'audio/webm',
      }),
    ).rejects.toThrow('does not belong')
  })

  it('does not allow a different user to retrieve or complete a voice session', async () => {
    const fixture = makeFixture()
    const started = await fixture.service.createSession({
      userId: 'user-1',
      incidentId: 'incident-1',
      language: 'en',
      contentType: 'audio/webm',
    })
    await expect(fixture.service.completeUpload(started.sessionId, 'user-other')).rejects.toThrow('not found')
    await expect(fixture.service.getStatus(started.sessionId, 'user-other')).rejects.toThrow('not found')
  })

  it('rejects missing, empty, oversized and mismatched audio uploads', async () => {
    const missing = makeFixture({ audio: { contentLength: 0, contentType: 'audio/webm' } })
    const startedMissing = await missing.service.createSession({
      userId: 'user-1', incidentId: 'incident-1', language: 'en', contentType: 'audio/webm',
    })
    await expect(missing.service.completeUpload(startedMissing.sessionId, 'user-1')).rejects.toThrow('missing or empty')

    const oversized = makeFixture({ audio: { contentLength: MAX_VOICE_AUDIO_BYTES + 1, contentType: 'audio/webm' } })
    const startedOversized = await oversized.service.createSession({
      userId: 'user-1', incidentId: 'incident-1', language: 'en', contentType: 'audio/webm',
    })
    await expect(oversized.service.completeUpload(startedOversized.sessionId, 'user-1')).rejects.toThrow('exceeds')

    const mismatch = makeFixture({ audio: { contentLength: 100, contentType: 'audio/mpeg' } })
    const startedMismatch = await mismatch.service.createSession({
      userId: 'user-1', incidentId: 'incident-1', language: 'en', contentType: 'audio/webm',
    })
    await expect(mismatch.service.completeUpload(startedMismatch.sessionId, 'user-1')).rejects.toThrow('does not match')
  })
})
