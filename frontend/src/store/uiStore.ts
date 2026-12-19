import { create } from 'zustand'

export type Locale = 'en' | 'hi'
export type ViewMode = 'caregiver' | 'user'

function getStoredLocale(key: string): Locale | null {
  try {
    const value = localStorage.getItem(key)
    return value === 'en' || value === 'hi' ? value : null
  } catch {
    return null
  }
}

function persistLocale(key: string, locale: Locale) {
  try {
    localStorage.setItem(key, locale)
  } catch {
    // Local storage can be unavailable in privacy modes.
  }
}

interface UiState {
  locale: Locale
  checkinLocale: Locale
  sidebarCollapsed: boolean
  viewMode: ViewMode
  setLocale: (locale: Locale) => void
  setCheckinLocale: (locale: Locale) => void
  toggleSidebar: () => void
  setViewMode: (viewMode: ViewMode) => void
}

export const useUiStore = create<UiState>((set) => ({
  locale: getStoredLocale('kavachnight.ui-language') ?? 'en',
  checkinLocale: getStoredLocale('kavachnight.checkin-language') ?? 'hi',
  sidebarCollapsed: false,
  viewMode: 'caregiver',
  setLocale: (locale) => {
    persistLocale('kavachnight.ui-language', locale)
    set({ locale })
  },
  setCheckinLocale: (locale) => {
    persistLocale('kavachnight.checkin-language', locale)
    set({ checkinLocale: locale })
  },
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setViewMode: (viewMode) => set({ viewMode }),
}))
