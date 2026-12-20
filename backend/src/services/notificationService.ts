import { PublishCommand } from '@aws-sdk/client-sns'
import { SendEmailCommand } from '@aws-sdk/client-ses'
import { sns } from '../shared/snsClient'
import { ses } from '../shared/sesClient'
import { env } from '../shared/env'
import type { Incident, User } from '../models/types'
import { appendIncidentTimeline } from './incidentService'

export interface NotificationOutcome {
  sms: 'sent' | 'skipped' | 'failed'
  email: 'sent' | 'skipped' | 'failed'
}

/**
 * Allowlisted outbound-notification tool. Every call here is audited by the
 * caller (watchdog/escalation Lambdas) so Level 2 dispatches always have a
 * paper trail in S3, matching the "policy-guarded action" requirement.
 * SMS and email are independent: one channel failing (e.g. an unverified
 * SES identity in sandbox mode) never blocks the other or throws, so a
 * notification failure can't stall the escalation ladder.
 */
export async function notifyCaregiver(
  user: User,
  incident: Incident,
  message: string,
  reportUrl?: string,
): Promise<NotificationOutcome> {
  const notificationType = reportUrl ? 'level2' : 'level1'
  const alreadyNotified = incident.timeline.some((event) =>
    event.type === 'notification' && event.detail.includes(notificationType))
  if (alreadyNotified) return { sms: 'skipped', email: 'skipped' }
  const body = reportUrl ? `${message}\nEmergency Context Brief: ${reportUrl}` : message

  const sms = await attempt(user.caregiver.phone, () =>
    sns.send(
      new PublishCommand({
        PhoneNumber: user.caregiver.phone,
        Message: body,
        MessageAttributes: {
          incidentId: { DataType: 'String', StringValue: incident.id },
          severity: { DataType: 'String', StringValue: incident.severity },
        },
      }),
    ),
  )

  const email = await attempt(user.caregiver.email, () =>
    ses.send(
      new SendEmailCommand({
        Source: env.callerEmail,
        Destination: { ToAddresses: [user.caregiver.email!] },
        Message: {
          Subject: { Data: `KavachNight: incident ${incident.id} (${incident.severity})` },
          Body: { Text: { Data: body } },
        },
      }),
    ),
  )

  await appendIncidentTimeline(
    incident.id,
    'policy_engine',
    'notification',
    `${notificationType} caregiver notification sent`,
    `Authorised caregiver notification completed: ${notificationType}.`,
  )

  return { sms, email }
}

async function attempt(target: string | undefined, send: () => Promise<unknown>): Promise<'sent' | 'skipped' | 'failed'> {
  if (!target) return 'skipped'
  try {
    await send()
    return 'sent'
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[notificationService] delivery failed', err)
    return 'failed'
  }
}

export function level1Message(user: User): string {
  return `KavachNight: ${user.name} has not confirmed they are safe during a cold-wave alert. Nearest warm shelter routing and reminder routines have been triggered automatically.`
}

export function level2Message(user: User): string {
  return `KavachNight URGENT: ${user.name} is unresponsive during a severe cold-wave/fog event. Please check on them immediately or contact emergency services.`
}
