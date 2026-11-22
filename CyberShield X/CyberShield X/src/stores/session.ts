import { create } from 'zustand'
import type { Mode, User } from '../types/domain'
import { demoAnalyst } from '../mocks/fixtures'

const initialMode: Mode = import.meta.env.VITE_DEFAULT_MODE === 'live' ? 'live' : 'demo'
interface SessionState {
  mode: Mode
  user: User | null
  token: string | null
  expiresAt: number | null
  setMode: (mode: Mode) => void
  authenticate: (user: User, token: string, expiresAt: number) => void
  enterDemo: (user: User) => void
  logout: () => void
}
export const useSession = create<SessionState>((set) => ({
  mode: initialMode,
  user: initialMode === 'demo' ? demoAnalyst : null,
  token: null,
  expiresAt: null,
  setMode: (mode) =>
    set({ mode, user: mode === 'demo' ? demoAnalyst : null, token: null, expiresAt: null }),
  authenticate: (user, token, expiresAt) => set({ user, token, expiresAt, mode: 'live' }),
  enterDemo: (user) => set({ user, mode: 'demo', token: null, expiresAt: null }),
  logout: () => set({ user: null, token: null, expiresAt: null }),
}))
