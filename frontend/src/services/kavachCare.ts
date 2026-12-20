import { apiClient } from '@/services/apiClient'
import type { ApiResponse, KavachCareReport } from '@/types'

export function generateKavachCare(userId: string, period?: { periodStart: string; periodEnd: string }) {
  return apiClient.request<KavachCareReport>(`/care/${userId}/generate`, {
    method: 'POST',
    body: JSON.stringify(period ?? {}),
  })
}

export function getLatestKavachCare(userId: string): Promise<ApiResponse<KavachCareReport>> {
  return apiClient.request<KavachCareReport>(`/care/${userId}/latest`)
}

export function getKavachCareHistory(userId: string): Promise<ApiResponse<KavachCareReport[]>> {
  return apiClient.request<KavachCareReport[]>(`/care/${userId}/history`)
}

export function getKavachCareReport(userId: string, id: string): Promise<ApiResponse<KavachCareReport>> {
  return apiClient.request<KavachCareReport>(`/care/${userId}/reports/${id}`)
}

export function updateKavachCareAction(
  userId: string,
  reportId: string,
  actionId: string,
  status: 'pending' | 'completed' | 'dismissed',
) {
  return apiClient.request<KavachCareReport>(
    `/care/${userId}/reports/${reportId}/actions/${actionId}`,
    { method: 'PUT', body: JSON.stringify({ status }) },
  )
}
