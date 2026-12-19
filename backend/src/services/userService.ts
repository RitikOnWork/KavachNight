import { GetCommand, PutCommand, ScanCommand } from '@aws-sdk/lib-dynamodb'
import { ddb } from '../shared/dynamoClient'
import { env } from '../shared/env'
import { notFound } from '../shared/http'
import type { EmergencyContactSettings, ProfileSettings, User } from '../models/types'

export async function listUsers(): Promise<User[]> {
  const result = await ddb.send(new ScanCommand({ TableName: env.tables.users }))
  return (result.Items ?? []) as User[]
}

export async function getUser(id: string): Promise<User> {
  const result = await ddb.send(new GetCommand({ TableName: env.tables.users, Key: { id } }))
  if (!result.Item) throw notFound(`User ${id} not found`)
  return result.Item as User
}

export async function updateProfile(id: string, profile: ProfileSettings): Promise<ProfileSettings> {
  const user = await getUser(id)
  const updated: User = {
    ...user,
    name: profile.name,
    phone: profile.phone,
    location: { ...user.location, address: profile.address },
    language: profile.uiLanguage,
  }
  await ddb.send(new PutCommand({ TableName: env.tables.users, Item: updated }))
  return profile
}

export async function updateEmergencyContacts(
  id: string,
  contacts: EmergencyContactSettings[],
): Promise<EmergencyContactSettings[]> {
  const user = await getUser(id)
  const primary = contacts[0]
  const updated: User = {
    ...user,
    caregiver: primary
      ? { name: primary.name, phone: primary.phone, relation: primary.relation }
      : user.caregiver,
  }
  await ddb.send(new PutCommand({ TableName: env.tables.users, Item: updated }))
  // Emergency contacts beyond the primary caregiver are stored in the Settings table.
  await ddb.send(
    new PutCommand({
      TableName: env.tables.settings,
      Item: { userId: id, sk: 'emergency-contacts', contacts },
    }),
  )
  return contacts
}
