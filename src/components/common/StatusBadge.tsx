import { Badge } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import { EscalationStage } from '@/types'

export type DesignStatus = 'safe' | 'attention' | 'critical' | 'monitoring' | 'resolved'
export type StatusBadgeStatus = DesignStatus | EscalationStage

const statusKeys: Record<string, string> = {
  safe: 'components.status.safe',
  attention: 'components.status.attention',
  critical: 'components.status.critical',
  [EscalationStage.CheckinSent]: 'incidents.checkinSent',
  [EscalationStage.AwaitingResponse]: 'incidents.awaiting',
  [EscalationStage.Level1Action]: 'incidents.level1',
  [EscalationStage.Level2Escalated]: 'incidents.level2',
  [EscalationStage.Acknowledged]: 'incidents.acknowledged',
  [EscalationStage.Resolved]: 'incidents.resolved',
  [EscalationStage.Monitoring]: 'incidents.monitoring',
}

const statusVariants: Record<string, 'safe' | 'attention' | 'critical' | 'monitoring' | 'default'> = {
  safe: 'safe',
  attention: 'attention',
  critical: 'critical',
  [EscalationStage.CheckinSent]: 'monitoring',
  [EscalationStage.AwaitingResponse]: 'attention',
  [EscalationStage.Level1Action]: 'attention',
  [EscalationStage.Level2Escalated]: 'critical',
  [EscalationStage.Acknowledged]: 'safe',
  [EscalationStage.Resolved]: 'safe',
  [EscalationStage.Monitoring]: 'monitoring',
}

export function StatusBadge({ status }: { status: StatusBadgeStatus }) {
  const { t } = useTranslation()
  const isCritical = status === 'critical' || status === EscalationStage.Level2Escalated

  return (
    <Badge variant={statusVariants[status]} className="gap-1.5">
      {isCritical && <span className="size-1.5 rounded-full bg-danger animate-critical-pulse" aria-hidden="true" />}
      {t(statusKeys[status])}
    </Badge>
  )
}
