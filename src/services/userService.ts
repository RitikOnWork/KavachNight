import { apiClient } from '@/services/apiClient'
import type { ApiResponse, EmergencyContactSettings, MonitoringSettings, ProfileSettings, User } from '@/types'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

export async function getUsers(): Promise<ApiResponse<User[]>> {
  if (USE_MOCK) {
    const { getMockUsers } = await import('@/mocks/data')
    return { data: getMockUsers(), error: null }
  }

  // TODO: GET /users
  return apiClient.request<User[]>('/users')
}

export async function getUser(id: string): Promise<ApiResponse<User>> {
  if (USE_MOCK) {
    const { getMockUsers } = await import('@/mocks/data')
    const user = getMockUsers().find((item) => item.id === id)
    return user ? { data: user, error: null } : { data: null, error: { code: 'NOT_FOUND', message: 'User not found' } }
  }

  // TODO: GET /users/{id}
  return apiClient.request<User>(`/users/${id}`)
}

export async function saveProfileSettings(
  userId: string,
  profile: ProfileSettings,
): Promise<ApiResponse<ProfileSettings>> {
  if (USE_MOCK) {
    return { data: profile, error: null }
  }

  // TODO: PUT /users/{id}/profile
  return apiClient.request<ProfileSettings>(`/users/${userId}/profile`, {
    method: 'PUT',
    body: JSON.stringify(profile),
  })
}

export async function getMonitoringSettings(userId: string): Promise<ApiResponse<MonitoringSettings>> {
  if (USE_MOCK) {
    return {
      data: {
        temperatureThresholdC: 2,
        aqiThreshold: 300,
        slaSeconds: 60,
        checkInScheduleTime: '03:00',
      },
      error: null,
    }
  }

  // TODO: GET /settings/{userId}/monitoring
  return apiClient.request<MonitoringSettings>(`/settings/${userId}/monitoring`)
}

export async function saveMonitoringSettings(
  userId: string,
  settings: MonitoringSettings,
): Promise<ApiResponse<MonitoringSettings>> {
  if (USE_MOCK) {
    return { data: settings, error: null }
  }

  // TODO: PUT /settings/{userId}/monitoring
  return apiClient.request<MonitoringSettings>(`/settings/${userId}/monitoring`, {
    method: 'PUT',
    body: JSON.stringify(settings),
  })
}

export async function saveEmergencyContacts(
  userId: string,
  contacts: EmergencyContactSettings[],
): Promise<ApiResponse<EmergencyContactSettings[]>> {
  if (USE_MOCK) {
    return { data: contacts, error: null }
  }

  // TODO: PUT /users/{id}/emergency-contacts
  return apiClient.request<EmergencyContactSettings[]>(`/users/${userId}/emergency-contacts`, {
    method: 'PUT',
    body: JSON.stringify({ contacts }),
  })
}
