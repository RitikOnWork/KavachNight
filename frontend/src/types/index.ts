export type UserRole = 'elderly' | 'night_worker'
export type UserLanguage = 'en' | 'hi'
export type UserStatus = 'safe' | 'attention' | 'critical'

export interface User {
  id: string
  name: string
  age: number
  role: UserRole
  language: UserLanguage
  city: string
  location: {
    lat: number
    lng: number
    address: string
  }
  medicalConditions: string[]
  medications: string[]
  caregiver: {
    name: string
    phone: string
    relation: string
  }
  lastCheckIn: string
  status: UserStatus
  phone?: string
}

export interface EnvironmentalReading {
  timestamp: string
  outdoorTempC: number
  apparentTempC: number
  windKmh: number
  windDirectionDeg?: number
  humidity: number
  indoorHumidity?: number
  aqi: number
  aqiCategory: string
  pm25: number
  pm10?: number
  visibilityM?: number
  weatherCode?: number
  weatherCondition?: string
  indoorTempC: number
  heaterStatus: 'on' | 'off' | 'faulty'
  coPpm?: number
  coSensorStatus?: 'connected' | 'disconnected' | 'unknown'
  sensorConnected?: boolean
  batteryPercent?: number
  heaterFaultIndicators?: string[]
  dataSource?: 'Open-Meteo' | 'Simulated' | 'Manual' | 'Sensor'
  indoorDataSource?: 'Simulated' | 'Sensor' | 'Unknown'
  observationKind?: 'observation' | 'forecast' | 'simulated'
  indoorTimestamp?: string
  stale?: boolean
}

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical'

export interface RiskFactor {
  label: string
  weight: number
  value: string | number | boolean
}

export interface RiskAssessment {
  userId: string
  score: number
  level: RiskLevel
  factors: RiskFactor[]
  environmentalDanger: boolean
  vulnerabilitySignal: boolean
  computedAt: string
}

export enum EscalationStage {
  Monitoring = 'monitoring',
  CheckinSent = 'checkin_sent',
  AwaitingResponse = 'awaiting_response',
  Level1Action = 'level1_action',
  Level2Escalated = 'level2_escalated',
  Acknowledged = 'acknowledged',
  Resolved = 'resolved',
}

export type TimelineActor = 'system' | 'ai_agent' | 'policy_engine' | 'user' | 'caregiver'

export interface TimelineEvent {
  id: string
  at: string
  actor: TimelineActor
  type: string
  title: string
  detail: string
}

export interface Incident {
  id: string
  userId: string
  severity: RiskLevel
  level: 1 | 2
  stage: EscalationStage
  startedAt: string
  lastCheckInAt: string
  slaDeadline: string
  acknowledgedBy?: string
  acknowledgedAt?: string
  resolution?: 'resolved' | 'false_alarm' | 'snoozed'
  timeline: TimelineEvent[]
  reportId?: string
  correlationId?: string
  responderStatus?: 'pending_lookup' | 'pending_acceptance' | 'accepted' | 'unavailable'
  responderName?: string
  responderAt?: string
}

export interface EmergencyReport {
  id: string
  incidentId: string
  summary: string
  user: User
  environment: EnvironmentalReading
  medicalInfo: {
    conditions: string[]
    medications: string[]
  }
  gps: {
    lat: number
    lng: number
    address: string
  }
  timeline: TimelineEvent[]
  actionsTaken: string[]
  generatedAt: string
  s3Url?: string
  briefAccessUrl?: string
  briefAccessExpiresInSeconds?: number
  emergencyBrief?: Record<string, unknown>
}

export interface CheckInRequest {
  userId: string
  incidentId?: string
  channel: 'push' | 'sms' | 'call'
  language: UserLanguage
}

export interface CheckInResponse {
  id: string
  status: 'sent' | 'delivered' | 'responded'
  response?: 'safe' | 'help' | 'false_alarm'
  sentAt: string
  respondedAt?: string
}

export interface TriageMessage {
  role: 'user' | 'assistant' | 'system'
  text: string
  lang: UserLanguage
  at: string
}

export interface NotificationPreferences {
  push: boolean
  sms: boolean
  call: boolean
  email: boolean
  caregiverAlerts: boolean
  escalationDelayMinutes: number
  snoozeDurationMinutes: number
  quietHours?: {
    start: string
    end: string
  }
}

export interface ProfileSettings {
  name: string
  phone: string
  address: string
  uiLanguage: UserLanguage
  checkinLanguage: UserLanguage
}

export interface MonitoringSettings {
  temperatureThresholdC: number
  aqiThreshold: number
  slaSeconds: number
  checkInScheduleTime: string
  timezone?: string
  morningAuditTime?: string
  indoorTemperaturePreferenceC?: number
  accessibilityPreferences?: string[]
}

export interface KavachCareReport {
  id: string
  userId: string
  periodStart: string
  periodEnd: string
  generatedAt: string
  timezone: string
  language: 'en' | 'hi'
  summary: string
  overallStatus: 'stable' | 'attention' | 'critical'
  environmental: Record<string, unknown>
  checkIns: Record<string, number>
  incidents: Record<string, unknown>
  voiceTriage: Record<string, number>
  sensorHealth: Record<string, unknown>
  unresolvedConcerns: string[]
  recommendedActions: Array<{
    id: string
    title: string
    detail: string
    priority: 'low' | 'medium' | 'high'
    status: 'pending' | 'completed' | 'dismissed'
    sourceEvents: string[]
  }>
  dataQuality: { warnings: string[]; partialDataFailure: boolean }
  aiGenerated: boolean
  s3Url?: string
}

export interface EmergencyContactSettings {
  id: string
  name: string
  phone: string
  relation: string
  verified: boolean
}

export interface SimulationState {
  outdoorTempC: number
  aqi: number
  windKmh: number
  indoorTempC: number
  heaterStatus: 'on' | 'off' | 'faulty'
  missedCheckIns: number
  heartRateAbnormal: boolean
  gpsStalled: boolean
}

export interface ApiError {
  code: string
  message: string
  details?: Record<string, unknown>
}

export interface ApiResponse<T> {
  data: T | null
  error: ApiError | null
}

export interface DashboardMetrics {
  totalUsers: number
  activeIncidents: number
  criticalIncidents: number
  resolvedToday: number
  avgResponseTime: number
  checkInCompliance: number
  usersByRole: Record<UserRole, number>
  incidentsByStatus: Record<EscalationStage, number>
  environmentalAlerts: EnvironmentalAlert[]
}

export interface EnvironmentalAlert {
  id: string
  type: 'extreme-cold' | 'storm-warning' | 'power-outage' | 'air-quality' | 'flood-risk'
  severity: 'low' | 'medium' | 'high' | 'critical'
  area: string
  description: string
  startedAt: string
  expiresAt?: string
  source: 'Open-Meteo' | 'IMD' | 'CPCB' | 'Grid' | 'Manual' | 'Sensor' | 'Simulated'
}

export interface Report {
  id: string
  incidentId: string
  title: string
  summary: string
  status: EscalationStage
  createdAt: string
}
