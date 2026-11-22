import { z } from 'zod'
import {
  eventSchema,
  incidentSchema,
  responseSchema,
  ruleSchema,
  simulationSchema,
  userSchema,
} from '../../types/domain'
import type { DataAdapter } from '../../types/domain'
import { MissingContractError, queryString, request } from '../api/client'

// These DTOs are a proposed FRONTEND contract, not a claim about an existing backend.
// The environment gate is off by default. Reconcile against OpenAPI before enabling.
const pageOf = <T extends z.ZodType>(schema: T) =>
  z.object({
    items: z.array(schema),
    total: z.number().int().nonnegative(),
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
  })
const parse = async <T extends z.ZodType>(
  schema: T,
  promise: Promise<unknown>,
): Promise<z.infer<T>> => {
  const data = await promise
  const result = schema.safeParse(data)
  if (!result.success)
    throw new MissingContractError(
      'The server payload does not match the frontend contract. Check OpenAPI and the adapter; no demo fallback was used.',
    )
  return result.data
}
const body = (method: string, data?: unknown): RequestInit => ({
  method,
  ...(data === undefined ? {} : { body: JSON.stringify(data) }),
})
const missing = (name: string): never => {
  throw new MissingContractError(
    `${name}: the specification does not define a read endpoint or DTO. See docs/BACKEND_INTEGRATION.md.`,
  )
}
export const liveAdapter: DataAdapter = {
  login: (login, password) =>
    parse(
      z.object({ user: userSchema, token: z.string().min(1), expiresAt: z.number().positive() }),
      request('/auth/login', body('POST', { login, password })),
    ),
  events: (filters) => parse(pageOf(eventSchema), request('/events' + queryString(filters))),
  incidents: (filters) =>
    parse(pageOf(incidentSchema), request('/incidents' + queryString(filters))),
  incident: async (id) => {
    // No GET /incidents/{id} is specified; proposed list DTO includes evidence.
    const page = await liveAdapter.incidents({ search: id, pageSize: 1000 })
    const item = page.items.find((i) => i.id === id)
    if (!item) throw new Error('Incident not found in the authoritative REST result.')
    return item
  },
  simulations: async () => missing('Simulation listing and progress polling'),
  startSimulation: (input) => parse(simulationSchema, request('/simulations', body('POST', input))),
  stopSimulation: (id) =>
    parse(simulationSchema, request(`/simulations/${encodeURIComponent(id)}/stop`, body('POST'))),
  patchIncident: (id, patch) =>
    parse(incidentSchema, request(`/incidents/${encodeURIComponent(id)}`, body('PATCH', patch))),
  proposeResponse: (id, input) =>
    parse(
      responseSchema,
      request(`/incidents/${encodeURIComponent(id)}/responses`, body('POST', input)),
    ),
  approveResponse: (id) =>
    parse(responseSchema, request(`/responses/${encodeURIComponent(id)}/approve`, body('POST'))),
  revertResponse: (id) =>
    parse(responseSchema, request(`/responses/${encodeURIComponent(id)}/revert`, body('POST'))),
  responses: async () => missing('Response listing and operation verification'),
  rules: () =>
    Promise.all(['R1', 'R2', 'R3'].map((id) => parse(ruleSchema, request(`/rules/${id}`)))),
  updateRule: (rule, actor) => {
    if (actor.role !== 'ADMIN')
      return Promise.reject(new Error('Only administrators can modify rules.'))
    return parse(ruleSchema, request(`/rules/${rule.id}`, body('PUT', rule)))
  },
  inventory: async () => missing('Fictional account, asset and blocked-IP inventory'),
  audit: async () => missing('Audit listing'),
  health: async () =>
    ['REST core', 'gRPC ingestion', 'SOAP resource service', 'PostgreSQL'].map((name, i) => ({
      id: String(i),
      name,
      protocol: ['REST', 'gRPC', 'SOAP', 'SQL'][i],
      status: 'unknown',
      detail:
        'No backend health contract supplied. Frontend connectivity does not establish service health.',
    })),
  exportIncidents: async (filters) =>
    (await request('/incidents/export' + queryString(filters), {}, true)) as Blob,
}
