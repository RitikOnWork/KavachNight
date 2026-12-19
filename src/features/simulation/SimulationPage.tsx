import { useState } from 'react'
import { Minus, Plus, Sparkles } from 'lucide-react'
import { PrimaryButton } from '@/components/common/Buttons'
import { GlowCard } from '@/components/common/GlowCard'
import { RiskGauge } from '@/components/common/RiskGauge'
import { SectionHeader } from '@/components/common/SectionHeader'
import { SLACountdown } from '@/components/common/SLACountdown'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Slider,
  Switch,
} from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import { isIncidentTriggerable, predictEscalationStage } from '@/lib/riskEngine'
import { useSimulationStore, type SimulationPreset } from '@/store/simulationStore'
import { EscalationStage } from '@/types'

function aqiCategory(aqi: number): { key: string; variant: 'safe' | 'monitoring' | 'attention' | 'critical' } {
  if (aqi <= 50) return { key: 'simulation.aqiGood', variant: 'safe' }
  if (aqi <= 100) return { key: 'simulation.aqiSatisfactory', variant: 'monitoring' }
  if (aqi <= 200) return { key: 'simulation.aqiModerate', variant: 'attention' }
  if (aqi <= 300) return { key: 'simulation.aqiPoor', variant: 'attention' }
  if (aqi <= 400) return { key: 'simulation.aqiVeryPoor', variant: 'critical' }
  return { key: 'simulation.aqiSevere', variant: 'critical' }
}

function stageKey(stage: EscalationStage): string {
  const keys: Record<EscalationStage, string> = {
    [EscalationStage.Monitoring]: 'incidents.monitoring',
    [EscalationStage.CheckinSent]: 'incidents.checkinSent',
    [EscalationStage.AwaitingResponse]: 'incidents.awaiting',
    [EscalationStage.Level1Action]: 'incidents.level1',
    [EscalationStage.Level2Escalated]: 'incidents.level2',
    [EscalationStage.Acknowledged]: 'incidents.acknowledged',
    [EscalationStage.Resolved]: 'incidents.resolved',
  }
  return keys[stage]
}

interface SliderControlProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit: string
  onChange: (value: number) => void
}

function SliderControl({ label, value, min, max, step = 1, unit, onChange }: SliderControlProps) {
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-4">
        <span className="text-sm font-medium">{label}</span>
        <span className="font-mono text-sm text-primary">
          {value}
          {unit}
        </span>
      </div>
      <Slider value={[value]} min={min} max={max} step={step} onValueChange={([next]) => onChange(next)} />
    </div>
  )
}

interface ToggleControlProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

function ToggleControl({ label, checked, onChange }: ToggleControlProps) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-border/60 bg-elevated/40 px-4 py-3">
      <span className="text-sm font-medium">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </div>
  )
}

export function SimulationPage() {
  const { t } = useTranslation()
  const [animating, setAnimating] = useState(false)
  const {
    outdoorTempC,
    aqi,
    windKmh,
    indoorTempC,
    heaterStatus,
    missedCheckIns,
    heartRateAbnormal,
    gpsStalled,
    demoSlaSeconds,
    riskAssessment,
    simulatedIncident,
    setField,
    setDemoSlaSeconds,
    reset,
    applyPreset,
    animateToPreset,
  } = useSimulationStore()

  const triggerable = isIncidentTriggerable(riskAssessment)
  const predictedStage = predictEscalationStage(riskAssessment)
  const category = aqiCategory(aqi)
  const riskLevelKeys = {
    low: 'simulation.riskLow',
    medium: 'simulation.riskMedium',
    high: 'simulation.riskHigh',
    critical: 'simulation.riskCritical',
  } as const
  const slaSeconds = demoSlaSeconds

  const presetItems: { preset: SimulationPreset; label: string }[] = [
    { preset: 'normal', label: t('simulation.normalPreset') },
    { preset: 'coldWave', label: t('simulation.coldWavePresetLabel') },
    { preset: 'denseSmog', label: t('simulation.denseSmogPreset') },
    { preset: 'loneWorker', label: t('simulation.loneWorkerPreset') },
  ]

  async function triggerColdWave() {
    setAnimating(true)
    await animateToPreset('coldWave', 2500)
    setAnimating(false)
  }

  return (
    <div className="space-y-6">
      <SectionHeader title={t('simulation.title')} subtitle={t('simulation.subtitle')} />

      <div className="grid gap-6 xl:grid-cols-[1.15fr_.85fr]">
        <Card variant="glass">
          <CardHeader>
            <CardTitle>
              <Sparkles className="mr-2 inline size-5 text-primary" />
              {t('simulation.controls')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <SliderControl
              label={t('simulation.outdoor')}
              value={outdoorTempC}
              min={-5}
              max={25}
              unit="°C"
              onChange={(value) => setField('outdoorTempC', value)}
            />
            <div>
              <SliderControl
                label={t('simulation.aqi')}
                value={aqi}
                min={0}
                max={500}
                unit=""
                onChange={(value) => setField('aqi', value)}
              />
              <Badge variant={category.variant} className="mt-3">
                {t(category.key)}
              </Badge>
            </div>
            <SliderControl
              label={t('simulation.wind')}
              value={windKmh}
              min={0}
              max={60}
              unit=" km/h"
              onChange={(value) => setField('windKmh', value)}
            />
            <SliderControl
              label={t('simulation.indoor')}
              value={indoorTempC}
              min={0}
              max={30}
              unit="°C"
              onChange={(value) => setField('indoorTempC', value)}
            />

            <div>
              <p className="mb-2 text-sm font-medium">{t('simulation.heater')}</p>
              <Select
                value={heaterStatus}
                onValueChange={(value) => setField('heaterStatus', value as 'on' | 'off' | 'faulty')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="on">{t('simulation.heaterOn')}</SelectItem>
                  <SelectItem value="off">{t('simulation.heaterOff')}</SelectItem>
                  <SelectItem value="faulty">{t('simulation.heaterFaulty')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <ToggleControl
                label={t('simulation.heartRate')}
                checked={heartRateAbnormal}
                onChange={(value) => setField('heartRateAbnormal', value)}
              />
              <ToggleControl
                label={t('simulation.gps')}
                checked={gpsStalled}
                onChange={(value) => setField('gpsStalled', value)}
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border/60 bg-elevated/40 px-4 py-3">
              <span className="text-sm font-medium">{t('simulation.missed')}</span>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setField('missedCheckIns', Math.max(0, missedCheckIns - 1))}
                  aria-label={t('simulation.missed')}
                >
                  <Minus className="size-4" />
                </Button>
                <span className="min-w-6 text-center font-mono text-lg">{missedCheckIns}</span>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setField('missedCheckIns', Math.min(3, missedCheckIns + 1))}
                  aria-label={t('simulation.missed')}
                >
                  <Plus className="size-4" />
                </Button>
              </div>
            </div>

            <div>
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-medium">{t('simulation.demoSla')}</span>
                <span className="font-mono text-sm text-primary">
                  {demoSlaSeconds} {t('simulation.seconds')}
                </span>
              </div>
              <Slider
                value={[demoSlaSeconds]}
                min={30}
                max={180}
                step={10}
                onValueChange={([value]) => setDemoSlaSeconds(value)}
              />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <GlowCard glow={triggerable ? 'danger' : 'cyan'} className="p-6">
            <p className="text-sm font-medium text-muted-foreground">{t('simulation.preview')}</p>
            <RiskGauge value={riskAssessment.score} label={t('simulation.riskLevel')} className="mt-4" />
            <div className="mt-3 text-center">
              <Badge
                variant={
                  riskAssessment.level === 'critical'
                    ? 'critical'
                    : riskAssessment.level === 'high'
                      ? 'attention'
                      : riskAssessment.level === 'medium'
                        ? 'monitoring'
                        : 'safe'
                }
              >
                {t(riskLevelKeys[riskAssessment.level])}
              </Badge>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border/60 bg-elevated/40 p-4">
                <p className="text-xs text-muted-foreground">{t('simulation.environmentDanger')}</p>
                <p
                  className={`mt-2 font-display text-lg font-semibold ${riskAssessment.environmentalDanger ? 'text-danger' : 'text-success'}`}
                >
                  {riskAssessment.environmentalDanger ? t('simulation.yes') : t('simulation.no')}
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-elevated/40 p-4">
                <p className="text-xs text-muted-foreground">{t('simulation.vulnerabilitySignal')}</p>
                <p
                  className={`mt-2 font-display text-lg font-semibold ${riskAssessment.vulnerabilitySignal ? 'text-danger' : 'text-success'}`}
                >
                  {riskAssessment.vulnerabilitySignal ? t('simulation.yes') : t('simulation.no')}
                </p>
              </div>
            </div>
            <div className="mt-4 rounded-xl border border-border/60 bg-background/50 p-4">
              <p className="text-xs text-muted-foreground">{t('simulation.zeroSpam')}</p>
              <p className={`mt-2 text-sm font-medium ${triggerable ? 'text-danger' : 'text-success'}`}>
                {triggerable ? t('simulation.alertSent') : t('simulation.noAlertSent')}
              </p>
              <p className="mt-3 text-xs text-muted-foreground">
                {t('simulation.predictedStage')}: {t(stageKey(predictedStage))}
              </p>
            </div>
          </GlowCard>

          {simulatedIncident && (
            <GlowCard glow="danger" className="p-6">
              <div className="flex flex-col items-center">
                <SLACountdown seconds={slaSeconds} label={t('simulation.demoSla')} />
                <p className="mt-3 text-sm text-muted-foreground">{t('simulation.alertSent')}</p>
              </div>
            </GlowCard>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        {presetItems.map((item) => (
          <Button key={item.preset} variant="outline" onClick={() => applyPreset(item.preset)}>
            {item.label}
          </Button>
        ))}
        <Button variant="ghost" onClick={reset}>
          {t('common.reset')}
        </Button>
      </div>

      <PrimaryButton touch className="w-full" loading={animating} onClick={() => void triggerColdWave()}>
        <Sparkles className="mr-3 size-6" />
        {animating ? t('simulation.triggering') : t('simulation.triggerColdWave')}
      </PrimaryButton>
    </div>
  )
}
