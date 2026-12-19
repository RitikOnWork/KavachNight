import { apiClient } from '@/services/apiClient'
import type { ApiResponse, CheckInRequest, CheckInResponse } from '@/types'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

export async function sendCheckin(request: CheckInRequest): Promise<ApiResponse<CheckInResponse>> {
  if (USE_MOCK) {
    return {
      data: {
        id: `checkin-${Date.now()}`,
        status: 'sent',
        sentAt: new Date().toISOString(),
      },
      error: null,
    }
  }

  // TODO: POST /checkin
  return apiClient.request<CheckInResponse>('/checkin', {
    method: 'POST',
    body: JSON.stringify(request),
  })
}
