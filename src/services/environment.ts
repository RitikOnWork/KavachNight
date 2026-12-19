import { apiClient } from '@/services/apiClient'
import type { ApiResponse, EnvironmentalAlert, EnvironmentalReading } from '@/types'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

export async function getEnvironmentalAlerts(): Promise<ApiResponse<EnvironmentalAlert[]>> {
  if (USE_MOCK) {
    const { getMockEnvironmentalAlerts } = await import('@/mocks/data')
    return { data: getMockEnvironmentalAlerts(), error: null }
  }

  // TODO: GET /environment/alerts
  return apiClient.request<EnvironmentalAlert[]>('/environment/alerts')
}

export async function getEnvironmentalHistory(userId: string): Promise<ApiResponse<EnvironmentalReading[]>> {
  if (USE_MOCK) {
    const { getMockEnvironmentalHistory } = await import('@/mocks/data')
    return { data: getMockEnvironmentalHistory(userId), error: null }
  }

  // TODO: GET /environment/{userId}
  return apiClient.request<EnvironmentalReading[]>(`/environment/${userId}`)
}
