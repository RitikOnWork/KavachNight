import { PutCommand, QueryCommand, ScanCommand } from '@aws-sdk/lib-dynamodb'
import { ddb } from '../shared/dynamoClient'
import { env } from '../shared/env'
import { badRequest } from '../shared/http'
import { getUser } from './userService'
import { detectEnvironmentalAnomalies } from './riskEngine'
import type { EnvironmentalAlert, EnvironmentalAnomaly, EnvironmentalReading } from '../models/types'

const outdoorCache = new Map<string, { expiresAt: number; reading: EnvironmentalReading }>()

function weatherDescription(code: number): string {
  if (code === 0) return 'Clear'
  if ([1, 2, 3].includes(code)) return 'Mainly clear to cloudy'
  if ([45, 48].includes(code)) return 'Fog'
  if (code >= 51 && code <= 67) return 'Rain or drizzle'
  if (code >= 71 && code <= 77) return 'Snow'
  if (code >= 80 && code <= 82) return 'Rain showers'
  if (code >= 95) return 'Thunderstorm'
  return 'Unknown weather'
}

async function fetchWithRetry(url: string, timeoutMs: number): Promise<Response> {
  let lastError: unknown
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetch(url, { signal: controller.signal })
      if (response.ok) return response
      if (response.status === 429 || response.status >= 500) throw new Error(`Open-Meteo returned ${response.status}`)
      throw new Error(`Open-Meteo returned ${response.status}`)
    } catch (error) {
      lastError = error
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt))
    } finally {
      clearTimeout(timer)
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Open-Meteo request failed')
}

export async function refreshOutdoorReading(userId: string): Promise<EnvironmentalReading> {
  const user = await getUser(userId)
  const cacheKey = `${user.location.lat.toFixed(3)},${user.location.lng.toFixed(3)}`
  const cached = outdoorCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.reading

  const params = new URLSearchParams({
    latitude: String(user.location.lat),
    longitude: String(user.location.lng),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,visibility,weather_code',
    timezone: 'auto',
  })
  const airParams = new URLSearchParams({
    latitude: String(user.location.lat),
    longitude: String(user.location.lng),
    current: 'us_aqi,pm2_5,pm10',
    timezone: 'auto',
  })
  try {
    const [weatherResponse, airResponse] = await Promise.all([
      fetchWithRetry(`https://api.open-meteo.com/v1/forecast?${params}`, env.defaults.openMeteoTimeoutMs),
      fetchWithRetry(`https://air-quality-api.open-meteo.com/v1/air-quality?${airParams}`, env.defaults.openMeteoTimeoutMs),
    ])
    const weather = await weatherResponse.json() as {
      current?: Record<string, number | string>
    }
    const air = await airResponse.json() as {
      current?: Record<string, number | string>
    }
    const current = weather.current ?? {}
    const airCurrent = air.current ?? {}
    const timestamp = typeof current.time === 'string'
      ? new Date(`${current.time}${/Z$/.test(current.time) ? '' : 'Z'}`).toISOString()
      : new Date().toISOString()
    const previous = await getLatestReading(userId)
    const reading: EnvironmentalReading = {
      timestamp,
      outdoorTempC: Number(current.temperature_2m ?? 0),
      apparentTempC: Number(current.apparent_temperature ?? current.temperature_2m ?? 0),
      windKmh: Number(current.wind_speed_10m ?? 0),
      windDirectionDeg: current.wind_direction_10m !== undefined ? Number(current.wind_direction_10m) : undefined,
      humidity: Number(current.relative_humidity_2m ?? 0),
      indoorHumidity: previous?.indoorHumidity,
      aqi: Number(airCurrent.us_aqi ?? 0),
      aqiCategory: 'Open-Meteo US AQI',
      pm25: Number(airCurrent.pm2_5 ?? 0),
      pm10: airCurrent.pm10 !== undefined ? Number(airCurrent.pm10) : undefined,
      visibilityM: current.visibility !== undefined ? Number(current.visibility) : undefined,
      weatherCode: current.weather_code !== undefined ? Number(current.weather_code) : undefined,
      weatherCondition: current.weather_code !== undefined ? weatherDescription(Number(current.weather_code)) : 'Unknown',
      indoorTempC: previous?.indoorTempC ?? 20,
      heaterStatus: previous?.heaterStatus ?? 'off',
      heaterFaultIndicators: previous?.heaterFaultIndicators,
      coPpm: previous?.coPpm,
      coSensorStatus: previous?.coSensorStatus,
      sensorConnected: previous?.sensorConnected,
      batteryPercent: previous?.batteryPercent,
      dataSource: 'Open-Meteo',
      indoorDataSource: previous?.indoorDataSource,
      observationKind: 'observation',
    }
    outdoorCache.set(cacheKey, {
      expiresAt: Date.now() + env.defaults.openMeteoCacheSeconds * 1000,
      reading,
    })
    await recordReading(userId, reading)
    return reading
  } catch (error) {
    const fallback = await getLatestReading(userId)
    if (fallback) return { ...fallback, stale: true, dataSource: fallback.dataSource ?? 'Manual' }
    throw badRequest('Outdoor weather service unavailable', {
      reason: error instanceof Error ? error.message : 'Open-Meteo request failed',
    })
  }
}

export async function getAlerts(): Promise<EnvironmentalAlert[]> {
  const result = await ddb.send(new ScanCommand({ TableName: env.tables.environmentalAlerts }))
  return (result.Items ?? []) as EnvironmentalAlert[]
}

export async function getHistory(userId: string, hours = 24): Promise<EnvironmentalReading[]> {
  const result = await ddb.send(
    new QueryCommand({
      TableName: env.tables.environmentalReadings,
      KeyConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: { ':userId': userId },
      ScanIndexForward: true,
      Limit: hours,
    }),
  )
  return (result.Items ?? []).map((item: Record<string, unknown>) => {
    const { userId: _userId, ...reading } = item
    return reading as unknown as EnvironmentalReading
  })
}

export async function getLatestReading(userId: string): Promise<EnvironmentalReading | undefined> {
  const result = await ddb.send(
    new QueryCommand({
      TableName: env.tables.environmentalReadings,
      KeyConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: { ':userId': userId },
      ScanIndexForward: false,
      Limit: 1,
    }),
  )
  const item = result.Items?.[0]
  if (!item) return undefined
  const { userId: _userId, ...reading } = item
  return reading as EnvironmentalReading
}

export async function recordReading(userId: string, reading: EnvironmentalReading): Promise<void> {
  await ddb.send(
    new PutCommand({
      TableName: env.tables.environmentalReadings,
      Item: { userId, ...reading },
    }),
  )
}

export interface IndoorTelemetryInput {
  timestamp?: string
  indoorTempC: number
  humidity?: number
  heaterStatus: 'on' | 'off' | 'faulty'
  heaterFaultIndicators?: string[]
  coPpm?: number
  coSensorStatus?: 'connected' | 'disconnected' | 'unknown'
  batteryPercent?: number
  sensorConnected?: boolean
  simulated?: boolean
}

function finiteNumber(value: unknown, name: string, minimum: number, maximum: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > maximum) {
    throw badRequest(`${name} must be a number between ${minimum} and ${maximum}`)
  }
  return value
}

export async function submitIndoorTelemetry(userId: string, input: IndoorTelemetryInput): Promise<EnvironmentalReading> {
  const timestamp = input.timestamp ?? new Date().toISOString()
  const parsedTimestamp = new Date(timestamp)
  if (!timestamp || Number.isNaN(parsedTimestamp.getTime()) || parsedTimestamp.getTime() > Date.now() + 5 * 60_000) {
    throw badRequest('timestamp must be a valid timestamp not more than 5 minutes in the future')
  }
  const indoorTempC = finiteNumber(input.indoorTempC, 'indoorTempC', -50, 80)
  if (input.humidity !== undefined) finiteNumber(input.humidity, 'humidity', 0, 100)
  if (input.coPpm !== undefined) finiteNumber(input.coPpm, 'coPpm', 0, 10000)
  if (input.batteryPercent !== undefined) finiteNumber(input.batteryPercent, 'batteryPercent', 0, 100)
  if (!['on', 'off', 'faulty'].includes(input.heaterStatus)) {
    throw badRequest('heaterStatus must be on, off, or faulty')
  }
  const previous = await getLatestReading(userId)
  const reading: EnvironmentalReading = {
    timestamp,
    indoorTimestamp: timestamp,
    outdoorTempC: previous?.outdoorTempC ?? 20,
    apparentTempC: previous?.apparentTempC ?? 20,
    windKmh: previous?.windKmh ?? 0,
    windDirectionDeg: previous?.windDirectionDeg,
    humidity: previous?.humidity ?? input.humidity ?? 50,
    indoorHumidity: input.humidity,
    aqi: previous?.aqi ?? 0,
    aqiCategory: previous?.aqiCategory ?? 'Unknown',
    pm25: previous?.pm25 ?? 0,
    pm10: previous?.pm10,
    visibilityM: previous?.visibilityM,
    weatherCode: previous?.weatherCode,
    weatherCondition: previous?.weatherCondition,
    indoorTempC,
    heaterStatus: input.heaterStatus,
    heaterFaultIndicators: input.heaterFaultIndicators,
    coPpm: input.coPpm,
    coSensorStatus: input.coSensorStatus ?? (input.coPpm === undefined ? 'unknown' : 'connected'),
    sensorConnected: input.sensorConnected ?? (input.coSensorStatus !== 'disconnected'),
    batteryPercent: input.batteryPercent,
    dataSource: previous?.dataSource ?? 'Sensor',
    indoorDataSource: input.simulated ? 'Simulated' : 'Sensor',
    observationKind: input.simulated ? 'simulated' : 'observation',
  }
  const ageMinutes = (Date.now() - parsedTimestamp.getTime()) / 60_000
  if (ageMinutes > env.defaults.staleTelemetryMinutes) reading.stale = true
  await recordReading(userId, reading)
  const anomalies = detectEnvironmentalAnomalies(reading, previous).map((anomaly) => ({
    ...anomaly,
    id: `${userId}-${anomaly.type}`,
    userId,
  }))
  await Promise.all(anomalies.map(upsertAnomaly))
  return reading
}

export async function upsertAnomaly(anomaly: EnvironmentalAnomaly): Promise<void> {
  await ddb.send(new PutCommand({
    TableName: env.tables.environmentalAlerts,
    Item: {
      id: anomaly.id,
      type: anomaly.type,
      severity: anomaly.severity,
      area: anomaly.userId,
      description: anomaly.explanation,
      startedAt: anomaly.detectionTimestamp,
      source: anomaly.source,
      userId: anomaly.userId,
      anomalyType: anomaly.type,
      currentReading: anomaly.currentReading,
      threshold: anomaly.threshold,
      detectionTimestamp: anomaly.detectionTimestamp,
      explanation: anomaly.explanation,
      recommendedAction: anomaly.recommendedAction,
      additionalVerificationRequired: anomaly.additionalVerificationRequired,
      confirmed: anomaly.confirmed,
      ttl: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
    },
  }))
}

export async function getAnomalies(userId: string): Promise<EnvironmentalAnomaly[]> {
  const result = await ddb.send(new ScanCommand({ TableName: env.tables.environmentalAlerts }))
  return ((result.Items ?? []) as Record<string, unknown>[])
    .filter((item) => item.userId === userId && item.anomalyType)
    .map((item) => ({
      id: String(item.id),
      userId: String(item.userId),
      type: item.anomalyType as EnvironmentalAnomaly['type'],
      severity: item.severity as EnvironmentalAnomaly['severity'],
      currentReading: item.currentReading,
      threshold: item.threshold as EnvironmentalAnomaly['threshold'],
      detectionTimestamp: String(item.detectionTimestamp),
      explanation: String(item.explanation),
      recommendedAction: String(item.recommendedAction),
      additionalVerificationRequired: Boolean(item.additionalVerificationRequired),
      confirmed: item.confirmed as EnvironmentalAnomaly['confirmed'],
      source: item.source as EnvironmentalAnomaly['source'],
    }))
}

export async function upsertAlert(alert: EnvironmentalAlert): Promise<void> {
  await ddb.send(new PutCommand({ TableName: env.tables.environmentalAlerts, Item: alert }))
}
