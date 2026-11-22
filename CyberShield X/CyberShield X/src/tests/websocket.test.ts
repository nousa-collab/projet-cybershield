import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { NotificationConnection, type SocketLike } from '../services/websocket/connection'
let sockets: SocketLike[] = []
beforeEach(() => {
  vi.useFakeTimers()
  sockets = []
})
afterEach(() => vi.useRealTimers())
function setup() {
  const refresh = vi.fn(),
    notification = vi.fn(),
    state = vi.fn()
  const connection = new NotificationConnection({
    url: 'ws://example.test/ws',
    onRefresh: refresh,
    onNotification: notification,
    onState: state,
    createSocket: () => {
      const socket: SocketLike = {
        onopen: null,
        onclose: null,
        onerror: null,
        onmessage: null,
        close: vi.fn(),
      }
      sockets.push(socket)
      return socket
    },
  })
  connection.connect()
  return { connection, refresh, notification, state }
}
it('reconnects with backoff and refetches REST after reconnection', () => {
  const { connection, refresh, state } = setup()
  sockets[0].onopen?.()
  expect(refresh).toHaveBeenCalledTimes(1)
  sockets[0].onclose?.()
  expect(state).toHaveBeenLastCalledWith('reconnecting')
  vi.advanceTimersByTime(999)
  expect(sockets).toHaveLength(1)
  vi.advanceTimersByTime(1)
  expect(sockets).toHaveLength(2)
  sockets[1].onopen?.()
  expect(refresh).toHaveBeenCalledTimes(2)
  connection.stop()
})
it('ignores duplicate and malformed notifications', () => {
  const { connection, notification, refresh } = setup()
  const event = {
    data: JSON.stringify({
      id: 'n-1',
      type: 'incident.created',
      entityId: 'i-1',
      timestamp: '2026-10-15T10:00:00Z',
    }),
  }
  sockets[0].onmessage?.(event)
  sockets[0].onmessage?.(event)
  sockets[0].onmessage?.({ data: '<invalid>' })
  sockets[0].onmessage?.({ data: '{}' })
  expect(notification).toHaveBeenCalledTimes(1)
  expect(refresh).toHaveBeenCalledTimes(1)
  connection.stop()
})
it('stops pending reconnect attempts on environment switch', () => {
  const { connection } = setup()
  sockets[0].onclose?.()
  connection.stop()
  vi.advanceTimersByTime(60000)
  expect(sockets).toHaveLength(1)
})
