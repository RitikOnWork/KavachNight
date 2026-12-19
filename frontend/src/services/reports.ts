import { apiClient } from '@/services/apiClient'
import type { ApiResponse, EmergencyReport, Report } from '@/types'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

export async function getReports(): Promise<ApiResponse<Report[]>> {
  if (USE_MOCK) {
    const { getMockReports } = await import('@/mocks/data')
    return { data: getMockReports(), error: null }
  }

  // TODO: GET /reports
  return apiClient.request<Report[]>('/reports')
}

export async function getEmergencyReport(id: string): Promise<ApiResponse<EmergencyReport>> {
  if (USE_MOCK) {
    const { getMockEmergencyReport } = await import('@/mocks/data')
    const report = getMockEmergencyReport()
    return report.id === id
      ? { data: report, error: null }
      : { data: null, error: { code: 'NOT_FOUND', message: 'Report not found' } }
  }

  // TODO: GET /reports/{id}
  return apiClient.request<EmergencyReport>(`/reports/${id}`)
}
