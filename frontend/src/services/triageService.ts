import en from '@/i18n/en.json'
import hi from '@/i18n/hi.json'
import { apiClient } from '@/services/apiClient'
import type { ApiResponse, TriageMessage } from '@/types'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

function getText(dictionary: Record<string, unknown>, key: string): string {
  const value = key.split('.').reduce<unknown>((current, segment) => {
    if (typeof current !== 'object' || current === null) return undefined
    return (current as Record<string, unknown>)[segment]
  }, dictionary)
  return typeof value === 'string' ? value : key
}

export async function sendMessage(message: TriageMessage): Promise<ApiResponse<TriageMessage>> {
  if (USE_MOCK) {
    const dictionary = message.lang === 'hi' ? hi : en
    return {
      data: {
        role: 'assistant',
        text: getText(dictionary, 'checkin.triageReply'),
        lang: message.lang,
        at: new Date().toISOString(),
      },
      error: null,
    }
  }

  // TODO: POST /triage/message
  return apiClient.request<TriageMessage>('/triage/message', {
    method: 'POST',
    body: JSON.stringify(message),
  })
}
