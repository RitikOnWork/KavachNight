import { useRef, useState } from 'react'
import { Mic, Square } from 'lucide-react'
import { Button, Card, CardContent } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import { sendMessage } from '@/services/triageService'
import type { TriageMessage } from '@/types'

interface VoicePanelProps {
  locale: 'en' | 'hi'
}

export function VoicePanel({ locale }: VoicePanelProps) {
  const { t } = useTranslation()
  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const [listening, setListening] = useState(false)
  const [unsupported, setUnsupported] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [reply, setReply] = useState('')

  const RecognitionConstructor =
    typeof window === 'undefined' ? undefined : (window.SpeechRecognition ?? window.webkitSpeechRecognition)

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
      // TODO: Replace browser speechSynthesis with Amazon Polly for production voice.
      window.speechSynthesis.speak(utterance)
    }
  }

  function handleStart() {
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
      // TODO: Replace Web Speech API recognition with Amazon Transcribe for production voice.
      recognition.start()
    } catch {
      setListening(false)
      setUnsupported(true)
    }
  }

  function handleStop() {
    recognitionRef.current?.stop()
    setListening(false)
  }

  return (
    <div className="space-y-5">
      <div className="text-center">
        <p className="text-sm text-muted-foreground">{t('checkin.voiceDescription')}</p>
        <Button
          variant="primary"
          size="touch"
          className={`mx-auto mt-5 rounded-full ${listening ? 'animate-pulse' : ''}`}
          onClick={listening ? handleStop : handleStart}
          disabled={unsupported}
          aria-label={listening ? t('checkin.voiceListening') : t('checkin.voiceStart')}
        >
          {listening ? <Square className="mr-3 size-6" /> : <Mic className="mr-3 size-6" />}
          {listening ? t('checkin.voiceListening') : t('checkin.voiceStart')}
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
            {!('speechSynthesis' in window) && (
              <p className="mt-2 text-xs text-muted-foreground">{t('checkin.voiceFallback')}</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
