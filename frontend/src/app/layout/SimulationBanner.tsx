import { Sparkles } from 'lucide-react'
import { useTranslation } from '@/hooks/useTranslation'
import { useSimulationStore } from '@/store/simulationStore'

export function SimulationBanner() {
  const { t } = useTranslation()
  const isSimulationActive = useSimulationStore((state) => state.isSimulationActive)

  if (!isSimulationActive) return null

  return (
    <div
      className="flex items-center justify-center gap-2 border-b border-accent/20 bg-accent/10 px-4 py-2 text-xs font-medium text-accent"
      role="status"
    >
      <Sparkles className="size-3.5" aria-hidden="true" />
      <span>{t('simulation.simulationMode')}</span>
      <span className="hidden text-muted-foreground sm:inline">{t('simulation.simulationModeDetail')}</span>
    </div>
  )
}
