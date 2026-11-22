import { useSession } from '../../stores/session'
import { demoAdapter } from './demo'
import { liveAdapter } from './live'
export const adapterFor = (mode: 'demo' | 'live') => (mode === 'demo' ? demoAdapter : liveAdapter)
export function useAdapter() {
  return adapterFor(useSession((s) => s.mode))
}
