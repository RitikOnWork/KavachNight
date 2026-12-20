import type { EnvironmentalReading } from '@/types'

export type AqiCategoryKey =
  | 'environment.aqiGood'
  | 'environment.aqiSatisfactory'
  | 'environment.aqiModerate'
  | 'environment.aqiPoor'
  | 'environment.aqiVeryPoor'
  | 'environment.aqiHazardous'

export interface AqiCategory {
  key: AqiCategoryKey
  color: string
  range: string
}

export const AQI_SCALE: AqiCategory[] = [
  { key: 'environment.aqiGood', color: '#22C55E', range: '0-50' },
  { key: 'environment.aqiSatisfactory', color: '#84CC16', range: '51-100' },
  { key: 'environment.aqiModerate', color: '#F59E0B', range: '101-200' },
  { key: 'environment.aqiPoor', color: '#F97316', range: '201-300' },
  { key: 'environment.aqiVeryPoor', color: '#EF4444', range: '301-400' },
  { key: 'environment.aqiHazardous', color: '#7F1D1D', range: '401-500' },
]

export function getAqiCategory(aqi: number): AqiCategory {
  if (aqi <= 50) return AQI_SCALE[0]
  if (aqi <= 100) return AQI_SCALE[1]
  if (aqi <= 200) return AQI_SCALE[2]
  if (aqi <= 300) return AQI_SCALE[3]
  if (aqi <= 400) return AQI_SCALE[4]
  return AQI_SCALE[5]
}

export function getFogDensity(visibilityM: number): {
  key: 'environment.fogDense' | 'environment.fogModerate' | 'environment.fogClear'
  color: string
} {
  if (visibilityM <= 1000) return { key: 'environment.fogDense', color: '#EF4444' }
  if (visibilityM <= 3000) return { key: 'environment.fogModerate', color: '#F59E0B' }
  return { key: 'environment.fogClear', color: '#22C55E' }
}

export interface EnvironmentalFlag {
  id: 'cold-wave' | 'dense-fog' | 'severe-smog' | 'heater-fault' | 'co-high'
  titleKey:
    | 'environment.flagColdWave'
    | 'environment.flagDenseFog'
    | 'environment.flagSevereSmog'
    | 'environment.flagHeaterFault'
    | 'environment.flagCoHigh'
  explanationKey:
    | 'environment.flagColdWaveExplanation'
    | 'environment.flagDenseFogExplanation'
    | 'environment.flagSevereSmogExplanation'
    | 'environment.flagHeaterFaultExplanation'
    | 'environment.flagCoHighExplanation'
  severity: 'warning' | 'critical'
}

export function getEnvironmentalFlags(reading: EnvironmentalReading, temperatureDelta: number): EnvironmentalFlag[] {
  const flags: EnvironmentalFlag[] = []

  if (temperatureDelta <= -7) {
    flags.push({
      id: 'cold-wave',
      titleKey: 'environment.flagColdWave',
      explanationKey: 'environment.flagColdWaveExplanation',
      severity: 'critical',
    })
  }
  if ((reading.visibilityM ?? 5000) <= 1000) {
    flags.push({
      id: 'dense-fog',
      titleKey: 'environment.flagDenseFog',
      explanationKey: 'environment.flagDenseFogExplanation',
      severity: 'warning',
    })
  }
  if (reading.aqi > 300) {
    flags.push({
      id: 'severe-smog',
      titleKey: 'environment.flagSevereSmog',
      explanationKey: 'environment.flagSevereSmogExplanation',
      severity: 'critical',
    })
  }
  if (reading.heaterStatus === 'faulty') {
    flags.push({
      id: 'heater-fault',
      titleKey: 'environment.flagHeaterFault',
      explanationKey: 'environment.flagHeaterFaultExplanation',
      severity: 'critical',
    })
  }
  if (reading.coPpm !== undefined && reading.coPpm >= 9) {
    flags.push({
      id: 'co-high',
      titleKey: 'environment.flagCoHigh',
      explanationKey: 'environment.flagCoHighExplanation',
      severity: 'critical',
    })
  }

  return flags
}
