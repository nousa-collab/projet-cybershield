import { useEffect, useLayoutEffect, type ReactNode } from 'react'
import { MotionConfig } from 'motion/react'
import { usePreferences } from '../stores/preferences'
import { useResolvedTheme } from '../hooks/useTheme'
import { applyTheme, useTheme, themeStorageKey } from '../stores/theme'

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const theme = useResolvedTheme()
  useLayoutEffect(() => {
    applyTheme(theme)
  }, [theme])
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === themeStorageKey || event.key === null) void useTheme.persist.rehydrate()
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const reducedMotion = usePreferences((s) => s.reducedMotion)
  const compactDensity = usePreferences((s) => s.compactDensity)
  const networkAnimation = usePreferences((s) => s.networkAnimation)
  useEffect(() => {
    document.documentElement.dataset.reduceMotion = String(reducedMotion)
    document.documentElement.dataset.density = compactDensity ? 'compact' : 'comfortable'
    document.documentElement.dataset.networkAnimation = String(networkAnimation)
  }, [reducedMotion, compactDensity, networkAnimation])
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      document.documentElement.dataset.themeReady = 'true'
    })
    return () => cancelAnimationFrame(frame)
  }, [])
  return <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>{children}</MotionConfig>
}
