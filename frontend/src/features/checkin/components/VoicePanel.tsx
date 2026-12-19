import { useEffect, useRef, useState } from 'react'
import { Mic, Square } from 'lucide-react'
import { Button, Card, CardContent } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import { sendMessage } from '@/services/triageService'
import {
  completeVoiceUpload,
  createVoiceSession,
  getVoiceSession,
  uploadVoiceAudio,
  type VoiceSessionResponse,
} from '@/services/voiceService'
import type { TriageMessage, UserLanguage } from '@/types'

interface VoicePanelProps {
  locale: UserLanguage
  userId: string
  incidentId: string | null
}

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'
const POLL_INTERVAL_MS = 2000
const POLL_TIMEOUT_MS = 90_000
const AUDIO_TYPE_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']

function normalizedAudioType(type: string): string {
  return type.split(';', 1)[0].trim().toLowerCase()
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds))
}

export function VoicePanel({ locale, userId, incidentId }: VoicePanelProps) {
  const { t } = useTranslation()
  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [listening, setListening] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [unsupported, setUnsupported] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')
  const [playbackUrl, setPlaybackUrl] = useState('')

  const RecognitionConstructor =
    typeof window === 'undefined' ? undefined : (window.SpeechRecognition ?? window.webkitSpeechRecognition)

  useEffect(() => () => {
    recognitionRef.current?.stop()
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    streamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  async function handleReply(text: string) {
    const message: TriageMessage = {
      role: 'user',
      text,
      lang: locale,
      at: new Date().toISOString(),
    }
    const response = await sendMessage(message)
    const replyText = response.data?.text ?? t('checkin.voiceError')
    setReply(replyText)

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(replyText)
      utterance.lang = locale === 'hi' ? 'hi-IN' : 'en-IN'
      window.speechSynthesis.speak(utterance)
    }
  }

  function handleBrowserRecognition() {
    if (!RecognitionConstructor) {
      setUnsupported(true)
      return
    }

    try {
      const recognition = new RecognitionConstructor()
      recognition.lang = locale === 'hi' ? 'hi-IN' : 'en-IN'
      recognition.continuous = false
      recognition.interimResults = false
      recognition.onresult = (event) => {
        const text = event.results[0][0].transcript
        setTranscript(text)
        void handleReply(text)
      }
      recognition.onerror = () => {
        setListening(false)
        setUnsupported(true)
      }
      recognition.onend = () => setListening(false)
      recognitionRef.current = recognition
      setListening(true)
      recognition.start()
    } catch {
      setListening(false)
      setUnsupported(true)
    }
  }

  async function processRecording(audio: Blob, contentType: string) {
    if (!incidentId) {
      setError(t('checkin.voiceNoIncident'))
      return
    }

    setProcessing(true)
    setError('')
    setTranscript('')
    setReply('')
    setPlaybackUrl('')
    try {
      const sessionResponse = await createVoiceSession({ userId, incidentId, language: locale, contentType })
      if (sessionResponse.error || !sessionResponse.data?.uploadUrl) {
        throw new Error(sessionResponse.error?.message ?? t('checkin.voiceError'))
      }
      const session = sessionResponse.data
      const uploadUrl = session.uploadUrl
      if (!uploadUrl) throw new Error(t('checkin.voiceError'))
      if (audio.size > (session.maxAudioBytes ?? 10 * 1024 * 1024)) {
        throw new Error(t('checkin.voiceTooLarge'))
      }

      const uploadResponse = await uploadVoiceAudio(
        uploadUrl,
        audio,
        session.uploadHeaders ?? { 'Content-Type': contentType },
      )
      if (uploadResponse.error) throw new Error(uploadResponse.error.message)

      const completeResponse = await completeVoiceUpload(session.sessionId)
      if (completeResponse.error || !completeResponse.data) {
        throw new Error(completeResponse.error?.message ?? t('checkin.voiceError'))
      }

      let result: VoiceSessionResponse = completeResponse.data
      const deadline = Date.now() + POLL_TIMEOUT_MS
      while (result.status === 'transcribing' || result.status === 'processing') {
        if (Date.now() >= deadline) throw new Error(t('checkin.voiceTimeout'))
        await wait(POLL_INTERVAL_MS)
        const statusResponse = await getVoiceSession(session.sessionId)
        if (statusResponse.error || !statusResponse.data) {
          throw new Error(statusResponse.error?.message ?? t('checkin.voiceError'))
        }
        result = statusResponse.data
      }

      if (result.status === 'complete' && result.result) {
        setTranscript(result.result.transcript)
        setReply(result.result.recommendedNextResponse)
        setPlaybackUrl(result.result.playbackUrl ?? '')
        if (result.result.urgentWorkflowStatus === 'failed') {
          setError(t('checkin.voiceWorkflowError'))
        } else if (result.result.audioUnavailable) {
          setError(t('checkin.voiceAudioUnavailable'))
        }
      } else {
        setError(
          result.status === 'repeat_required' ? t('checkin.voiceRepeat') : t('checkin.voiceProcessingFailed'),
        )
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('checkin.voiceError'))
    } finally {
      setProcessing(false)
    }
  }

  async function handleRecorderStart() {
    if (!incidentId) {
      setError(t('checkin.voiceNoIncident'))
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setUnsupported(true)
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = AUDIO_TYPE_CANDIDATES.find((candidate) => MediaRecorder.isTypeSupported(candidate))
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data)
      }
      recorder.onerror = () => {
        setListening(false)
        setError(t('checkin.voiceError'))
        stream.getTracks().forEach((track) => track.stop())
      }
      recorder.onstop = () => {
        setListening(false)
        stream.getTracks().forEach((track) => track.stop())
        streamRef.current = null
        const audio = new Blob(chunksRef.current, { type: recorder.mimeType })
        chunksRef.current = []
        if (!audio.size) {
          setError(t('checkin.voiceRepeat'))
          return
        }
        void processRecording(audio, normalizedAudioType(recorder.mimeType))
      }
      recorderRef.current = recorder
      setError('')
      setUnsupported(false)
      setListening(true)
      recorder.start()
    } catch {
      setListening(false)
      setUnsupported(true)
      setError(t('checkin.voiceMicrophoneError'))
    }
  }

  function handleStart() {
    if (USE_MOCK) {
      handleBrowserRecognition()
      return
    }
    void handleRecorderStart()
  }

  function handleStop() {
    if (USE_MOCK) recognitionRef.current?.stop()
    else if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    setListening(false)
  }

  const voiceUnavailable = unsupported || (!USE_MOCK && !incidentId)

  return (
    <div className="space-y-5">
      <div className="text-center">
        <p className="text-sm text-muted-foreground">{t('checkin.voiceDescription')}</p>
        <Button
          variant="primary"
          size="touch"
          className={`mx-auto mt-5 rounded-full ${listening ? 'animate-pulse' : ''}`}
          onClick={listening ? handleStop : handleStart}
          disabled={voiceUnavailable || processing}
          aria-label={listening ? t('checkin.voiceListening') : t('checkin.voiceStart')}
        >
          {listening ? <Square className="mr-3 size-6" /> : <Mic className="mr-3 size-6" />}
          {listening ? t('checkin.voiceListening') : processing ? t('checkin.voiceProcessing') : t('checkin.voiceStart')}
        </Button>
      </div>

      {listening && (
        <div className="flex h-16 items-center justify-center gap-2" aria-hidden="true">
          {[14, 28, 42, 24, 36, 18, 30].map((height, index) => (
            <span
              key={height}
              className="w-1.5 rounded-full bg-accent animate-pulse"
              style={{ height, animationDelay: `${index * 90}ms` }}
            />
          ))}
        </div>
      )}

      {unsupported && (
        <Card variant="glass">
          <CardContent className="p-4 text-sm text-muted-foreground">{t('checkin.voiceUnsupported')}</CardContent>
        </Card>
      )}

      {!USE_MOCK && !incidentId && (
        <Card variant="glass">
          <CardContent className="p-4 text-sm text-muted-foreground">{t('checkin.voiceNoIncident')}</CardContent>
        </Card>
      )}

      {error && (
        <Card variant="glass">
          <CardContent className="p-4 text-sm text-muted-foreground">{error}</CardContent>
        </Card>
      )}

      {transcript && (
        <Card variant="glass">
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{t('checkin.voiceTranscript')}</p>
            <p className="mt-2 text-sm">{transcript}</p>
          </CardContent>
        </Card>
      )}

      {reply && (
        <Card variant="glass">
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{t('checkin.voiceReply')}</p>
            <p className="mt-2 text-sm">{reply}</p>
            {playbackUrl ? (
              <audio ref={audioRef} controls src={playbackUrl} className="mt-3 w-full" aria-label={t('checkin.voicePlayback')} />
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">{t('checkin.voiceFallback')}</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
