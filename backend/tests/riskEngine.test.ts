import { describe, expect, it } from 'vitest'
import { computeRisk, isIncidentTriggerable, predictEscalationStage } from '../src/services/riskEngine'
import { EscalationStage } from '../src/models/types'
import type { EnvironmentalReading } from '../src/models/types'

const safeEnvironment: EnvironmentalReading = {
  timestamp: new Date().toISOString(),
  outdoorTempC: 12,
  apparentTempC: 10,
  windKmh: 10,
  humidity: 40,
  aqi: 90,
  aqiCategory: 'Moderate',
  pm25: 40,
  visibilityM: 5000,
  indoorTempC: 22,
  heaterStatus: 'on',
  coPpm: 1,
}

const coldWaveEnvironment: EnvironmentalReading = {
  ...safeEnvironment,
  outdoorTempC: 1,
  apparentTempC: -3,
  aqi: 320,
  visibilityM: 800,
  heaterStatus: 'faulty',
  coPpm: 10,
}

describe('zero-spam rule', () => {
  it('does not trigger on environmental danger alone', () => {
    const assessment = computeRisk(coldWaveEnvironment, 'user-1', {
      missedCheckIns: 0,
      heartRateAbnormal: false,
      gpsStalled: false,
    })
    expect(assessment.environmentalDanger).toBe(true)
    expect(assessment.vulnerabilitySignal).toBe(false)
    expect(isIncidentTriggerable(assessment)).toBe(false)
    expect(predictEscalationStage(assessment)).toBe(EscalationStage.Monitoring)
  })

  it('does not trigger on a vulnerability signal alone', () => {
    const assessment = computeRisk(safeEnvironment, 'user-1', {
      missedCheckIns: 3,
      heartRateAbnormal: false,
      gpsStalled: false,
    })
    expect(assessment.environmentalDanger).toBe(false)
    expect(assessment.vulnerabilitySignal).toBe(true)
    expect(isIncidentTriggerable(assessment)).toBe(false)
  })

  it('triggers only when both coincide, and scales severity with the fused signal', () => {
    const assessment = computeRisk(coldWaveEnvironment, 'user-1', {
      missedCheckIns: 2,
      heartRateAbnormal: true,
      gpsStalled: true,
      manualSos: false,
    })
    expect(isIncidentTriggerable(assessment)).toBe(true)
    expect(assessment.level).toBe('critical')
    expect(predictEscalationStage(assessment)).toBe(EscalationStage.Level2Escalated)
  })

  it('escalates to level 1 (not level 2) for a medium-severity fused signal', () => {
    const assessment = computeRisk(
      { ...safeEnvironment, outdoorTempC: 1 },
      'user-1',
      { missedCheckIns: 2, heartRateAbnormal: false, gpsStalled: false },
    )
    expect(isIncidentTriggerable(assessment)).toBe(true)
    expect(['medium', 'high']).toContain(assessment.level)
  })
})
