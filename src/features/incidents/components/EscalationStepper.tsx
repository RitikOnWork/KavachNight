import { CheckCircle2 } from 'lucide-react'
import { useTranslation } from '@/hooks/useTranslation'
import { EscalationStage, type Incident } from '@/types'
import { escalationSteps, getEscalationIndex } from '@/features/incidents/incident-utils'

interface EscalationStepperProps {
  incident: Incident
}

export function EscalationStepper({ incident }: EscalationStepperProps) {
  const { t } = useTranslation()
  const currentIndex = getEscalationIndex(incident.stage)
  const labels: Record<EscalationStage, string> = {
    [EscalationStage.Monitoring]: t('incidents.monitoring'),
    [EscalationStage.CheckinSent]: t('incidents.checkinSent'),
    [EscalationStage.AwaitingResponse]: t('incidents.awaiting'),
    [EscalationStage.Level1Action]: t('incidents.level1'),
    [EscalationStage.Level2Escalated]: t('incidents.level2'),
    [EscalationStage.Acknowledged]: t('incidents.acknowledged'),
    [EscalationStage.Resolved]: t('incidents.resolved'),
  }

  return (
    <div className="pb-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-6 sm:gap-2">
        {escalationSteps.map((stage, index) => {
          const isCurrent = index === currentIndex
          const isComplete = index < currentIndex
          const isLevel2 = stage === EscalationStage.Level2Escalated
          return (
            <div key={stage} className="relative flex items-center gap-3 text-left sm:block sm:text-center">
              {index < escalationSteps.length - 1 && (
                <span
                  className={`absolute left-4 top-8 h-[calc(100%-1rem)] w-px sm:hidden ${
                    isComplete ? 'bg-accent' : 'bg-border'
                  }`}
                  aria-hidden="true"
                />
              )}
              {index < escalationSteps.length - 1 && (
                <span
                  className={`absolute left-[50%] top-4 hidden h-0.5 w-full sm:block ${isComplete ? 'bg-accent' : 'bg-border'}`}
                  aria-hidden="true"
                />
              )}
              <span
                className={`relative z-10 grid size-8 shrink-0 place-items-center rounded-full border sm:mx-auto ${
                  isCurrent
                    ? isLevel2
                      ? 'border-danger bg-danger text-white shadow-[0_0_20px_rgba(239,68,68,.65)]'
                      : 'border-primary bg-primary text-primary-foreground shadow-[0_0_20px_rgba(47,107,255,.65)]'
                    : isComplete
                      ? 'border-accent/40 bg-accent/15 text-accent'
                      : 'border-border bg-card text-muted-foreground'
                }`}
              >
                {isComplete ? <CheckCircle2 className="size-4" /> : index + 1}
              </span>
              <p
                className={`mt-0 text-xs font-medium sm:mt-3 ${
                  isCurrent ? (isLevel2 ? 'text-danger' : 'text-primary') : 'text-muted-foreground'
                }`}
              >
                {labels[stage]}
              </p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
