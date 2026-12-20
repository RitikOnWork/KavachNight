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

export async function getCurrentEnvironmentalConditions(userId: string) {
  return apiClient.request<EnvironmentalReading | { available: false }>(`/environment/${userId}/current`)
}

export async function refreshOutdoorConditions(userId: string) {
  return apiClient.request<EnvironmentalReading>(`/environment/${userId}/outdoor`)
}

export async function submitIndoorTelemetry(userId: string, telemetry: Record<string, unknown>) {
  return apiClient.request<EnvironmentalReading>(`/environment/${userId}/telemetry`, {
    method: 'POST',
    body: JSON.stringify(telemetry),
  })
}

export async function getEnvironmentalAnomalies(userId: string) {
  return apiClient.request<unknown[]>(`/environment/${userId}/anomalies`)
}

export async function getCombinedEnvironmentalRisk(userId: string) {
  return apiClient.request<unknown>(`/environment/${userId}/risk`)
}
