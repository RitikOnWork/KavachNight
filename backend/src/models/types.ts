/**
 * Domain types. Kept field-for-field identical to frontend/src/types/index.ts
 * and docs/API_CONTRACT.md so the two codebases never silently drift.
 */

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
  location: { lat: number; lng: number; address: string }
  medicalConditions: string[]
  medications: string[]
  caregiver: { name: string; phone: string; relation: string; email?: string }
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
  heaterFaultIndicators?: string[]
  coPpm?: number
  coSensorStatus?: 'connected' | 'disconnected' | 'unknown'
  sensorConnected?: boolean
  batteryPercent?: number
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
  anomalies?: EnvironmentalAnomaly[]
  explanation?: string
  userConfirmedSafe?: boolean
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
  snoozedUntil?: string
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
  medicalInfo: { conditions: string[]; medications: string[] }
  gps: { lat: number; lng: number; address: string }
  timeline: TimelineEvent[]
  actionsTaken: string[]
  generatedAt: string
  s3Url?: string
  briefAccessUrl?: string
  briefAccessExpiresInSeconds?: number
  emergencyBrief?: StructuredEmergencyBrief
}

export interface StructuredEmergencyBrief {
  language: 'en' | 'hi'
  summary: string
  incident: { id: string; severity: RiskLevel; level: 1 | 2; stage: EscalationStage }
  environmental: {
    source: EnvironmentalReading['dataSource']
    indoorTempC: number
    coPpm?: number
    coSensorStatus?: string
    outdoorTempC: number
    apparentTempC: number
    aqi: number
    simulated: boolean
  }
  missingOrStale: string[]
  location: { lat: number; lng: number; address: string } | null
  caregiverAcknowledgement: 'acknowledged' | 'not_acknowledged'
  voiceTriageSummary: string | null
  checkIns: { sent: number; responded: number; missed: number }
  actionsTaken: string[]
  recommendedNextAction: string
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
  quietHours?: { start: string; end: string }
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

export interface EmergencyContactSettings {
  id: string
  name: string
  phone: string
  relation: string
  verified: boolean
}

export interface ApiError {
  code: string
  message: string
  details?: Record<string, unknown>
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
    | 'indoor-temperature-drop' | 'low-indoor-temperature' | 'heater-malfunction'
    | 'dangerous-co' | 'sensor-disconnected' | 'abnormal-telemetry' | 'stale-telemetry'
    | 'extreme-cold' | 'adverse-weather' | 'high-outdoor-pollution'
  severity: 'low' | 'medium' | 'high' | 'critical'
  area: string
  description: string
  startedAt: string
  expiresAt?: string
  source: 'Open-Meteo' | 'IMD' | 'CPCB' | 'Grid' | 'Manual' | 'Sensor' | 'Simulated'
  userId?: string
  anomalyType?: EnvironmentalAnomaly['type']
  currentReading?: unknown
  threshold?: number | string | boolean | null
  detectionTimestamp?: string
  explanation?: string
  recommendedAction?: string
  additionalVerificationRequired?: boolean
  confirmed?: 'confirmed' | 'suspected' | 'simulated' | 'unknown'
  ttl?: number
}

export interface EnvironmentalAnomaly {
  id: string
  userId: string
  type: 'indoor-temperature-drop' | 'low-indoor-temperature' | 'heater-malfunction'
    | 'dangerous-co' | 'high-outdoor-pollution' | 'extreme-cold' | 'adverse-weather'
    | 'sensor-disconnected' | 'abnormal-telemetry' | 'stale-telemetry'
  severity: 'low' | 'medium' | 'high' | 'critical'
  currentReading: unknown
  threshold: number | string | boolean | null
  detectionTimestamp: string
  explanation: string
  recommendedAction: string
  additionalVerificationRequired: boolean
  confirmed: 'confirmed' | 'suspected' | 'simulated' | 'unknown'
  source: EnvironmentalAlert['source']
  ttl?: number
}

export interface Report {
  id: string
  incidentId: string
  title: string
  summary: string
  status: EscalationStage
  createdAt: string
}

export interface UserSignals {
  missedCheckIns: number
  heartRateAbnormal: boolean
  gpsStalled: boolean
  manualSos?: boolean
  userConfirmedSafe?: boolean
  userReportedDistress?: boolean
  voiceTriageResult?: 'safe' | 'help' | 'unwell' | 'ambiguous'
  verifiedCOExposure?: boolean
}

export type CareEventConfirmation = 'confirmed' | 'suspected' | 'simulated' | 'missing'

export interface CareAction {
  id: string
  title: string
  detail: string
  priority: 'low' | 'medium' | 'high'
  status: 'pending' | 'completed' | 'dismissed'
  sourceEvents: string[]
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
  environmental: {
    readingCount: number
    realReadingCount: number
    simulatedReadingCount: number
    missingReadingWarning: boolean
    minIndoorTempC?: number
    maxIndoorTempC?: number
    minOutdoorTempC?: number
    maxAqi?: number
    anomalies: Array<{ type: string; confirmation: CareEventConfirmation; detail: string }>
  }
  checkIns: {
    sent: number
    responded: number
    missed: number
    successfulSafe: number
    helpResponses: number
  }
  incidents: {
    total: number
    unresolved: number
    acknowledged: number
    averageAcknowledgementMinutes?: number
    timeline: Array<{ incidentId: string; startedAt: string; stage: EscalationStage; resolution?: string; detail: string }>
  }
  voiceTriage: {
    interactions: number
    helpRequested: number
  }
  sensorHealth: {
    disconnected: number
    stale: number
    missingTelemetry: boolean
  }
  unresolvedConcerns: string[]
  recommendedActions: CareAction[]
  dataQuality: {
    warnings: string[]
    partialDataFailure: boolean
  }
  aiGenerated: boolean
  s3Url?: string
  ttl?: number
  verifiedCOExposure?: boolean
}

/** A single raw telemetry event ingested from a wearable/phone. The watchdog
 * aggregates the most recent of these per user into UserSignals; see
 * services/signalService.ts. */
export interface SignalEvent {
  userId: string
  at: string
  type: 'heart_rate' | 'gps' | 'manual_sos' | 'check_in_missed'
  heartRateBpm?: number
  abnormal?: boolean
  lat?: number
  lng?: number
  stalled?: boolean
}

export interface AuditLogEntry {
  incidentId: string
  at: string
  action: string
  details: Record<string, unknown>
}

export interface Responder {
  id: string
  name: string
  phone: string
  location: { lat: number; lng: number }
  available: boolean
  verified: boolean
}

export interface ResponderDispatch {
  id: string
  incidentId: string
  responderId: string
  status: 'otp_sent' | 'verified' | 'acknowledged' | 'declined' | 'expired'
  otpExpiresAt: string
  dispatchedAt: string
  verifiedAt?: string
  acknowledgedAt?: string
}

export interface Clinic {
  id: string
  name: string
  phone: string
  location: { lat: number; lng: number; address: string }
  is24x7: boolean
  /** Demo clinics are seeded for the hackathon walkthrough and are not
   * verified real facilities; the UI must label them accordingly. */
  verification: 'verified' | 'demo'
}

export interface RouteEstimate {
  clinic: Clinic
  distanceKm: number
  etaMinutes: number
  fogRisk: {
    level: 'none' | 'moderate' | 'severe'
    note: string
  }
}

export interface PreArrivalBrief {
  id: string
  incidentId: string
  user: Pick<User, 'id' | 'name' | 'age' | 'medicalConditions' | 'medications' | 'location'>
  clinic: Clinic
  route: RouteEstimate
  generatedAt: string
}
