import { useEffect, useState } from 'react'
import { useSession } from '../stores/session'
import { demoEngine } from '../mocks/engine'
export function useClock() {
  const mode = useSession((s) => s.mode),
    [now, setNow] = useState(() => new Date().toISOString())
  useEffect(() => {
    if (mode === 'demo') return
    const tick = () => setNow(new Date().toISOString())
    const timer = setInterval(tick, 60000)
    window.addEventListener('focus', tick)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', tick)
    }
  }, [mode])
  return mode === 'demo' ? demoEngine.state.clock : now
}
