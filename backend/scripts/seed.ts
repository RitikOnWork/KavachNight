/**
 * Seeds DynamoDB with demo users, environmental readings and alerts so the
 * real backend can reproduce the frontend's mock-data demo (see
 * frontend/src/mocks/data.ts and docs/DEMO_SCRIPT.md).
 *
 * Run after `cdk deploy`, with AWS credentials for the target account:
 *   npm run seed
 */
import { PutCommand } from '@aws-sdk/lib-dynamodb'
import { ddb } from '../src/shared/dynamoClient'
import { env } from '../src/shared/env'
import type { EnvironmentalAlert, EnvironmentalReading, User } from '../src/models/types'

const now = Date.now()
const iso = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString()

const users: User[] = [
  {
    id: 'user-delhi-01',
    name: 'Rajesh Kumar',
    age: 72,
    role: 'elderly',
    language: 'hi',
    city: 'Delhi',
    location: { lat: 28.6139, lng: 77.209, address: 'Karol Bagh, Delhi' },
    medicalConditions: ['Hypertension', 'Type 2 diabetes'],
    medications: ['Amlodipine', 'Metformin'],
    caregiver: { name: 'Neha Kumar', phone: '+91-9811001101', relation: 'Daughter' },
    lastCheckIn: iso(75),
    status: 'critical',
  },
  {
    id: 'user-ghaziabad-02',
    name: 'Sunita Devi',
    age: 68,
    role: 'elderly',
    language: 'hi',
    city: 'Ghaziabad',
    location: { lat: 28.6692, lng: 77.4538, address: 'Raj Nagar, Ghaziabad' },
    medicalConditions: ['COPD'],
    medications: ['Salbutamol inhaler'],
    caregiver: { name: 'Aman Verma', phone: '+91-9811001102', relation: 'Son' },
    lastCheckIn: iso(42),
    status: 'attention',
  },
  {
    id: 'user-lucknow-03',
    name: 'Mohammad Imran',
    age: 34,
    role: 'night_worker',
    language: 'hi',
    city: 'Lucknow',
    location: { lat: 26.8467, lng: 80.9462, address: 'Hazratganj, Lucknow' },
    medicalConditions: [],
    medications: [],
    caregiver: { name: 'Sana Imran', phone: '+91-9811001103', relation: 'Spouse' },
    lastCheckIn: iso(22),
    status: 'safe',
  },
]

const alerts: EnvironmentalAlert[] = [
  {
    id: 'env-delhi-cold',
    type: 'extreme-cold',
    severity: 'critical',
    area: 'Delhi NCR',
    description: 'Open-Meteo observation: cold conditions with apparent temperature near -6C.',
    startedAt: iso(180),
    source: 'Open-Meteo',
  },
]

function readingFor(user: User, hoursAgo: number): EnvironmentalReading {
  const coldWaveAnchor = hoursAgo <= 6 ? 4 : 0
  const temperature = -1.5 + Math.sin(hoursAgo / 4) * 2.4 - coldWaveAnchor
  return {
    timestamp: iso(hoursAgo * 60),
    outdoorTempC: Number(temperature.toFixed(1)),
    apparentTempC: Number((temperature - 4.2).toFixed(1)),
    windKmh: 12,
    humidity: 76,
    aqi: 310,
    aqiCategory: 'Very Poor',
    pm25: 180,
    visibilityM: 900,
    indoorTempC: user.status === 'critical' ? 11 : 20,
    heaterStatus: user.status === 'critical' ? 'faulty' : 'on',
    coPpm: user.status === 'critical' ? 10 : 2,
    coSensorStatus: 'connected',
    sensorConnected: true,
    batteryPercent: 82,
    dataSource: 'Open-Meteo',
    indoorDataSource: 'Simulated',
    observationKind: 'simulated',
  }
}

async function main() {
  for (const user of users) {
    await ddb.send(new PutCommand({ TableName: env.tables.users, Item: user }))
    for (let hoursAgo = 23; hoursAgo >= 0; hoursAgo -= 1) {
      await ddb.send(
        new PutCommand({
          TableName: env.tables.environmentalReadings,
          Item: { userId: user.id, ...readingFor(user, hoursAgo) },
        }),
      )
    }
  }
  for (const alert of alerts) {
    await ddb.send(new PutCommand({ TableName: env.tables.environmentalAlerts, Item: alert }))
  }
  // eslint-disable-next-line no-console
  console.log(`Seeded ${users.length} users, ${users.length * 24} readings, ${alerts.length} alerts.`)
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err)
  process.exit(1)
})
