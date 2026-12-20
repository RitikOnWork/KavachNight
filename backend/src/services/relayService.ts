import { randomInt, randomUUID } from 'node:crypto'
import { GetCommand, PutCommand, QueryCommand, ScanCommand } from '@aws-sdk/lib-dynamodb'
import { PublishCommand } from '@aws-sdk/client-sns'
import { ddb } from '../shared/dynamoClient'
import { env } from '../shared/env'
import { badRequest, notFound } from '../shared/http'
import { distanceKm } from '../shared/geo'
import { sns } from '../shared/snsClient'
import type { Responder, ResponderDispatch } from '../models/types'

/**
 * Kavach Relay: opt-in neighbour responder network. A responder is only
 * ever contacted after an explicit dispatch from a Level 2 escalation (see
 * handlers/escalation.ts), never proactively, and only confirms via a
 * short-lived OTP so a wrong number can't be told someone's exact address.
 *
 * RespondersTable holds two item shapes keyed by (id, sk): responder
 * profiles (sk='profile', or absent pre-existing seed data) and dispatch
 * records (sk='dispatch#{dispatchId}', with an 'incidentId' GSI). Scans for
 * profiles tolerate dispatch rows because dispatch items simply lack
 * `available`/`verified` and get filtered out.
 */
export async function listResponders(): Promise<Responder[]> {
  const result = await ddb.send(new ScanCommand({ TableName: env.tables.responders }))
  return (result.Items ?? []) as Responder[]
}

export async function findNearbyResponders(
  location: { lat: number; lng: number },
  radiusKm = env.relay.searchRadiusKm,
): Promise<(Responder & { distanceKm: number })[]> {
  const responders = await listResponders()
  return responders
    .filter((responder) => responder.available && responder.verified)
    .map((responder) => ({ ...responder, distanceKm: Number(distanceKm(location, responder.location).toFixed(1)) }))
    .filter((responder) => responder.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm)
}

function generateOtp(): string {
  return String(randomInt(100000, 999999))
}

/** Dispatches the nearest available, verified responder and texts them a
 * one-time code; they must verify it before any address detail is released
 * to them, so a dispatch alone never leaks a vulnerable person's location. */
export async function dispatchNearestResponder(
  incidentId: string,
  location: { lat: number; lng: number },
): Promise<ResponderDispatch | undefined> {
  const nearby = await findNearbyResponders(location)
  const responder = nearby[0]
  if (!responder) return undefined

  const otp = generateOtp()
  const dispatch: ResponderDispatch = {
    id: `dispatch-${randomUUID()}`,
    incidentId,
    responderId: responder.id,
    status: 'otp_sent',
    otpExpiresAt: new Date(Date.now() + env.relay.otpTtlMinutes * 60_000).toISOString(),
    dispatchedAt: new Date().toISOString(),
  }
  await ddb.send(new PutCommand({ TableName: env.tables.responders, Item: { ...dispatch, sk: `dispatch#${dispatch.id}`, otp } }))
  await sns.send(
    new PublishCommand({
      PhoneNumber: responder.phone,
      Message: `KavachNight: a neighbour nearby may need urgent help tonight. Reply with code ${otp} within ${env.relay.otpTtlMinutes} minutes to confirm you can check on them.`,
    }),
  )
  return dispatch
}

export async function verifyResponderOtp(dispatchId: string, otp: string): Promise<ResponderDispatch> {
  const result = await ddb.send(
    new GetCommand({ TableName: env.tables.responders, Key: { id: dispatchId, sk: `dispatch#${dispatchId}` } }),
  )
  const record = result.Item as (ResponderDispatch & { otp: string }) | undefined
  if (!record) throw notFound(`Dispatch ${dispatchId} not found`)
  if (new Date(record.otpExpiresAt).getTime() < Date.now()) {
    await save({ ...record, status: 'expired' })
    throw badRequest('OTP has expired; a new responder must be dispatched')
  }
  if (record.otp !== otp) throw badRequest('Incorrect OTP')

  const updated: ResponderDispatch = { ...record, status: 'verified', verifiedAt: new Date().toISOString() }
  await save({ ...updated, otp: record.otp })
  return updated
}

export async function acknowledgeDispatch(dispatchId: string): Promise<ResponderDispatch> {
  const result = await ddb.send(
    new GetCommand({ TableName: env.tables.responders, Key: { id: dispatchId, sk: `dispatch#${dispatchId}` } }),
  )
  const record = result.Item as (ResponderDispatch & { otp: string }) | undefined
  if (!record) throw notFound(`Dispatch ${dispatchId} not found`)
  const updated: ResponderDispatch = { ...record, status: 'acknowledged', acknowledgedAt: new Date().toISOString() }
  await save({ ...updated, otp: record.otp })
  return updated
}

export async function dispatchesForIncident(incidentId: string): Promise<ResponderDispatch[]> {
  const result = await ddb.send(
    new QueryCommand({
      TableName: env.tables.responders,
      IndexName: 'byIncident',
      KeyConditionExpression: 'incidentId = :incidentId',
      ExpressionAttributeValues: { ':incidentId': incidentId },
    }),
  )
  return ((result.Items ?? []) as (ResponderDispatch & { otp?: string })[]).map(({ otp: _otp, ...dispatch }) => dispatch)
}

async function save(dispatch: ResponderDispatch & { otp: string }): Promise<void> {
  await ddb.send(new PutCommand({ TableName: env.tables.responders, Item: { ...dispatch, sk: `dispatch#${dispatch.id}` } }))
}
