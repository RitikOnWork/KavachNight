import type { EventBridgeEvent } from 'aws-lambda'
import { getLatestReading } from '../services/environmentService'
import { listIncidentsForUser } from '../services/incidentService'
import { notifyCaregiver } from '../services/notificationService'
import { listUsers } from '../services/userService'
import { EscalationStage } from '../models/types'

/**
 * Morning safety audit. Runs once daily (see the EventBridge rule in the
 * CDK stack) after the overnight cold-wave window closes. Unlike the
 * watchdog, this does not open new incidents -- it is a digest: anyone
 * whose last environmental reading still looks dangerous and who has an
 * unresolved incident gets a morning summary sent to their caregiver, so
 * nothing from overnight is silently forgotten once daytime monitoring
 * relaxes.
 */
export async function handler(_event: EventBridgeEvent<string, unknown>): Promise<void> {
  const users = await listUsers()

  await Promise.all(
    users.map(async (user) => {
      const [reading, incidents] = await Promise.all([getLatestReading(user.id), listIncidentsForUser(user.id)])
      const unresolved = incidents.filter(
        (incident) => incident.stage !== EscalationStage.Resolved && incident.resolution === undefined,
      )
      if (unresolved.length === 0) return

      const coldOvernight = reading !== undefined && reading.outdoorTempC <= 2
      const summary = coldOvernight
        ? `Morning audit: ${user.name} had ${unresolved.length} unresolved cold-wave incident(s) overnight that may still need follow-up.`
        : `Morning audit: ${user.name} has ${unresolved.length} unresolved incident(s) carried over from overnight.`

      await notifyCaregiver(user, unresolved[0], summary)
    }),
  )
}
