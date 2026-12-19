import { useState } from 'react'
import { Send } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import { sendMessage } from '@/services/triageService'
import type { TriageMessage } from '@/types'

interface ChatPanelProps {
  locale: 'en' | 'hi'
}

export function ChatPanel({ locale }: ChatPanelProps) {
  const { t } = useTranslation()
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<TriageMessage[]>([
    {
      role: 'assistant',
      text: t('checkin.chatWelcome'),
      lang: locale,
      at: '',
    },
  ])
  const [sending, setSending] = useState(false)

  const quickReplies = [t('checkin.quickReplySafe'), t('checkin.quickReplyCold'), t('checkin.quickReplyHelp')]

  async function handleSend(text: string) {
    const trimmed = text.trim()
    if (!trimmed || sending) return

    const userMessage: TriageMessage = {
      role: 'user',
      text: trimmed,
      lang: locale,
      at: new Date().toISOString(),
    }
    setMessages((current) => [...current, userMessage])
    setInput('')
    setSending(true)

    const response = await sendMessage(userMessage)
    setSending(false)

    if (response.data) {
      const assistantMessage = response.data
      setMessages((current) => [...current, assistantMessage])
    } else {
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          text: t('checkin.chatError'),
          lang: locale,
          at: new Date().toISOString(),
        },
      ])
    }
  }

  return (
    <div className="space-y-4">
      <div
        className="h-[360px] space-y-3 overflow-y-auto rounded-xl border border-border/60 bg-background/40 p-4"
        aria-live="polite"
      >
        {messages.map((message, index) => (
          <div
            key={`${message.at}-${index}`}
            className={`max-w-[86%] rounded-2xl px-4 py-3 text-sm ${
              message.role === 'user'
                ? 'ml-auto bg-primary text-primary-foreground'
                : 'mr-auto border border-border/60 bg-elevated/60'
            }`}
          >
            {message.text}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {quickReplies.map((reply) => (
          <Button key={reply} variant="outline" size="sm" onClick={() => void handleSend(reply)}>
            {reply}
          </Button>
        ))}
      </div>

      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void handleSend(input)
        }}
      >
        <Input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={t('checkin.chatPlaceholder')}
          aria-label={t('checkin.chatPlaceholder')}
        />
        <Button type="submit" size="icon" disabled={sending} aria-label={t('checkin.send')}>
          <Send className="size-4" />
        </Button>
      </form>
    </div>
  )
}
