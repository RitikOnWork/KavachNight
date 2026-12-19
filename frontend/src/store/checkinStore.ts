import { create } from 'zustand'
import { mockUsers } from '@/mocks/data'

interface CheckinStore {
  pendingIncidentId: string | null
  lastCheckInAt: string
  safeConfirmed: boolean
  helpRequested: boolean
  triageReason: string | null
  markSafe: () => void
  markHelp: (reason: string) => void
  reset: () => void
}

const initialLastCheckIn = mockUsers[0].lastCheckIn

export const useCheckinStore = create<CheckinStore>((set) => ({
  pendingIncidentId: 'incident-delhi-101',
  lastCheckInAt: initialLastCheckIn,
  safeConfirmed: false,
  helpRequested: false,
  triageReason: null,
  markSafe: () =>
    set({
      lastCheckInAt: new Date().toISOString(),
      pendingIncidentId: null,
      safeConfirmed: true,
      helpRequested: false,
      triageReason: null,
    }),
  markHelp: (triageReason) =>
    set({
      helpRequested: true,
      triageReason,
    }),
  reset: () =>
    set({
      pendingIncidentId: 'incident-delhi-101',
      lastCheckInAt: initialLastCheckIn,
      safeConfirmed: false,
      helpRequested: false,
      triageReason: null,
    }),
}))
