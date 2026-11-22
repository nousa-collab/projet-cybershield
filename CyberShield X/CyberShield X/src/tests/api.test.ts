import { afterEach, expect, it, vi } from 'vitest'
import { demoAnalyst } from '../mocks/fixtures'
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetModules()
})
it('times out an unknown mutation without automatically retrying', async () => {
  const { api } = await setup()
  vi.useFakeTimers()
  const fetch = vi
    .fn()
    .mockImplementation(
      (_url: string, options: RequestInit) =>
        new Promise((_resolve, reject) =>
          options.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          ),
        ),
    )
  vi.stubGlobal('fetch', fetch)
  const assertion = expect(
    api.request('/responses/test/approve', { method: 'POST' }),
  ).rejects.toThrow('outcome may be unknown')
  await vi.advanceTimersByTimeAsync(10000)
  await assertion
  expect(fetch).toHaveBeenCalledTimes(1)
})
async function setup() {
  vi.stubEnv('VITE_API_CONTRACT_VERIFIED', 'true')
  vi.resetModules()
  const api = await import('../services/api/client'),
    { useSession } = await import('../stores/session')
  useSession
    .getState()
    .authenticate(demoAnalyst, 'test-token-not-a-production-secret', Date.now() + 60000)
  return { api, useSession }
}
it('logs out on an expired session before making a request', async () => {
  const { api, useSession } = await setup(),
    fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  useSession.getState().authenticate(demoAnalyst, 'test-token', Date.now() - 1)
  await expect(api.request('/events')).rejects.toThrow('expired')
  expect(fetch).not.toHaveBeenCalled()
  expect(useSession.getState().user).toBeNull()
})
it('clears unauthorized authentication and retains the correlation ID', async () => {
  const { api, useSession } = await setup()
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 'TOKEN_EXPIRED',
          message: 'Session expired',
          correlationId: 'trace-123',
        }),
        { status: 401 },
      ),
    ),
  )
  await expect(api.request('/events')).rejects.toMatchObject({
    status: 401,
    correlationId: 'trace-123',
  })
  expect(useSession.getState().token).toBeNull()
})
it('preserves validation and authorization failures without retrying a mutation', async () => {
  const { api } = await setup(),
    fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 'FORBIDDEN',
          message: 'Administrator required',
          correlationId: 'trace-403',
        }),
        { status: 403 },
      ),
    )
  vi.stubGlobal('fetch', fetch)
  await expect(api.request('/rules/R1', { method: 'PUT', body: '{}' })).rejects.toMatchObject({
    status: 403,
    code: 'FORBIDDEN',
  })
  expect(fetch).toHaveBeenCalledTimes(1)
})
it('never calls live endpoints when contract verification is disabled', async () => {
  vi.stubEnv('VITE_API_CONTRACT_VERIFIED', 'false')
  vi.resetModules()
  const { request } = await import('../services/api/client')
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  await expect(request('/events')).rejects.toThrow('unverified')
  expect(fetch).not.toHaveBeenCalled()
})
