import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export type ThemePreference = 'system' | 'dark' | 'light'
export type ResolvedTheme = Exclude<ThemePreference, 'system'>
export const themeStorageKey = 'cybershield-theme'

export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  return preference === 'system' ? (systemDark ? 'dark' : 'light') : preference
}

export function applyTheme(theme: ResolvedTheme) {
  const root = document.documentElement
  root.dataset.theme = theme
  root.style.colorScheme = theme
  root.style.backgroundColor = theme === 'dark' ? '#06040f' : '#f7f5ff'
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? '#06040f' : '#f7f5ff')
}

export const useTheme = create<{
  preference: ThemePreference
  setPreference: (value: ThemePreference) => void
}>()(
  persist((set) => ({ preference: 'system', setPreference: (preference) => set({ preference }) }), {
    name: themeStorageKey,
    version: 1,
    storage: createJSONStorage(() => ({
      getItem: (key) => {
        try {
          return localStorage.getItem(key)
        } catch {
          return null
        }
      },
      setItem: (key, value) => {
        try {
          localStorage.setItem(key, value)
        } catch {
          /* The in-memory selection still works. */
        }
      },
      removeItem: (key) => {
        try {
          localStorage.removeItem(key)
        } catch {
          /* Storage may be disabled by the browser. */
        }
      },
    })),
    merge: (persisted, current) => {
      const preference = (persisted as { preference?: unknown } | undefined)?.preference
      return {
        ...current,
        preference: preference === 'dark' || preference === 'light' ? preference : 'system',
      }
    },
  }),
)
