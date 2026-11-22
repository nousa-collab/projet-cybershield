import { useReducedMotion } from 'motion/react'
import { usePreferences } from '../stores/preferences'

export function useMotionPreference() {
  const system = useReducedMotion()
  const reduced = usePreferences((s) => s.reducedMotion)
  return Boolean(system || reduced)
}
