import { SESClient } from '@aws-sdk/client-ses'
import { env } from './env'
import { isLocalMode } from './localAwsClients'
import type { DocumentClientLike } from './dynamoClient'

class LocalSesClient implements DocumentClientLike {
  async send(command: { constructor: { name: string }; input: Record<string, unknown> }) {
    if (command.constructor.name === 'SendEmailCommand') {
      const dest = (command.input.Destination as { ToAddresses?: string[] })?.ToAddresses?.join(', ')
      // eslint-disable-next-line no-console
      console.log(`[local-ses] email to ${dest}`)
      return { MessageId: 'local-email-id' }
    }
    throw new Error(`LocalSesClient: unsupported command ${command.constructor.name}`)
  }
}

export const ses: DocumentClientLike = isLocalMode ? new LocalSesClient() : new SESClient({ region: env.region })
