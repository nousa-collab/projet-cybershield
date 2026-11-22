export interface SocketLike {
  onopen: (() => void) | null
  onclose: (() => void) | null
  onerror: (() => void) | null
  onmessage: ((event: { data: string }) => void) | null
  close(): void
}
export interface SocketNotification {
  id: string
  type: 'incident.created' | 'incident.updated' | 'response.updated'
  entityId: string
  timestamp: string
}
interface Options {
  url: string
  createSocket?: (url: string) => SocketLike
  onState: (state: 'connecting' | 'connected' | 'reconnecting' | 'disconnected') => void
  onRefresh: () => void
  onNotification: (notification: SocketNotification) => void
}
export class NotificationConnection {
  private socket: SocketLike | null = null
  private retryTimer: ReturnType<typeof setTimeout> | undefined
  private attempts = 0
  private stopped = false
  private seen = new Set<string>()
  private readonly options: Options
  constructor(options: Options) {
    this.options = options
  }
  connect() {
    if (this.stopped) return
    this.options.onState(this.attempts ? 'reconnecting' : 'connecting')
    try {
      this.socket = (
        this.options.createSocket ?? ((url) => new WebSocket(url) as unknown as SocketLike)
      )(this.options.url)
      this.socket.onopen = () => {
        this.attempts = 0
        this.options.onState('connected')
        this.options.onRefresh()
      }
      this.socket.onmessage = (event) => {
        try {
          const data: unknown = JSON.parse(event.data)
          if (!data || typeof data !== 'object') return
          const n = data as Record<string, unknown>
          if (
            typeof n.id !== 'string' ||
            typeof n.entityId !== 'string' ||
            typeof n.timestamp !== 'string' ||
            !['incident.created', 'incident.updated', 'response.updated'].includes(String(n.type))
          )
            return
          if (this.seen.has(n.id)) return
          this.seen.add(n.id)
          if (this.seen.size > 1000) this.seen.delete(this.seen.values().next().value!)
          this.options.onRefresh()
          this.options.onNotification(n as unknown as SocketNotification)
        } catch {
          /* Ignore malformed notifications; REST remains authoritative. */
        }
      }
      this.socket.onerror = () => this.socket?.close()
      this.socket.onclose = () => this.scheduleReconnect()
    } catch {
      this.scheduleReconnect()
    }
  }
  private scheduleReconnect() {
    if (this.stopped || this.retryTimer) return
    this.options.onState('reconnecting')
    const delay = Math.min(30000, 1000 * 2 ** this.attempts++)
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined
      this.connect()
    }, delay)
  }
  stop() {
    this.stopped = true
    clearTimeout(this.retryTimer)
    if (this.socket) {
      this.socket.onclose = null
      this.socket.onerror = null
      this.socket.onmessage = null
      this.socket.onopen = null
      this.socket.close()
    }
    this.options.onState('disconnected')
  }
}
