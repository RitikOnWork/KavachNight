import { apiClient } from '@/services/apiClient'
import { computeRisk, type UserSignals } from '@/lib/riskEngine'
import type { ApiResponse, EnvironmentalReading, RiskAssessment, User } from '@/types'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

export async function assessRisk(
  environment: EnvironmentalReading,
  user: Pick<User, 'id'>,
  signals: UserSignals,
): Promise<ApiResponse<RiskAssessment>> {
  if (USE_MOCK) {
    return { data: computeRisk(environment, user, signals), error: null }
  }

  // TODO: POST /risk/assessment
  return apiClient.request<RiskAssessment>('/risk/assessment', {
    method: 'POST',
    body: JSON.stringify({ environment, userId: user.id, signals }),
  })
}
