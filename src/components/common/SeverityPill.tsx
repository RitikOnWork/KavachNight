import { Badge } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'

export type Severity = 'low' | 'medium' | 'high' | 'critical'

const severityKeys: Record<Severity, string> = {
  low: 'components.severity.low',
  medium: 'components.severity.medium',
  high: 'components.severity.high',
  critical: 'components.severity.critical',
}

const severityVariants = {
  low: 'safe',
  medium: 'monitoring',
  high: 'attention',
  critical: 'critical',
} as const

export function SeverityPill({ severity }: { severity: Severity }) {
  const { t } = useTranslation()
  return <Badge variant={severityVariants[severity]}>{t(severityKeys[severity])}</Badge>
}
