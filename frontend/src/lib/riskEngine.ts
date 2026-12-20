import {
  EscalationStage,
  type EnvironmentalReading,
  type RiskAssessment,
  type RiskFactor,
  type RiskLevel,
  type User,
} from '@/types'

export interface UserSignals {
  missedCheckIns: number
  heartRateAbnormal: boolean
  gpsStalled: boolean
  manualSos?: boolean
}

/**
 * FRONTEND DEMO APPROXIMATION ONLY.
 * The real scoring and authorization model is owned by the backend.
 * This function is intentionally pure and deterministic for UI simulation.
 */
export function computeRisk(
  environment: EnvironmentalReading,
  user: Pick<User, 'id'>,
  signals: UserSignals,
  computedAt = new Date().toISOString(),
): RiskAssessment {
  const factors: RiskFactor[] = []
  let score = 0

  const environmentalDanger =
    environment.outdoorTempC <= 2 ||
    environment.apparentTempC <= -1 ||
    environment.aqi >= 300 ||
    environment.heaterStatus === 'faulty' ||
    (environment.coPpm !== undefined && environment.coPpm >= 9) ||
    environment.windKmh >= 35 ||
    (environment.visibilityM !== undefined && environment.visibilityM <= 1000)

  const vulnerabilitySignal =
    signals.missedCheckIns >= 2 || signals.heartRateAbnormal || signals.gpsStalled || signals.manualSos === true

  if (environment.outdoorTempC <= 2) {
    factors.push({ label: 'Outdoor temperature', weight: 25, value: environment.outdoorTempC })
    score += 25
  }
  if (environment.apparentTempC <= -1) {
    factors.push({ label: 'Apparent temperature', weight: 20, value: environment.apparentTempC })
    score += 20
  }
  if (environment.aqi >= 300) {
    factors.push({ label: 'AQI', weight: 15, value: environment.aqi })
    score += 15
  }
  if (environment.heaterStatus === 'faulty') {
    factors.push({ label: 'Heater fault', weight: 15, value: environment.heaterStatus })
    score += 15
  }
  if (environment.coPpm !== undefined && environment.coPpm >= 9) {
    factors.push({ label: 'Carbon monoxide', weight: 20, value: environment.coPpm })
    score += 20
  }
  if (environment.windKmh >= 35 || (environment.visibilityM !== undefined && environment.visibilityM <= 1000)) {
    factors.push({ label: 'Fog or wind hazard', weight: 20, value: environment.windKmh })
    score += 20
  }

  if (signals.missedCheckIns >= 2) {
    factors.push({ label: 'Missed check-ins', weight: 20, value: signals.missedCheckIns })
    score += 20
  }
  if (signals.heartRateAbnormal) {
    factors.push({ label: 'Abnormal heart rate', weight: 20, value: true })
    score += 20
  }
  if (signals.gpsStalled) {
    factors.push({ label: 'Stalled GPS', weight: 15, value: true })
    score += 15
  }
  if (signals.manualSos) {
    factors.push({ label: 'Manual SOS', weight: 30, value: true })
    score += 30
  }

  const safeScore = Math.min(100, score)
  let level: RiskLevel = 'low'
  if (safeScore >= 80) level = 'critical'
  else if (safeScore >= 60) level = 'high'
  else if (safeScore >= 35) level = 'medium'

  return {
    userId: user.id,
    score: safeScore,
    level,
    factors,
    environmentalDanger,
    vulnerabilitySignal,
    computedAt,
  }
}

export function isIncidentTriggerable(assessment: RiskAssessment): boolean {
  return assessment.environmentalDanger && assessment.vulnerabilitySignal
}

export function predictEscalationStage(assessment: RiskAssessment): EscalationStage {
  if (!isIncidentTriggerable(assessment)) return EscalationStage.Monitoring
  if (assessment.level === 'critical') return EscalationStage.Level2Escalated
  if (assessment.level === 'high') return EscalationStage.Level1Action
  return EscalationStage.AwaitingResponse
}
