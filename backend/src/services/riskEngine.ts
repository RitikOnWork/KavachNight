import { EscalationStage } from '../models/types'
import { env } from '../shared/env'
import type {
  EnvironmentalAnomaly,
  EnvironmentalReading,
  RiskAssessment,
  RiskFactor,
  RiskLevel,
  UserSignals,
} from '../models/types'

export interface EnvironmentalThresholds {
  outdoorColdC: number
  apparentColdC: number
  indoorLowC: number
  indoorDropC: number
  coDangerPpm: number
  aqiDanger: number
  windDangerKmh: number
  visibilityDangerM: number
  staleMinutes: number
}

export const environmentalThresholds: EnvironmentalThresholds = {
  outdoorColdC: env.defaults.outdoorColdC,
  apparentColdC: env.defaults.apparentColdC,
  indoorLowC: env.defaults.indoorLowTemperatureC,
  indoorDropC: env.defaults.indoorDropTemperatureC,
  coDangerPpm: env.defaults.coDangerPpm,
  aqiDanger: env.defaults.aqiThreshold,
  windDangerKmh: env.defaults.windDangerKmh,
  visibilityDangerM: env.defaults.visibilityDangerM,
  staleMinutes: env.defaults.staleTelemetryMinutes,
}

export function detectEnvironmentalAnomalies(
  environment: EnvironmentalReading,
  previous?: EnvironmentalReading,
  thresholds: EnvironmentalThresholds = environmentalThresholds,
  computedAt = new Date().toISOString(),
): EnvironmentalAnomaly[] {
  const anomalies: EnvironmentalAnomaly[] = []
  const add = (anomaly: Omit<EnvironmentalAnomaly, 'id' | 'detectionTimestamp' | 'userId'>) => {
    anomalies.push({
      id: `${environment.timestamp}-${anomaly.type}`,
      userId: '',
      detectionTimestamp: computedAt,
      ...anomaly,
    })
  }
  const confirmedIndoor = environment.coSensorStatus === 'connected' && environment.coPpm !== undefined
  const coConfirmed = confirmedIndoor
  const simulation = environment.indoorDataSource === 'Simulated' || environment.observationKind === 'simulated'

  if (previous && Number.isFinite(previous.indoorTempC) && Number.isFinite(environment.indoorTempC)) {
    const drop = previous.indoorTempC - environment.indoorTempC
    if (drop >= thresholds.indoorDropC) {
      add({
        type: 'indoor-temperature-drop',
        severity: drop >= thresholds.indoorDropC * 2 ? 'high' : 'medium',
        currentReading: environment.indoorTempC,
        threshold: `drop >= ${thresholds.indoorDropC} C`,
        explanation: `Indoor temperature fell ${drop.toFixed(1)} C from ${previous.indoorTempC.toFixed(1)} C.`,
        recommendedAction: 'Check occupancy and heater operation; verify the reading before assuming CO exposure.',
        additionalVerificationRequired: true,
        confirmed: simulation ? 'simulated' : 'suspected',
        source: environment.indoorDataSource === 'Simulated' ? 'Simulated' : 'Sensor',
      })
    }
  }
  if (environment.indoorTempC <= thresholds.indoorLowC) {
    add({
      type: 'low-indoor-temperature',
      severity: environment.indoorTempC <= 10 ? 'high' : 'medium',
      currentReading: environment.indoorTempC,
      threshold: thresholds.indoorLowC,
      explanation: 'Indoor temperature is below the configured low-temperature threshold.',
      recommendedAction: 'Move to a warmer safe area and inspect the heating system.',
      additionalVerificationRequired: true,
      confirmed: simulation ? 'simulated' : 'suspected',
      source: environment.indoorDataSource === 'Simulated' ? 'Simulated' : 'Sensor',
    })
  }
  if (environment.heaterStatus === 'faulty') {
    add({
      type: 'heater-malfunction',
      severity: 'high',
      currentReading: environment.heaterStatus,
      threshold: 'status = faulty',
      explanation: 'The heater reported a fault.',
      recommendedAction: 'Stop unsafe heater operation and verify the heater through a safe human check.',
      additionalVerificationRequired: true,
      confirmed: simulation ? 'simulated' : 'confirmed',
      source: environment.indoorDataSource === 'Simulated' ? 'Simulated' : 'Sensor',
    })
  }
  if (coConfirmed && environment.coPpm !== undefined && environment.coPpm >= thresholds.coDangerPpm) {
    add({
      type: 'dangerous-co',
      severity: 'critical',
      currentReading: environment.coPpm,
      threshold: thresholds.coDangerPpm,
      explanation: 'A connected CO sensor reported a configured dangerous concentration.',
      recommendedAction: 'Move to fresh air immediately, avoid flames or switches, and call emergency services.',
      additionalVerificationRequired: false,
      confirmed: simulation ? 'simulated' : 'confirmed',
      source: environment.indoorDataSource === 'Simulated' ? 'Simulated' : 'Sensor',
    })
  }
  if (environment.aqi >= thresholds.aqiDanger) {
    add({
      type: 'high-outdoor-pollution',
      severity: environment.aqi >= 400 ? 'critical' : 'high',
      currentReading: environment.aqi,
      threshold: thresholds.aqiDanger,
      explanation: 'Outdoor AQI is above the configured hazard threshold.',
      recommendedAction: 'Limit outdoor exposure and use appropriate filtration or shelter.',
      additionalVerificationRequired: true,
      confirmed: environment.observationKind === 'forecast' ? 'suspected' : 'confirmed',
      source: environment.dataSource === 'Open-Meteo' ? 'Open-Meteo' : 'Manual',
    })
  }
  if (environment.outdoorTempC <= thresholds.outdoorColdC || environment.apparentTempC <= thresholds.apparentColdC) {
    add({
      type: 'extreme-cold',
      severity: 'high',
      currentReading: environment.apparentTempC,
      threshold: thresholds.apparentColdC,
      explanation: 'Outdoor temperature or apparent temperature is below the configured cold threshold.',
      recommendedAction: 'Limit cold exposure, add safe warm layers, and check vulnerable occupants.',
      additionalVerificationRequired: true,
      confirmed: environment.observationKind === 'forecast' ? 'suspected' : 'confirmed',
      source: environment.dataSource === 'Open-Meteo' ? 'Open-Meteo' : 'Manual',
    })
  }
  if (
    environment.windKmh >= thresholds.windDangerKmh ||
    (environment.visibilityM !== undefined && environment.visibilityM <= thresholds.visibilityDangerM)
  ) {
    add({
      type: 'adverse-weather',
      severity: 'high',
      currentReading: { windKmh: environment.windKmh, visibilityM: environment.visibilityM ?? null },
      threshold: `wind >= ${thresholds.windDangerKmh} km/h or visibility <= ${thresholds.visibilityDangerM} m`,
      explanation: 'Wind or visibility is outside the configured safe range.',
      recommendedAction: 'Avoid unnecessary travel and use local emergency guidance.',
      additionalVerificationRequired: true,
      confirmed: environment.observationKind === 'forecast' ? 'suspected' : 'confirmed',
      source: environment.dataSource === 'Open-Meteo' ? 'Open-Meteo' : 'Manual',
    })
  }
  if (environment.sensorConnected === false || environment.coSensorStatus === 'disconnected') {
    add({
      type: 'sensor-disconnected',
      severity: 'medium',
      currentReading: 'disconnected',
      threshold: 'connected',
      explanation: 'An environmental sensor is disconnected. Missing readings are unknown, not safe.',
      recommendedAction: 'Restore sensor connectivity and do not interpret missing telemetry as safe.',
      additionalVerificationRequired: true,
      confirmed: 'unknown',
      source: 'Sensor',
    })
  }
  if (environment.stale) {
    add({
      type: 'stale-telemetry',
      severity: 'medium',
      currentReading: environment.timestamp,
      threshold: `${thresholds.staleMinutes} minutes`,
      explanation: 'Environmental telemetry exceeds the configured stale-reading limit.',
      recommendedAction: 'Verify connectivity and refresh telemetry before relying on the reading.',
      additionalVerificationRequired: true,
      confirmed: 'unknown',
      source: environment.dataSource ?? 'Sensor',
    })
  }
  return anomalies
}

/**
 * Authoritative risk scoring and zero-spam correlation.
 * Mirrors frontend/src/lib/riskEngine.ts (which is explicitly a UI-only
 * approximation) so simulated and real scores agree, but this copy is the
 * one the policy engine and escalation ladder actually trust.
 */
export function computeRisk(
  environment: EnvironmentalReading,
  userId: string,
  signals: UserSignals,
  computedAtOrPrevious: string | EnvironmentalReading = new Date().toISOString(),
  previousReading?: EnvironmentalReading,
): RiskAssessment {
  const factors: RiskFactor[] = []
  let score = 0
  const computedAt =
    typeof computedAtOrPrevious === 'string' ? computedAtOrPrevious : new Date().toISOString()
  if (typeof computedAtOrPrevious !== 'string' && !previousReading) previousReading = computedAtOrPrevious
  const anomalies = detectEnvironmentalAnomalies(environment, previousReading, environmentalThresholds, computedAt)
  const verifiedCO = environment.coSensorStatus === 'connected'
    && environment.coPpm !== undefined
    && environment.coPpm >= environmentalThresholds.coDangerPpm
    && environment.indoorDataSource !== 'Simulated'
  const ordinaryEnvironmentalDanger =
    environment.outdoorTempC <= environmentalThresholds.outdoorColdC ||
    environment.apparentTempC <= environmentalThresholds.apparentColdC ||
    environment.aqi >= environmentalThresholds.aqiDanger ||
    environment.heaterStatus === 'faulty' ||
    (verifiedCO) ||
    environment.windKmh >= environmentalThresholds.windDangerKmh ||
    (environment.visibilityM !== undefined && environment.visibilityM <= environmentalThresholds.visibilityDangerM) ||
    environment.indoorTempC <= environmentalThresholds.indoorLowC ||
    (previousReading !== undefined &&
      previousReading.indoorTempC - environment.indoorTempC >= environmentalThresholds.indoorDropC)

  const environmentalDanger = ordinaryEnvironmentalDanger || verifiedCO || signals.verifiedCOExposure === true

  const vulnerabilitySignal =
    signals.missedCheckIns >= 2 ||
    signals.heartRateAbnormal ||
    signals.gpsStalled ||
    signals.manualSos === true ||
    signals.userReportedDistress === true ||
    signals.voiceTriageResult === 'help' ||
    signals.voiceTriageResult === 'unwell'

  if (environment.outdoorTempC <= environmentalThresholds.outdoorColdC) {
    factors.push({ label: 'Outdoor temperature', weight: 25, value: environment.outdoorTempC })
    score += 25
  }
  if (environment.apparentTempC <= environmentalThresholds.apparentColdC) {
    factors.push({ label: 'Apparent temperature', weight: 20, value: environment.apparentTempC })
    score += 20
  }
  if (environment.aqi >= environmentalThresholds.aqiDanger) {
    factors.push({ label: 'AQI', weight: 15, value: environment.aqi })
    score += 15
  }
  if (environment.heaterStatus === 'faulty') {
    factors.push({ label: 'Heater fault', weight: 15, value: environment.heaterStatus })
    score += 15
  }
  if (verifiedCO && environment.coPpm !== undefined) {
    factors.push({ label: 'Carbon monoxide', weight: 20, value: environment.coPpm })
    score += 20
  }
  if (environment.windKmh >= environmentalThresholds.windDangerKmh || (environment.visibilityM !== undefined && environment.visibilityM <= environmentalThresholds.visibilityDangerM)) {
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
  if (signals.verifiedCOExposure) {
    factors.push({ label: 'Verified CO exposure', weight: 30, value: true })
    score += 30
  }
  if (signals.userReportedDistress) {
    factors.push({ label: 'User-reported distress', weight: 25, value: true })
    score += 25
  }
  for (const anomaly of anomalies) {
    if (anomaly.type === 'indoor-temperature-drop' || anomaly.type === 'low-indoor-temperature') {
      if (!factors.some((factor) => factor.label === 'Indoor temperature anomaly')) {
        factors.push({ label: 'Indoor temperature anomaly', weight: 20, value: environment.indoorTempC })
        score += 20
      }
    }
  }
  const manualOrCOEmergency =
    signals.manualSos === true ||
    signals.verifiedCOExposure === true ||
    verifiedCO

  if (signals.userConfirmedSafe && !manualOrCOEmergency) {
    score = Math.min(score, 20)
  }

  const safeScore = Math.min(100, score)
  let level: RiskLevel = 'low'
  if (safeScore >= 80) level = 'critical'
  else if (safeScore >= 60) level = 'high'
  else if (safeScore >= 35) level = 'medium'

  return {
    userId,
    score: safeScore,
    level,
    factors,
    environmentalDanger,
    vulnerabilitySignal,
    computedAt,
    anomalies,
    userConfirmedSafe: signals.userConfirmedSafe === true,
    explanation: anomalies.length
      ? anomalies.map((anomaly) => anomaly.explanation).join(' ')
      : 'No configured environmental anomaly was detected.',
  }
}

/** Zero-spam rule: an incident exists only when both signals coincide. */
export function isIncidentTriggerable(assessment: RiskAssessment): boolean {
  const manualOrCO =
    assessment.factors.some((factor) =>
      factor.label === 'Manual SOS' ||
      factor.label === 'Verified CO exposure' ||
      factor.label === 'Carbon monoxide')
  if (assessment.userConfirmedSafe && !manualOrCO) return false
  return assessment.environmentalDanger && (assessment.vulnerabilitySignal || manualOrCO)
}

export function predictEscalationStage(assessment: RiskAssessment): EscalationStage {
  if (!isIncidentTriggerable(assessment)) return EscalationStage.Monitoring
  if (assessment.level === 'critical') return EscalationStage.Level2Escalated
  if (assessment.level === 'high') return EscalationStage.Level1Action
  return EscalationStage.AwaitingResponse
}
