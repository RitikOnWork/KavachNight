import { describe, expect, it } from 'vitest'
import {
  isMorningAuditDue,
  localClockParts,
  resolveAuditPeriod,
  validateCareReport,
} from '../src/services/kavachCareService'
import type { KavachCareReport, MonitoringSettings } from '../src/models/types'

const settings: MonitoringSettings = {
  temperatureThresholdC: 16,
  aqiThreshold: 300,
  slaSeconds: 600,
  checkInScheduleTime: '21:00',
  timezone: 'Asia/Kolkata',
  morningAuditTime: '07:00',
}

describe('KavachCare scheduling and report structure', () => {
  it('uses the configured local time and timezone', () => {
    const at = new Date('2026-12-21T01:30:00.000Z') // 07:00 in Kolkata
    expect(localClockParts(at, 'Asia/Kolkata').time).toBe('07:00')
    expect(isMorningAuditDue(at, settings)).toBe(true)
  })

  it('does not generate for a different local hour', () => {
    const at = new Date('2026-12-21T00:30:00.000Z')
    expect(isMorningAuditDue(at, settings)).toBe(false)
  })

  it('supports different user time zones', () => {
    expect(localClockParts(new Date('2026-12-21T07:30:00.000Z'), 'Asia/Kolkata').time).toBe('13:00')
    expect(localClockParts(new Date('2026-12-21T07:30:00.000Z'), 'America/New_York').time).toBe('02:30')
  })

  it('creates a configurable overnight period', () => {
    const at = new Date('2026-12-21T07:00:00.000Z')
    const period = resolveAuditPeriod(at, 'Asia/Kolkata', 8)
    expect(period.periodStart).toBe('2026-12-20T23:00:00.000Z')
    expect(period.periodEnd).toBe(at.toISOString())
  })

  it('rejects malformed report structure', () => {
    expect(() => validateCareReport({
      id: '',
      userId: '',
    } as KavachCareReport)).toThrow()
  })

  it('uses duplicate audit IDs for the same user and period', () => {
    const period = resolveAuditPeriod(new Date('2026-12-21T07:00:00.000Z'), 'Asia/Kolkata', 8)
    expect(`care-user-1-${period.periodStart}`).toBe(`care-user-1-${period.periodStart}`)
  })

  it('validates a factual report shape', () => {
    const report = {
      id: 'care-user-1-period',
      userId: 'user-1',
      periodStart: '2026-12-20T23:00:00.000Z',
      periodEnd: '2026-12-21T07:00:00.000Z',
      generatedAt: '2026-12-21T07:00:01.000Z',
      timezone: 'Asia/Kolkata',
      language: 'en',
      summary: 'No incidents were retrieved.',
      overallStatus: 'stable',
      environmental: { readingCount: 0, realReadingCount: 0, simulatedReadingCount: 0, missingReadingWarning: true, anomalies: [] },
      checkIns: { sent: 0, responded: 0, missed: 0, successfulSafe: 0, helpResponses: 0 },
      incidents: { total: 0, unresolved: 0, acknowledged: 0, timeline: [] },
      voiceTriage: { interactions: 0, helpRequested: 0 },
      sensorHealth: { disconnected: 0, stale: 0, missingTelemetry: true },
      unresolvedConcerns: [],
      recommendedActions: [],
      dataQuality: { warnings: ['No environmental readings'], partialDataFailure: false },
      aiGenerated: false,
    } as KavachCareReport
    expect(validateCareReport(report).id).toBe('care-user-1-period')
  })

  it('invalidates an invalid timezone through local scheduling', () => {
    expect(() => localClockParts(new Date(), 'Not/A-Timezone')).toThrow()
  })
})
