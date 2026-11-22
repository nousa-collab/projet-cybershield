import { create } from 'zustand'
interface Toast {
  id: number
  message: string
  kind: 'success' | 'error' | 'info'
}
interface Notification {
  id: string
  incidentId: string
  title: string
  timestamp: string
}
interface UIState {
  collapsed: boolean
  mobileNav: boolean
  commandOpen: boolean
  connection: 'demo' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected'
  toasts: Toast[]
  notifications: Notification[]
  toggleSidebar: () => void
  setMobileNav: (open: boolean) => void
  setCommand: (open: boolean) => void
  setConnection: (value: UIState['connection']) => void
  toast: (message: string, kind?: Toast['kind']) => void
  dismissToast: (id: number) => void
  notify: (notification: Notification) => void
  clearNotifications: () => void
}
let toastId = 0
export const useUI = create<UIState>((set, get) => ({
  collapsed: false,
  mobileNav: false,
  commandOpen: false,
  connection: 'demo',
  toasts: [],
  notifications: [],
  toggleSidebar: () => set((s) => ({ collapsed: !s.collapsed })),
  setMobileNav: (mobileNav) => set({ mobileNav }),
  setCommand: (commandOpen) => set({ commandOpen }),
  setConnection: (connection) => set({ connection }),
  toast: (message, kind = 'info') => {
    const id = ++toastId
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, kind }] }))
    setTimeout(() => get().dismissToast(id), 6000)
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  notify: (notification) =>
    set((s) => ({
      notifications: [
        notification,
        ...s.notifications.filter((n) => n.id !== notification.id),
      ].slice(0, 30),
    })),
  clearNotifications: () => set({ notifications: [] }),
}))
