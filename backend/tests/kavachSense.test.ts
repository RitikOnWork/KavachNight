import { describe, expect, it } from 'vitest'
import { computeRisk, detectEnvironmentalAnomalies, isIncidentTriggerable } from '../src/services/riskEngine'
import type { EnvironmentalReading, UserSignals } from '../src/models/types'

const safe: EnvironmentalReading = {
  timestamp: new Date().toISOString(),
  outdoorTempC: 18,
  apparentTempC: 17,
  windKmh: 8,
  humidity: 45,
  aqi: 50,
  aqiCategory: 'Good',
  pm25: 10,
  indoorTempC: 22,
  heaterStatus: 'on',
  coPpm: 0,
  coSensorStatus: 'connected',
  sensorConnected: true,
  dataSource: 'Open-Meteo',
  indoorDataSource: 'Sensor',
  observationKind: 'observation',
}

const signals: UserSignals = {
  missedCheckIns: 0,
  heartRateAbnormal: false,
  gpsStalled: false,
}

describe('KavachSense anomaly detection', () => {
  it('accepts normal indoor temperature', () => {
    expect(detectEnvironmentalAnomalies(safe)).toEqual([])
  })

  it('detects a sudden indoor temperature drop', () => {
    const anomalies = detectEnvironmentalAnomalies({ ...safe, indoorTempC: 18 }, { ...safe, indoorTempC: 22 })
    expect(anomalies.map((item) => item.type)).toContain('indoor-temperature-drop')
  })

  it('detects heater malfunction', () => {
    expect(detectEnvironmentalAnomalies({ ...safe, heaterStatus: 'faulty' }).map((item) => item.type)).toContain('heater-malfunction')
  })

  it('detects dangerous CO only from a connected sensor', () => {
    const anomalies = detectEnvironmentalAnomalies({ ...safe, coPpm: 25, coSensorStatus: 'connected' })
    expect(anomalies.map((item) => item.type)).toContain('dangerous-co')
  })

  it('does not invent CO exposure when the sensor is missing', () => {
    const anomalies = detectEnvironmentalAnomalies({ ...safe, coPpm: undefined, coSensorStatus: 'unknown' })
    expect(anomalies.map((item) => item.type)).not.toContain('dangerous-co')
  })

  it('detects a disconnected sensor', () => {
    const anomalies = detectEnvironmentalAnomalies({ ...safe, sensorConnected: false, coSensorStatus: 'disconnected' })
    expect(anomalies.map((item) => item.type)).toContain('sensor-disconnected')
  })

  it('detects high outdoor AQI', () => {
    expect(detectEnvironmentalAnomalies({ ...safe, aqi: 320 }).map((item) => item.type)).toContain('high-outdoor-pollution')
  })

  it('detects extreme outdoor cold', () => {
    expect(detectEnvironmentalAnomalies({ ...safe, outdoorTempC: -5 }).map((item) => item.type)).toContain('extreme-cold')
  })

  it('detects stale telemetry', () => {
    expect(detectEnvironmentalAnomalies({ ...safe, stale: true }).map((item) => item.type)).toContain('stale-telemetry')
  })

  it('does not trigger incidents on environmental danger alone', () => {
    const assessment = computeRisk({ ...safe, outdoorTempC: 1 }, 'user-1', signals)
    expect(assessment.environmentalDanger).toBe(true)
    expect(isIncidentTriggerable(assessment)).toBe(false)
  })

  it('triggers combined cold and missed-check-in risk', () => {
    const assessment = computeRisk({ ...safe, outdoorTempC: 1 }, 'user-1', { ...signals, missedCheckIns: 2 })
    expect(isIncidentTriggerable(assessment)).toBe(true)
  })

  it('stops ordinary escalation after a safe user confirmation', () => {
    const assessment = computeRisk(
      { ...safe, indoorTempC: 18 },
      'user-1',
      { ...signals, missedCheckIns: 2, userConfirmedSafe: true },
      new Date().toISOString(),
      { ...safe, indoorTempC: 22 },
    )
    expect(isIncidentTriggerable(assessment)).toBe(false)
  })

  it('treats simulated sensor data distinctly from a real sensor reading', () => {
    const anomalies = detectEnvironmentalAnomalies({
      ...safe,
      indoorTempC: 18,
      indoorDataSource: 'Simulated',
      observationKind: 'simulated',
    }, { ...safe, indoorTempC: 22 })
    expect(anomalies[0].confirmed).toBe('simulated')
  })

  it('does not create indoor CO exposure from outdoor AQI alone', () => {
    const anomalies = detectEnvironmentalAnomalies({ ...safe, aqi: 350, coPpm: undefined, coSensorStatus: 'unknown' })
    expect(anomalies.map((item) => item.type)).toContain('high-outdoor-pollution')
    expect(anomalies.map((item) => item.type)).not.toContain('dangerous-co')
  })

  it('correlates user-reported distress as a vulnerability signal', () => {
    const assessment = computeRisk(safe, 'user-1', { ...signals, userReportedDistress: true })
    expect(assessment.vulnerabilitySignal).toBe(true)
  })

  it('treats verified CO exposure as urgent without ordinary vulnerability', () => {
    const assessment = computeRisk(
      { ...safe, coPpm: 25, coSensorStatus: 'connected', indoorDataSource: 'Sensor' },
      'user-1',
      signals,
    )
    expect(isIncidentTriggerable(assessment)).toBe(true)
  })
})
