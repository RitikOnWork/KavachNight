import type { ApiResponse } from '@/types'
import { toast } from 'sonner'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api'
const TOKEN_STORAGE_KEY = import.meta.env.VITE_COGNITO_TOKEN_STORAGE_KEY ?? 'cognito_access_token'

function getAuthHeaders(): Record<string, string> {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY)
    return token ? { Authorization: `Bearer ${token}` } : {}
  } catch {
    return {}
  }
}

export class ApiClient {
  async request<T>(endpoint: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
          ...options.headers,
        },
      })

      if (!response.ok) {
        let details: Record<string, unknown> | undefined
        try {
          details = (await response.json()) as Record<string, unknown>
        } catch {
          details = undefined
        }

        const apiError = {
          data: null,
          error: {
            code: `HTTP_${response.status}`,
            message: response.statusText || 'Request failed',
            details,
          },
        } as ApiResponse<T>
        toast.error(apiError.error?.message ?? 'Request failed')
        return apiError
      }

      const data = (await response.json()) as T
      return { data, error: null }
    } catch (error) {
      const apiError = {
        data: null,
        error: {
          code: 'NETWORK_ERROR',
          message: error instanceof Error ? error.message : 'Request failed',
        },
      } as ApiResponse<T>
      toast.error(apiError.error?.message ?? 'Request failed')
      return apiError
    }
  }
}

export const apiClient = new ApiClient()
