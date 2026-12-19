import { apiClient } from '@/services/apiClient'
import { useSimulationStore } from '@/store/simulationStore'
import type { ApiResponse, DashboardMetrics } from '@/types'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

export async function getDashboardMetrics(): Promise<ApiResponse<DashboardMetrics>> {
  if (USE_MOCK) {
    const { getMockDashboardMetrics } = await import('@/mocks/data')
    await new Promise((resolve) => setTimeout(resolve, 180))
    const metrics = getMockDashboardMetrics()
    const simulatedIncident = useSimulationStore.getState().simulatedIncident
    if (simulatedIncident) {
      metrics.activeIncidents += 1
      if (simulatedIncident.severity === 'critical') metrics.criticalIncidents += 1
    }
    return { data: metrics, error: null }
  }

  // TODO: GET /dashboard/metrics
  return apiClient.request<DashboardMetrics>('/dashboard/metrics')
}
