import { useMediaQuery } from './useMediaQuery'
import { resolveTheme, useTheme } from '../stores/theme'

export function useResolvedTheme() {
  const preference = useTheme((s) => s.preference)
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  return resolveTheme(preference, systemDark)
}
