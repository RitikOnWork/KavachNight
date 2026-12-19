import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatTime(date: Date | string): string {
  const d = new Date(date)
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

export function formatDate(date: Date | string): string {
  const d = new Date(date)
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function formatDateTime(date: Date | string): string {
  const d = new Date(date)
  return `${formatDate(d)} at ${formatTime(d)}`
}

export function formatRelativeTime(date: Date | string): string {
  const d = new Date(date)
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return formatDate(d)
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
}

export function getStatusColor(status: string): 'safe' | 'attention' | 'critical' | 'monitoring' {
  switch (status) {
    case 'monitoring':
    case 'checkin-sent':
    case 'resolved':
      return 'monitoring'
    case 'awaiting-response':
    case 'level-1':
      return 'attention'
    case 'level-2':
    case 'acknowledged':
      return 'critical'
    case 'false-alarm':
      return 'safe'
    default:
      return 'monitoring'
  }
}

export function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    monitoring: 'Monitoring',
    'checkin-sent': 'Check-in Sent',
    'awaiting-response': 'Awaiting Response',
    'level-1': 'Level 1 - Mild',
    'level-2': 'Level 2 - Critical',
    acknowledged: 'Acknowledged',
    resolved: 'Resolved',
    'false-alarm': 'False Alarm',
  }
  return labels[status] || status
}

export function getRoleLabel(role: string): string {
  const labels: Record<string, string> = {
    elderly: 'Elderly',
    'night-shift': 'Night Shift',
    caregiver: 'Caregiver',
    admin: 'Admin',
  }
  return labels[role] || role
}

export function getVulnerabilityLabel(vuln: string): string {
  const labels: Record<string, string> = {
    'missed-checkin': 'Missed Check-in',
    'abnormal-heart-rate': 'Abnormal Heart Rate',
    'stalled-gps': 'Stalled GPS',
    'fall-detected': 'Fall Detected',
    'temperature-drop': 'Body Temp Drop',
    'manual-sos': 'Manual SOS',
  }
  return labels[vuln] || vuln
}

export function getDangerLabel(danger: string): string {
  const labels: Record<string, string> = {
    'extreme-cold': 'Extreme Cold Wave',
    'storm-warning': 'Storm Warning',
    'power-outage': 'Power Outage',
    'air-quality': 'Poor Air Quality',
    'flood-risk': 'Flood Risk',
  }
  return labels[danger] || danger
}

export function calculateRiskLevel(score: number): 'low' | 'medium' | 'high' | 'critical' {
  if (score >= 80) return 'critical'
  if (score >= 60) return 'high'
  if (score >= 40) return 'medium'
  return 'low'
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number,
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout>
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(() => fn(...args), delay)
  }
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function percentage(value: number, total: number): number {
  if (total === 0) return 0
  return Math.round((value / total) * 100)
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function getSecondsUntil(date: Date | string): number {
  return Math.max(0, Math.ceil((new Date(date).getTime() - Date.now()) / 1000))
}
