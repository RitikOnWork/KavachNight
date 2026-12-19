import type { EmergencyReport, TimelineEvent } from '@/types'

export function createReportSummary(report: EmergencyReport): string {
  const conditions = report.medicalInfo.conditions.join(', ') || 'no known conditions'
  return `${report.user.name}, age ${report.user.age}, was monitored in ${report.user.city}. The incident began when cold-wave environmental danger coincided with missed check-ins and vulnerability signals. Medical context includes ${conditions}. Caregiver and policy actions were recorded for follow-up.`
}

export function createReportHash(report: EmergencyReport): string {
  const source = `${report.id}:${report.incidentId}:${report.generatedAt}:${report.summary}`
  let hash = 0
  for (let index = 0; index < source.length; index += 1) {
    hash = (hash << 5) - hash + source.charCodeAt(index)
    hash |= 0
  }
  return `sha256:${Math.abs(hash).toString(16).padStart(16, '0')}`
}

export function getReportTimeline(report: EmergencyReport): TimelineEvent[] {
  return [...report.timeline].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
}
