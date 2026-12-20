import { randomUUID } from 'node:crypto'
import { ScanCommand } from '@aws-sdk/lib-dynamodb'
import { ddb } from '../shared/dynamoClient'
import { env } from '../shared/env'
import { distanceKm, estimateEtaMinutes } from '../shared/geo'
import type { Clinic, EnvironmentalReading, PreArrivalBrief, RouteEstimate, User } from '../models/types'

/**
 * KavachRoute: nearest-clinic lookup with a fog-risk flag kept separate
 * from the ETA number itself (ETA is a straight-line estimate; fog risk is
 * a qualitative warning that real travel time may run longer, since no
 * paid routing/ETA API is wired up for this build).
 */
export async function listClinics(): Promise<Clinic[]> {
  const result = await ddb.send(new ScanCommand({ TableName: env.tables.clinics }))
  return (result.Items ?? []) as Clinic[]
}

export async function nearestClinics(
  location: { lat: number; lng: number },
  environment: EnvironmentalReading | undefined,
  limit = 3,
): Promise<RouteEstimate[]> {
  const clinics = await listClinics()
  return clinics
    .map((clinic) => {
      const km = distanceKm(location, clinic.location)
      return {
        clinic,
        distanceKm: Number(km.toFixed(1)),
        etaMinutes: estimateEtaMinutes(km),
        fogRisk: fogRiskFor(environment),
      }
    })
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit)
}

function fogRiskFor(environment: EnvironmentalReading | undefined): RouteEstimate['fogRisk'] {
  const visibilityM = environment?.visibilityM
  if (visibilityM === undefined) return { level: 'none', note: 'No visibility reading available.' }
  if (visibilityM <= 500) {
    return { level: 'severe', note: 'Visibility under 500m: actual travel time is likely well above the ETA shown.' }
  }
  if (visibilityM <= 1000) {
    return { level: 'moderate', note: 'Dense fog reported: actual travel time may exceed the ETA shown.' }
  }
  return { level: 'none', note: 'No significant fog reported.' }
}

/** Computed on demand (not persisted): it is a point-in-time combination of
 * the user's profile, the nearest clinic, and the current environmental
 * reading, each of which is independently stored and audited already. */
export async function generatePreArrivalBrief(
  incidentId: string,
  user: User,
  environment: EnvironmentalReading | undefined,
): Promise<PreArrivalBrief | undefined> {
  const [estimate] = await nearestClinics(user.location, environment, 1)
  if (!estimate) return undefined

  return {
    id: `brief-${randomUUID()}`,
    incidentId,
    user: {
      id: user.id,
      name: user.name,
      age: user.age,
      medicalConditions: user.medicalConditions,
      medications: user.medications,
      location: user.location,
    },
    clinic: estimate.clinic,
    route: estimate,
    generatedAt: new Date().toISOString(),
  }
}
