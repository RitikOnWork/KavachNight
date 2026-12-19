import type { EventBridgeEvent } from 'aws-lambda'
import { env } from '../shared/env'
import { getLatestReading } from '../services/environmentService'
import { openIncident } from '../services/incidentService'
import { computeRisk, isIncidentTriggerable } from '../services/riskEngine'
import { getMonitoringSettings } from '../services/settingsService'
import { listUsers } from '../services/userService'
import type { UserSignals } from '../models/types'

/**
 * Silent Watchdog & Anomaly Fusion.
 *
 * Runs on an EventBridge schedule (every few minutes overnight). For each
 * user it fuses the latest hyperlocal environmental reading with their
 * check-in/telemetry state. The zero-spam rule lives in riskEngine:
 * an incident is only opened when BOTH environmental danger AND a
 * vulnerability signal (missed check-in, abnormal heart rate, stalled GPS,
 * or manual SOS) are present at the same time.
 */
export async function handler(_event: EventBridgeEvent<string, unknown>): Promise<void> {
  const users = await listUsers()
  const now = Date.now()

  await Promise.all(
    users.map(async (user) => {
      const [reading, monitoring] = await Promise.all([
        getLatestReading(user.id),
        getMonitoringSettings(user.id),
      ])
      if (!reading) return // no telemetry yet for this user; nothing to fuse

      const minutesSinceCheckIn = (now - new Date(user.lastCheckIn).getTime()) / 60_000
      const missedCheckIns = Math.floor(minutesSinceCheckIn / env.defaults.missedCheckInWindowMinutes)

      const signals: UserSignals = {
        missedCheckIns,
        // Real deployments wire these from wearable/phone telemetry events
        // (ingested separately into the same user record); the watchdog
        // only fuses what is already on file, it never invents a signal.
        heartRateAbnormal: Boolean((user as unknown as { heartRateAbnormal?: boolean }).heartRateAbnormal),
        gpsStalled: Boolean((user as unknown as { gpsStalled?: boolean }).gpsStalled),
        manualSos: Boolean((user as unknown as { manualSos?: boolean }).manualSos),
      }

      const assessment = computeRisk(reading, user.id, signals, new Date().toISOString())
      if (!isIncidentTriggerable(assessment)) return

      await openIncident(user.id, assessment, user.lastCheckIn, monitoring.slaSeconds)
    }),
  )
}
