import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const defaultPreferences = {
  reducedMotion: false,
  networkAnimation: true,
  compactDensity: false,
  incidentToasts: true,
  showUtcClock: true,
}
export type Preferences = typeof defaultPreferences

export const usePreferences = create<
  Preferences & {
    update: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void
    reset: () => void
  }
>()(
  persist(
    (set) => ({
      ...defaultPreferences,
      update: (key, value) => set({ [key]: value }),
      reset: () => set(defaultPreferences),
    }),
    { name: 'cybershield-display-preferences', version: 1 },
  ),
)
