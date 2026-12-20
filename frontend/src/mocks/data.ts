import {
  EscalationStage,
  type DashboardMetrics,
  type EnvironmentalAlert,
  type EnvironmentalReading,
  type EmergencyReport,
  type Incident,
  type Report,
  type TimelineEvent,
  type User,
} from '@/types'

const now = Date.now()
const iso = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString()

export const mockUsers: User[] = [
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
  {
    id: 'user-chandigarh-04',
    name: 'Harpreet Singh',
    age: 76,
    role: 'elderly',
    language: 'en',
    city: 'Chandigarh',
    location: { lat: 30.7333, lng: 76.7794, address: 'Sector 22, Chandigarh' },
    medicalConditions: ['Heart disease'],
    medications: ['Atorvastatin'],
    caregiver: { name: 'Gurleen Kaur', phone: '+91-9811001104', relation: 'Daughter' },
    lastCheckIn: iso(58),
    status: 'attention',
  },
  {
    id: 'user-jaipur-05',
    name: 'Kavita Sharma',
    age: 29,
    role: 'night_worker',
    language: 'hi',
    city: 'Jaipur',
    location: { lat: 26.9124, lng: 75.7873, address: 'Vaishali Nagar, Jaipur' },
    medicalConditions: ['Asthma'],
    medications: ['Leukotriene inhibitor'],
    caregiver: { name: 'Rohit Sharma', phone: '+91-9811001105', relation: 'Brother' },
    lastCheckIn: iso(18),
    status: 'safe',
  },
  {
    id: 'user-amritsar-06',
    name: 'Balwinder Kaur',
    age: 81,
    role: 'elderly',
    language: 'en',
    city: 'Amritsar',
    location: { lat: 31.634, lng: 74.8723, address: 'Ranjit Avenue, Amritsar' },
    medicalConditions: ['Arthritis', 'Hypertension'],
    medications: ['Telmisartan'],
    caregiver: { name: 'Jasleen Kaur', phone: '+91-9811001106', relation: 'Granddaughter' },
    lastCheckIn: iso(91),
    status: 'critical',
  },
]

function timeline(incidentId: string, startedMinutesAgo: number, stage: EscalationStage): TimelineEvent[] {
  const events: TimelineEvent[] = [
    {
      id: `${incidentId}-1`,
      at: iso(startedMinutesAgo),
      actor: 'system',
      type: 'correlation',
      title: 'Zero-spam correlation matched',
      detail: 'Environmental danger and vulnerability signal coincided.',
    },
    {
      id: `${incidentId}-2`,
      at: iso(startedMinutesAgo - 2),
      actor: 'ai_agent',
      type: 'triage',
      title: 'AI triage completed',
      detail: 'Risk factors generated for frontend review; dispatch is not authorized.',
    },
  ]

  if (
    stage === EscalationStage.CheckinSent ||
    stage === EscalationStage.AwaitingResponse ||
    stage === EscalationStage.Level1Action ||
    stage === EscalationStage.Level2Escalated ||
    stage === EscalationStage.Acknowledged ||
    stage === EscalationStage.Resolved
  ) {
    events.push({
      id: `${incidentId}-3`,
      at: iso(startedMinutesAgo - 4),
      actor: 'policy_engine',
      type: 'checkin',
      title: 'Check-in sent',
      detail: 'Policy engine approved the check-in action.',
    })
  }

  if (
    stage === EscalationStage.Level1Action ||
    stage === EscalationStage.Level2Escalated ||
    stage === EscalationStage.Acknowledged ||
    stage === EscalationStage.Resolved
  ) {
    events.push({
      id: `${incidentId}-4`,
      at: iso(startedMinutesAgo - 8),
      actor: 'policy_engine',
      type: 'escalation',
      title: 'Escalation action authorized',
      detail: 'The policy engine applied the configured escalation ladder.',
    })
  }

  if (stage === EscalationStage.Acknowledged || stage === EscalationStage.Resolved) {
    events.push({
      id: `${incidentId}-5`,
      at: iso(startedMinutesAgo - 12),
      actor: 'caregiver',
      type: 'acknowledge',
      title: 'Caregiver acknowledged',
      detail: 'A caregiver took ownership of the incident.',
    })
  }

  return events
}

export function getMockIncidents(): Incident[] {
  return [
    {
      id: 'incident-delhi-101',
      userId: mockUsers[0].id,
      severity: 'critical',
      level: 2,
      stage: EscalationStage.Level2Escalated,
      startedAt: iso(30),
      lastCheckInAt: iso(75),
      slaDeadline: iso(-5),
      timeline: timeline('incident-delhi-101', 30, EscalationStage.Level2Escalated),
      reportId: 'report-delhi-101',
    },
    {
      id: 'incident-ghaziabad-102',
      userId: mockUsers[1].id,
      severity: 'medium',
      level: 1,
      stage: EscalationStage.AwaitingResponse,
      startedAt: iso(12),
      lastCheckInAt: iso(42),
      slaDeadline: iso(-3),
      timeline: timeline('incident-ghaziabad-102', 12, EscalationStage.AwaitingResponse),
    },
    {
      id: 'incident-amritsar-103',
      userId: mockUsers[5].id,
      severity: 'high',
      level: 1,
      stage: EscalationStage.Acknowledged,
      startedAt: iso(55),
      lastCheckInAt: iso(91),
      slaDeadline: iso(20),
      acknowledgedBy: 'Jasleen Kaur',
      acknowledgedAt: iso(25),
      timeline: timeline('incident-amritsar-103', 55, EscalationStage.Acknowledged),
    },
  ]
}

export function getMockEnvironmentalHistory(userId?: string): EnvironmentalReading[] {
  const user = mockUsers.find((item) => item.id === userId) ?? mockUsers[0]
  const cityOffset = user.city === 'Amritsar' ? 1 : user.city === 'Jaipur' ? 5 : 0

  return Array.from({ length: 24 }, (_, index) => {
    const hoursAgo = 23 - index
    const coldWaveAnchor = index === 17 ? 5.2 : index === 18 ? 4.5 : index === 19 ? 3.8 : 0
    const temperature = -1.5 + Math.sin(index / 4) * 2.4 + cityOffset + coldWaveAnchor
    return {
      timestamp: iso(hoursAgo * 60),
      outdoorTempC: Number(temperature.toFixed(1)),
      apparentTempC: Number((temperature - 4.2).toFixed(1)),
      windKmh: 8 + (index % 5) * 3,
      humidity: 72 + (index % 4) * 4,
      aqi: 280 + (index % 6) * 18,
      aqiCategory: 'Very Poor',
      pm25: 165 + (index % 5) * 12,
      visibilityM: 900 + (index % 4) * 250,
      indoorTempC: 11 + (index % 3),
      heaterStatus: index > 17 ? 'faulty' : 'on',
      coPpm: 4 + (index % 3),
    }
  })
}

export function getMockEnvironmentalAlerts(): EnvironmentalAlert[] {
  return [
    {
      id: 'env-delhi-cold',
      type: 'extreme-cold',
      severity: 'critical',
      area: 'Delhi NCR',
      description: 'Cold wave with apparent temperature near -6°C.',
      startedAt: iso(180),
      expiresAt: iso(-720),
      source: 'Open-Meteo',
    },
    {
      id: 'env-ghaziabad-power',
      type: 'power-outage',
      severity: 'high',
      area: 'Raj Nagar, Ghaziabad',
      description: 'Grid maintenance may affect heating backup.',
      startedAt: iso(90),
      expiresAt: iso(-120),
      source: 'Grid',
    },
  ]
}

export function getMockEmergencyReport(): EmergencyReport {
  const incident = getMockIncidents()[0]
  const user = mockUsers[0]
  const environment = getMockEnvironmentalHistory(user.id).at(-1)!

  return {
    id: 'report-delhi-101',
    incidentId: incident.id,
    summary: 'Cold-wave exposure coincided with missed check-ins, abnormal heart rate and stalled GPS.',
    user,
    environment,
    medicalInfo: {
      conditions: user.medicalConditions,
      medications: user.medications,
    },
    gps: user.location,
    timeline: incident.timeline,
    actionsTaken: ['Check-in sent', 'Caregiver alerted', 'Emergency brief generated'],
    generatedAt: iso(3),
  }
}

export function getMockReports(): Report[] {
  return [
    {
      id: 'report-delhi-101',
      incidentId: 'incident-delhi-101',
      title: 'Delhi cold-wave emergency brief',
      summary: 'Level 2 escalation with caregiver alert.',
      status: EscalationStage.Level2Escalated,
      createdAt: iso(3),
    },
  ]
}

export function getMockDashboardMetrics(): DashboardMetrics {
  return {
    totalUsers: mockUsers.length,
    activeIncidents: 3,
    criticalIncidents: 1,
    resolvedToday: 2,
    avgResponseTime: 4.2,
    checkInCompliance: 94,
    usersByRole: { elderly: 4, night_worker: 2 },
    incidentsByStatus: {
      [EscalationStage.Monitoring]: 0,
      [EscalationStage.CheckinSent]: 0,
      [EscalationStage.AwaitingResponse]: 1,
      [EscalationStage.Level1Action]: 0,
      [EscalationStage.Level2Escalated]: 1,
      [EscalationStage.Acknowledged]: 1,
      [EscalationStage.Resolved]: 0,
    },
    environmentalAlerts: getMockEnvironmentalAlerts(),
  }
}

export function getMockUsers(): User[] {
  return mockUsers
}
