import { PublishCommand } from '@aws-sdk/client-sns'
import { sns } from '../shared/snsClient'
import type { Incident, User } from '../models/types'
import { appendIncidentTimeline } from './incidentService'

/**
 * Allowlisted outbound-notification tool. Every call here is audited by the
 * caller (watchdog/escalation Lambdas) so Level 2 dispatches always have a
 * paper trail in S3, matching the "policy-guarded action" requirement.
 */
export async function notifyCaregiver(
  user: User,
  incident: Incident,
  message: string,
  reportUrl?: string,
): Promise<void> {
  if (!user.caregiver.phone) return
  const notificationType = reportUrl ? 'level2' : 'level1'
  const alreadyNotified = incident.timeline.some((event) =>
    event.type === 'notification' && event.detail.includes(notificationType))
  if (alreadyNotified) return
  const body = reportUrl ? `${message}\nEmergency Context Brief: ${reportUrl}` : message
  await sns.send(
    new PublishCommand({
      PhoneNumber: user.caregiver.phone,
      Message: body,
      MessageAttributes: {
        incidentId: { DataType: 'String', StringValue: incident.id },
        severity: { DataType: 'String', StringValue: incident.severity },
      },
    }),
  )
  await appendIncidentTimeline(
    incident.id,
    'policy_engine',
    'notification',
    `${notificationType} caregiver notification sent`,
    `Authorised caregiver notification completed: ${notificationType}.`,
  )
}

export function level1Message(user: User): string {
  return `KavachNight: ${user.name} has not confirmed they are safe during a cold-wave alert. Nearest warm shelter routing and reminder routines have been triggered automatically.`
}

export function level2Message(user: User): string {
  return `KavachNight URGENT: ${user.name} is unresponsive during a severe cold-wave/fog event. Please check on them immediately or contact emergency services.`
}
