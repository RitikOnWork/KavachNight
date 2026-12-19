function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Missing required environment variable: ${name}`)
  return value
}

function optional(name: string, fallback: string): string {
  return process.env[name] ?? fallback
}

export const env = {
  region: optional('AWS_REGION', 'ap-south-1'),
  tables: {
    users: optional('USERS_TABLE', 'KavachNight-Users'),
    incidents: optional('INCIDENTS_TABLE', 'KavachNight-Incidents'),
    environmentalReadings: optional('ENVIRONMENT_TABLE', 'KavachNight-EnvironmentalReadings'),
    environmentalAlerts: optional('ENVIRONMENT_ALERTS_TABLE', 'KavachNight-EnvironmentalAlerts'),
    checkIns: optional('CHECKINS_TABLE', 'KavachNight-CheckIns'),
    triageMessages: optional('TRIAGE_TABLE', 'KavachNight-TriageMessages'),
    reports: optional('REPORTS_TABLE', 'KavachNight-Reports'),
    settings: optional('SETTINGS_TABLE', 'KavachNight-Settings'),
  },
  reportsBucket: optional('REPORTS_BUCKET', 'kavachnight-reports'),
  auditBucket: optional('AUDIT_BUCKET', 'kavachnight-audit-trail'),
  stateMachineArn: optional('ESCALATION_STATE_MACHINE_ARN', ''),
  bedrockModelId: optional('BEDROCK_MODEL_ID', 'anthropic.claude-3-5-haiku-20241022-v1:0'),
  defaults: {
    temperatureThresholdC: Number(optional('DEFAULT_TEMP_THRESHOLD_C', '2')),
    aqiThreshold: Number(optional('DEFAULT_AQI_THRESHOLD', '300')),
    slaSeconds: Number(optional('DEFAULT_SLA_SECONDS', '600')),
    checkInScheduleTime: optional('DEFAULT_CHECKIN_SCHEDULE_TIME', '21:00'),
    missedCheckInWindowMinutes: Number(optional('MISSED_CHECKIN_WINDOW_MINUTES', '45')),
  },
  getRequired: required,
}
