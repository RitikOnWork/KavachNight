import { create } from 'zustand'
import { computeRisk, isIncidentTriggerable, type UserSignals } from '@/lib/riskEngine'
import {
  EscalationStage,
  type EnvironmentalReading,
  type Incident,
  type RiskAssessment,
  type SimulationState,
} from '@/types'

export type SimulationPreset = 'normal' | 'coldWave' | 'denseSmog' | 'loneWorker'

export interface SimulationStore extends SimulationState {
  demoSlaSeconds: number
  isSimulationActive: boolean
  riskAssessment: RiskAssessment
  simulatedIncident: Incident | null
  setField: <K extends keyof SimulationState>(field: K, value: SimulationState[K]) => void
  setDemoSlaSeconds: (seconds: number) => void
  reset: () => void
  applyPreset: (preset: SimulationPreset) => void
  applyColdWavePreset: () => void
  animateToPreset: (preset: SimulationPreset, duration?: number) => Promise<void>
}

export const baselineState: SimulationState = {
  outdoorTempC: 8,
  aqi: 180,
  windKmh: 12,
  indoorTempC: 18,
  heaterStatus: 'on',
  missedCheckIns: 0,
  heartRateAbnormal: false,
  gpsStalled: false,
}

export const simulationPresets: Record<SimulationPreset, SimulationState> = {
  normal: baselineState,
  coldWave: {
    outdoorTempC: -2,
    aqi: 412,
    windKmh: 28,
    indoorTempC: 8,
    heaterStatus: 'faulty',
    missedCheckIns: 3,
    heartRateAbnormal: true,
    gpsStalled: true,
  },
  denseSmog: {
    outdoorTempC: 5,
    aqi: 450,
    windKmh: 5,
    indoorTempC: 6,
    heaterStatus: 'faulty',
    missedCheckIns: 2,
    heartRateAbnormal: true,
    gpsStalled: false,
  },
  loneWorker: {
    outdoorTempC: 4,
    aqi: 180,
    windKmh: 38,
    indoorTempC: 12,
    heaterStatus: 'off',
    missedCheckIns: 2,
    heartRateAbnormal: false,
    gpsStalled: true,
  },
}

function toEnvironment(state: SimulationState): EnvironmentalReading {
  return {
    timestamp: new Date().toISOString(),
    outdoorTempC: state.outdoorTempC,
    apparentTempC: state.outdoorTempC - (state.windKmh > 20 ? 5 : 2),
    windKmh: state.windKmh,
    humidity: 72,
    aqi: state.aqi,
    aqiCategory: 'Demo',
    pm25: state.aqi * 0.55,
    visibilityM: state.windKmh >= 35 ? 650 : 5000,
    indoorTempC: state.indoorTempC,
    heaterStatus: state.heaterStatus,
    coPpm: state.heaterStatus === 'faulty' ? 12 : 4,
  }
}

function toSignals(state: SimulationState): UserSignals {
  return {
    missedCheckIns: state.missedCheckIns,
    heartRateAbnormal: state.heartRateAbnormal,
    gpsStalled: state.gpsStalled,
  }
}

function isActive(state: SimulationState): boolean {
  return (Object.keys(baselineState) as (keyof SimulationState)[]).some((key) => state[key] !== baselineState[key])
}

function createSimulatedIncident(assessment: RiskAssessment, slaSeconds: number): Incident {
  const startedAt = new Date().toISOString()
  const timeline = [
    {
      id: 'simulation-system',
      at: startedAt,
      actor: 'system' as const,
      type: 'correlation',
      title: 'Zero-spam correlation matched',
      detail: 'Environmental danger and a vulnerability signal coincided.',
    },
    {
      id: 'simulation-ai',
      at: startedAt,
      actor: 'ai_agent' as const,
      type: 'triage',
      title: 'AI triage generated',
      detail: 'Frontend demo risk assessment only; dispatch is not authorized.',
    },
  ]

  return {
    id: 'simulated-incident',
    userId: 'user-delhi-01',
    severity: assessment.level,
    level: assessment.level === 'critical' ? 2 : 1,
    stage: EscalationStage.AwaitingResponse,
    startedAt,
    lastCheckInAt: new Date(Date.now() - 75 * 60_000).toISOString(),
    slaDeadline: new Date(Date.now() + slaSeconds * 1000).toISOString(),
    timeline,
  }
}

function deriveSimulation(state: SimulationState, previousIncident: Incident | null, slaSeconds: number) {
  const assessment = computeRisk(toEnvironment(state), { id: 'user-delhi-01' }, toSignals(state))
  const triggerable = isIncidentTriggerable(assessment)
  const simulatedIncident = triggerable ? (previousIncident ?? createSimulatedIncident(assessment, slaSeconds)) : null

  return {
    riskAssessment: assessment,
    simulatedIncident,
    isSimulationActive: isActive(state),
  }
}

function applyPatch(state: SimulationStore, patch: Partial<SimulationState>): Partial<SimulationStore> {
  const next = { ...state, ...patch }
  const derived = deriveSimulation(next, state.simulatedIncident, state.demoSlaSeconds)
  return { ...patch, ...derived }
}

const initialAssessment = computeRisk(toEnvironment(baselineState), { id: 'user-delhi-01' }, toSignals(baselineState))

export const useSimulationStore = create<SimulationStore>((set, get) => ({
  ...baselineState,
  demoSlaSeconds: 60,
  isSimulationActive: false,
  riskAssessment: initialAssessment,
  simulatedIncident: null,
  setField: (field, value) => set((state) => applyPatch(state, { [field]: value } as Partial<SimulationState>)),
  setDemoSlaSeconds: (seconds) =>
    set((state) => {
      const safeSeconds = Math.min(180, Math.max(30, seconds))
      const incident = state.simulatedIncident
        ? {
            ...state.simulatedIncident,
            slaDeadline: new Date(Date.now() + safeSeconds * 1000).toISOString(),
          }
        : null
      return { demoSlaSeconds: safeSeconds, simulatedIncident: incident }
    }),
  reset: () =>
    set({
      ...baselineState,
      demoSlaSeconds: 60,
      isSimulationActive: false,
      riskAssessment: initialAssessment,
      simulatedIncident: null,
    }),
  applyPreset: (preset) =>
    set((state) => {
      const next = { ...state, ...simulationPresets[preset] }
      return {
        ...simulationPresets[preset],
        ...deriveSimulation(next, state.simulatedIncident, state.demoSlaSeconds),
      }
    }),
  applyColdWavePreset: () => get().applyPreset('coldWave'),
  animateToPreset: async (preset, duration = 2500) => {
    const start = get()
    const target = simulationPresets[preset]
    const numericKeys = ['outdoorTempC', 'aqi', 'windKmh', 'indoorTempC'] as const
    const startedAt = performance.now()

    await new Promise<void>((resolve) => {
      const step = (now: number) => {
        const progress = Math.min(1, (now - startedAt) / duration)
        const eased = 1 - Math.pow(1 - progress, 3)
        const patch: Partial<SimulationState> = {}

        numericKeys.forEach((key) => {
          patch[key] = Math.round((start[key] + (target[key] - start[key]) * eased) * 10) / 10
        })

        if (progress === 1) {
          Object.assign(patch, target)
        }

        set((state) => applyPatch(state, patch))

        if (progress < 1) requestAnimationFrame(step)
        else resolve()
      }

      requestAnimationFrame(step)
    })
  },
}))
