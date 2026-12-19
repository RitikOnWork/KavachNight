import { apiClient } from '@/services/apiClient'
import type { ApiResponse, UserLanguage } from '@/types'

export type VoiceSessionStatus =
  | 'awaiting_upload'
  | 'transcribing'
  | 'processing'
  | 'complete'
  | 'repeat_required'
  | 'failed'

export interface VoiceTriageResult {
  transcript: string
  detectedLanguage: UserLanguage
  intent: string
  riskClassification: 'safe' | 'needs_clarification' | 'distress' | 'unwell' | 'no_response'
  explanation: string
  recommendedNextResponse: string
  needsClarification: boolean
  urgentWorkflowStatus: 'not_requested' | 'started' | 'failed'
  playbackUrl?: string
  playbackExpiresInSeconds?: number
  audioUnavailable?: boolean
}

export interface VoiceSessionResponse {
  sessionId: string
  status: VoiceSessionStatus
  uploadUrl?: string
  uploadMethod?: 'PUT'
  uploadHeaders?: Record<string, string>
  maxAudioBytes?: number
  uploadExpiresInSeconds?: number
  result?: VoiceTriageResult
  userMessage?: string
  updatedAt?: string
}

export async function createVoiceSession(input: {
  userId: string
  incidentId: string
  language: UserLanguage
  contentType: string
}): Promise<ApiResponse<VoiceSessionResponse>> {
  return apiClient.request<VoiceSessionResponse>('/triage/voice/sessions', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function uploadVoiceAudio(
  uploadUrl: string,
  audio: Blob,
  headers: Record<string, string>,
): Promise<ApiResponse<null>> {
  try {
    const response = await fetch(uploadUrl, {
      method: 'PUT',
      headers,
      body: audio,
    })
    if (!response.ok) {
      return {
        data: null,
        error: {
          code: `UPLOAD_HTTP_${response.status}`,
          message: 'Audio upload failed. Please record and try again.',
        },
      }
    }
    return { data: null, error: null }
  } catch (error) {
    return {
      data: null,
      error: {
        code: 'UPLOAD_NETWORK_ERROR',
        message: error instanceof Error ? error.message : 'Audio upload failed.',
      },
    }
  }
}

export async function completeVoiceUpload(sessionId: string): Promise<ApiResponse<VoiceSessionResponse>> {
  return apiClient.request<VoiceSessionResponse>(`/triage/voice/sessions/${sessionId}/complete`, {
    method: 'POST',
  })
}

export async function getVoiceSession(sessionId: string): Promise<ApiResponse<VoiceSessionResponse>> {
  return apiClient.request<VoiceSessionResponse>(`/triage/voice/sessions/${sessionId}`)
}
