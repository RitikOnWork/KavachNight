/**
 * In-memory stand-ins for the AWS SDK clients, used only when LOCAL_MODE=true
 * (see scripts/dev-server.ts). They duck-type the handful of `.send(command)`
 * calls the services actually make, so the real service/handler code is
 * exercised unchanged -- only the storage backend differs from deployed
 * DynamoDB/S3/SNS.
 */
import { env } from './env'

type KeySchema = { pk: string; sk?: string }

const KEY_SCHEMAS: Record<string, KeySchema> = {
  [env.tables.users]: { pk: 'id' },
  [env.tables.incidents]: { pk: 'id' },
  [env.tables.environmentalReadings]: { pk: 'userId', sk: 'timestamp' },
  [env.tables.environmentalAlerts]: { pk: 'id' },
  [env.tables.checkIns]: { pk: 'id' },
  [env.tables.triageMessages]: { pk: 'incidentId', sk: 'at' },
  [env.tables.reports]: { pk: 'id' },
  [env.tables.settings]: { pk: 'userId', sk: 'sk' },
  [env.tables.careReports]: { pk: 'id' },
  [env.tables.signals]: { pk: 'userId', sk: 'at' },
  [env.tables.auditLogs]: { pk: 'incidentId', sk: 'at' },
  [env.tables.responders]: { pk: 'id', sk: 'sk' },
  [env.tables.clinics]: { pk: 'id' },
}

function schemaFor(tableName: string): KeySchema {
  return KEY_SCHEMAS[tableName] ?? { pk: 'id' }
}

function keyOf(schema: KeySchema, item: Record<string, unknown>): string {
  const pk = String(item[schema.pk])
  return schema.sk ? `${pk}#${String(item[schema.sk])}` : pk
}

class LocalDynamoClient {
  private tables = new Map<string, Map<string, Record<string, unknown>>>()

  private table(name: string) {
    if (!this.tables.has(name)) this.tables.set(name, new Map())
    return this.tables.get(name)!
  }

  async send(command: { constructor: { name: string }; input: Record<string, unknown> }) {
    const input = command.input
    const tableName = input.TableName as string
    const schema = schemaFor(tableName)
    const table = this.table(tableName)

    switch (command.constructor.name) {
      case 'GetCommand': {
        const key = keyOf(schema, input.Key as Record<string, unknown>)
        return { Item: table.get(key) }
      }
      case 'PutCommand': {
        const item = input.Item as Record<string, unknown>
        table.set(keyOf(schema, item), item)
        return {}
      }
      case 'ScanCommand': {
        return { Items: [...table.values()] }
      }
      case 'QueryCommand': {
        return { Items: queryTable(table, schema, input) }
      }
      default:
        throw new Error(`LocalDynamoClient: unsupported command ${command.constructor.name}`)
    }
  }
}

function queryTable(
  table: Map<string, Record<string, unknown>>,
  schema: KeySchema,
  input: Record<string, unknown>,
): Record<string, unknown>[] {
  const values = (input.ExpressionAttributeValues ?? {}) as Record<string, unknown>
  const indexName = input.IndexName as string | undefined
  // Every query in this codebase uses a single-attribute KeyConditionExpression
  // shaped "attr = :attr" (base table or GSI); the GSI's pk is just a plain
  // attribute on the item too, so reading it straight off the expression
  // works for both cases without needing per-index schema metadata.
  const expression = String(input.KeyConditionExpression ?? '')
  const pkAttr = expression.split('=')[0]?.trim() || schema.pk
  const pkValue = Object.values(values)[0]

  let items = [...table.values()].filter((item) => item[pkAttr] === pkValue)

  const sortKey = indexName ? inferSortKey(items) : schema.sk
  if (sortKey) {
    items = items.sort((a, b) => String(a[sortKey]).localeCompare(String(b[sortKey])))
  }
  if (input.ScanIndexForward === false) items = items.reverse()
  if (typeof input.Limit === 'number') items = items.slice(0, input.Limit)
  return items
}

function inferSortKey(items: Record<string, unknown>[]): string | undefined {
  const candidate = items[0]
  if (!candidate) return undefined
  return ['timestamp', 'at', 'startedAt', 'sentAt', 'dispatchedAt'].find((key) => key in candidate)
}

class LocalS3Client {
  private objects = new Map<string, string>()

  async send(command: { constructor: { name: string }; input: Record<string, unknown> }) {
    if (command.constructor.name === 'PutObjectCommand') {
      const key = `${command.input.Bucket}/${command.input.Key}`
      this.objects.set(key, String(command.input.Body))
      // eslint-disable-next-line no-console
      console.log(`[local-s3] wrote ${key} (${String(command.input.Body).length} bytes)`)
      return {}
    }
    throw new Error(`LocalS3Client: unsupported command ${command.constructor.name}`)
  }
}

class LocalSnsClient {
  async send(command: { constructor: { name: string }; input: Record<string, unknown> }) {
    if (command.constructor.name === 'PublishCommand') {
      // eslint-disable-next-line no-console
      console.log(`[local-sns] to ${command.input.PhoneNumber}: ${command.input.Message}`)
      return { MessageId: 'local-message-id' }
    }
    throw new Error(`LocalSnsClient: unsupported command ${command.constructor.name}`)
  }
}

export const isLocalMode = process.env.LOCAL_MODE === 'true'
export const localDdb = new LocalDynamoClient()
export const localS3 = new LocalS3Client()
export const localSns = new LocalSnsClient()
