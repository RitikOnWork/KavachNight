import { apiClient } from '@/services/apiClient'
import { useSimulationStore } from '@/store/simulationStore'
import { EscalationStage, type ApiResponse, type Incident } from '@/types'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

export async function getIncidents(): Promise<ApiResponse<Incident[]>> {
  if (USE_MOCK) {
    const { getMockIncidents } = await import('@/mocks/data')
    await new Promise((resolve) => setTimeout(resolve, 180))
    const simulatedIncident = useSimulationStore.getState().simulatedIncident
    return {
      data: simulatedIncident ? [simulatedIncident, ...getMockIncidents()] : getMockIncidents(),
      error: null,
    }
  }

  // TODO: GET /incidents
  return apiClient.request<Incident[]>('/incidents')
}

export async function getIncident(id: string): Promise<ApiResponse<Incident>> {
  if (USE_MOCK) {
    const { getMockIncidents } = await import('@/mocks/data')
    await new Promise((resolve) => setTimeout(resolve, 180))
    const simulatedIncident = useSimulationStore.getState().simulatedIncident
    const incident =
      (simulatedIncident?.id === id ? simulatedIncident : null) ?? getMockIncidents().find((item) => item.id === id)
    return incident
      ? { data: incident, error: null }
      : { data: null, error: { code: 'NOT_FOUND', message: 'Incident not found' } }
  }

  // TODO: GET /incidents/{id}
  return apiClient.request<Incident>(`/incidents/${id}`)
}

export async function acknowledgeIncident(id: string, acknowledgedBy: string): Promise<ApiResponse<Incident>> {
  if (USE_MOCK) {
    const { getMockIncidents } = await import('@/mocks/data')
    const simulatedIncident = useSimulationStore.getState().simulatedIncident
    const incident =
      (simulatedIncident?.id === id ? simulatedIncident : null) ?? getMockIncidents().find((item) => item.id === id)
    if (!incident) return { data: null, error: { code: 'NOT_FOUND', message: 'Incident not found' } }
    return {
      data: {
        ...incident,
        stage: EscalationStage.Acknowledged,
        acknowledgedBy,
        acknowledgedAt: new Date().toISOString(),
      },
      error: null,
    }
  }

  // TODO: POST /incidents/{id}/acknowledge
  return apiClient.request<Incident>(`/incidents/${id}/acknowledge`, {
    method: 'POST',
    body: JSON.stringify({ acknowledgedBy }),
  })
}

export async function markFalseAlarm(id: string): Promise<ApiResponse<Incident>> {
  if (USE_MOCK) {
    const { getMockIncidents } = await import('@/mocks/data')
    const simulatedIncident = useSimulationStore.getState().simulatedIncident
    const incident =
      (simulatedIncident?.id === id ? simulatedIncident : null) ?? getMockIncidents().find((item) => item.id === id)
    if (!incident) return { data: null, error: { code: 'NOT_FOUND', message: 'Incident not found' } }
    return {
      data: { ...incident, stage: EscalationStage.Resolved, resolution: 'false_alarm' },
      error: null,
    }
  }

  // TODO: POST /incidents/{id}/false-alarm
  return apiClient.request<Incident>(`/incidents/${id}/false-alarm`, { method: 'POST' })
}

export async function snoozeIncident(id: string, minutes = 15): Promise<ApiResponse<Incident>> {
  if (USE_MOCK) {
    const { getMockIncidents } = await import('@/mocks/data')
    const simulatedIncident = useSimulationStore.getState().simulatedIncident
    const incident =
      (simulatedIncident?.id === id ? simulatedIncident : null) ?? getMockIncidents().find((item) => item.id === id)
    if (!incident) return { data: null, error: { code: 'NOT_FOUND', message: 'Incident not found' } }
    return {
      data: { ...incident, stage: EscalationStage.Resolved, resolution: 'snoozed' },
      error: null,
    }
  }

  // TODO: POST /incidents/{id}/snooze
  return apiClient.request<Incident>(`/incidents/${id}/snooze`, {
    method: 'POST',
    body: JSON.stringify({ minutes }),
  })
}

export async function resolveIncident(
  id: string,
  resolution: 'resolved' | 'false_alarm' | 'snoozed',
): Promise<ApiResponse<Incident>> {
  if (USE_MOCK) {
    const { getMockIncidents } = await import('@/mocks/data')
    const simulatedIncident = useSimulationStore.getState().simulatedIncident
    const incident =
      (simulatedIncident?.id === id ? simulatedIncident : null) ?? getMockIncidents().find((item) => item.id === id)
    if (!incident) return { data: null, error: { code: 'NOT_FOUND', message: 'Incident not found' } }
    return {
      data: { ...incident, stage: EscalationStage.Resolved, resolution },
      error: null,
    }

  }

  // TODO: POST /incidents/{id}/resolve
  return apiClient.request<Incident>(`/incidents/${id}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ resolution }),
  })
}

export async function sendManualSOS(userId: string): Promise<ApiResponse<Incident>> {
  return apiClient.request<Incident>('/incidents/manual-sos', {
    method: 'POST',
    body: JSON.stringify({ userId }),
  })
}

export async function acceptResponder(
  incidentId: string,
  responderName: string,
): Promise<ApiResponse<Incident>> {
  return apiClient.request<Incident>(`/incidents/${incidentId}/responder/accept`, {
    method: 'POST',
    body: JSON.stringify({ responderName }),
  })
}
