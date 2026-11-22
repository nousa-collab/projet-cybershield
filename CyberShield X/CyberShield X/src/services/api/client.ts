import { useSession } from '../../stores/session'

export const contractVerified = import.meta.env.VITE_API_CONTRACT_VERIFIED === 'true'
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly correlationId?: string
  constructor(message: string, status = 0, code = 'NETWORK_ERROR', correlationId?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.correlationId = correlationId
  }
}
export class MissingContractError extends ApiError {
  constructor(detail: string) {
    super(detail, 0, 'CONTRACT_UNVERIFIED')
  }
}
export function requireContract() {
  if (!contractVerified)
    throw new MissingContractError(
      'Live API payload contracts are unverified. Supply OpenAPI and reconcile the adapters before enabling VITE_API_CONTRACT_VERIFIED. Demo mode is available.',
    )
}
export async function request(path: string, init: RequestInit = {}, raw = false): Promise<unknown> {
  requireContract()
  const session = useSession.getState()
  if (session.expiresAt && session.expiresAt <= Date.now()) {
    session.logout()
    throw new ApiError('Your session expired. Sign in again.', 401, 'TOKEN_EXPIRED')
  }
  const base = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10000)
  try {
    const headers = new Headers(init.headers)
    headers.set('Accept', raw ? 'text/csv' : 'application/json')
    if (init.body) headers.set('Content-Type', 'application/json')
    if (session.token) headers.set('Authorization', `Bearer ${session.token}`)
    const response = await fetch(base + path, {
      ...init,
      headers,
      signal: controller.signal,
      cache: 'no-store',
    })
    if (!response.ok) {
      const payload: unknown = await response.json().catch(() => ({}))
      const data =
        payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {}
      if (response.status === 401) session.logout()
      throw new ApiError(
        typeof data.message === 'string' ? data.message : `Request failed (${response.status}).`,
        response.status,
        typeof data.code === 'string' ? data.code : 'API_ERROR',
        typeof data.correlationId === 'string'
          ? data.correlationId
          : (response.headers.get('X-Correlation-ID') ?? undefined),
      )
    }
    return raw ? await response.blob() : response.status === 204 ? null : await response.json()
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(
      error instanceof DOMException && error.name === 'AbortError'
        ? 'Request timed out. Its outcome may be unknown; refresh authoritative state before retrying a mutation.'
        : 'Cannot reach the REST core. Check the connection and retry.',
    )
  } finally {
    clearTimeout(timeout)
  }
}
export function queryString(filters: object = {}) {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  })
  return params.size ? `?${params}` : ''
}
