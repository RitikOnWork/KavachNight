import { GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb'
import { ddb } from '../shared/dynamoClient'
import { env } from '../shared/env'
import type { MonitoringSettings, NotificationPreferences } from '../models/types'

const DEFAULT_MONITORING: MonitoringSettings = {
  temperatureThresholdC: env.defaults.temperatureThresholdC,
  aqiThreshold: env.defaults.aqiThreshold,
  slaSeconds: env.defaults.slaSeconds,
  checkInScheduleTime: env.defaults.checkInScheduleTime,
  timezone: env.defaults.morningAuditTimezone,
  morningAuditTime: env.defaults.morningAuditTime,
}

const DEFAULT_NOTIFICATIONS: NotificationPreferences = {
  push: true,
  sms: true,
  call: true,
  email: false,
  caregiverAlerts: true,
  escalationDelayMinutes: 10,
  snoozeDurationMinutes: 30,
}

export async function getMonitoringSettings(userId: string): Promise<MonitoringSettings> {
  const result = await ddb.send(
    new GetCommand({ TableName: env.tables.settings, Key: { userId, sk: 'monitoring' } }),
  )
  return (result.Item?.value as MonitoringSettings) ?? DEFAULT_MONITORING
}

export async function putMonitoringSettings(
  userId: string,
  settings: MonitoringSettings,
): Promise<MonitoringSettings> {
  await ddb.send(
    new PutCommand({
      TableName: env.tables.settings,
      Item: { userId, sk: 'monitoring', value: settings },
    }),
  )
  return settings
}

export async function getNotificationPreferences(userId: string): Promise<NotificationPreferences> {
  const result = await ddb.send(
    new GetCommand({ TableName: env.tables.settings, Key: { userId, sk: 'notifications' } }),
  )
  return (result.Item?.value as NotificationPreferences) ?? DEFAULT_NOTIFICATIONS
}

export async function putNotificationPreferences(
  userId: string,
  prefs: NotificationPreferences,
): Promise<NotificationPreferences> {
  await ddb.send(
    new PutCommand({
      TableName: env.tables.settings,
      Item: { userId, sk: 'notifications', value: prefs },
    }),
  )
  return prefs
}
