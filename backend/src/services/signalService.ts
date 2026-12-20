import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { ddb } from '../shared/dynamoClient'
import { env } from '../shared/env'
import type { SignalEvent, UserSignals } from '../models/types'

/**
 * SignalsTable: raw telemetry events from wearables/phones (heart rate, GPS,
 * manual SOS). This replaces reading ad-hoc fields off the User record --
 * the watchdog now fuses the actual most-recent signal per type instead of
 * guessing from the user document.
 */
export async function recordSignal(signal: SignalEvent): Promise<void> {
  await ddb.send(
    new PutCommand({
      TableName: env.tables.signals,
      Item: signal,
    }),
  )
}

export async function recentSignalsForUser(userId: string, sinceMinutes = 180): Promise<SignalEvent[]> {
  const result = await ddb.send(
    new QueryCommand({
      TableName: env.tables.signals,
      KeyConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: { ':userId': userId },
      ScanIndexForward: false,
      Limit: 50,
    }),
  )
  const cutoff = Date.now() - sinceMinutes * 60_000
  return ((result.Items ?? []) as SignalEvent[]).filter((signal) => new Date(signal.at).getTime() >= cutoff)
}

/** Fuses the most recent raw signals into the shape the risk engine expects. */
export async function fuseUserSignals(userId: string, missedCheckIns: number): Promise<UserSignals> {
  const recent = await recentSignalsForUser(userId)
  const latestOfType = (type: SignalEvent['type']) => recent.find((signal) => signal.type === type)

  return {
    missedCheckIns,
    heartRateAbnormal: latestOfType('heart_rate')?.abnormal === true,
    gpsStalled: latestOfType('gps')?.stalled === true,
    manualSos: latestOfType('manual_sos') !== undefined,
  }
}
