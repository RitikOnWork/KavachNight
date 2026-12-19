import { apiClient } from '@/services/apiClient'
import type { ApiResponse, NotificationPreferences, TriageMessage } from '@/types'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

export async function getNotificationPreferences(userId: string): Promise<ApiResponse<NotificationPreferences>> {
  if (USE_MOCK) {
    return {
      data: {
        push: true,
        sms: true,
        call: true,
        email: true,
        caregiverAlerts: true,
        escalationDelayMinutes: 5,
        snoozeDurationMinutes: 15,
        quietHours: { start: '23:00', end: '07:00' },
      },
      error: null,
    }
  }

  // TODO: GET /notifications/{userId}/preferences
  return apiClient.request<NotificationPreferences>(`/notifications/${userId}/preferences`)
}

export async function saveNotificationPreferences(
  userId: string,
  preferences: NotificationPreferences,
): Promise<ApiResponse<NotificationPreferences>> {
  if (USE_MOCK) {
    return { data: preferences, error: null }
  }

  // TODO: PUT /notifications/{userId}/preferences
  return apiClient.request<NotificationPreferences>(`/notifications/${userId}/preferences`, {
    method: 'PUT',
    body: JSON.stringify(preferences),
  })
}

export async function sendTriageMessage(
  incidentId: string,
  message: TriageMessage,
): Promise<ApiResponse<TriageMessage>> {
  if (USE_MOCK) {
    return { data: message, error: null }
  }

  // TODO: POST /triage/message
  return apiClient.request<TriageMessage>('/triage/message', {
    method: 'POST',
    body: JSON.stringify({ incidentId, message }),
  })
}
