import { z } from 'zod'

export const eventTypes = ['AUTH_FAILURE', 'REQUEST', 'ACCESS_DENIED'] as const
export const incidentStatuses = ['NOUVEAU', 'EN_ANALYSE', 'RESOLU', 'FAUX_POSITIF'] as const
export const responseStatuses = [
  'PROPOSEE',
  'VALIDEE',
  'EN_COURS',
  'REUSSIE',
  'ECHEC',
  'A_VERIFIER',
  'ANNULEE',
] as const
export const severities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const
export type Mode = 'demo' | 'live'
export type Role = 'ADMIN' | 'ANALYST'
export type Scenario = 'BASELINE' | 'R1' | 'R2' | 'R3'
export type EventType = (typeof eventTypes)[number]
export type IncidentStatus = (typeof incidentStatuses)[number]
export type Severity = (typeof severities)[number]
export type ResponseStatus = (typeof responseStatuses)[number]
export type DemoOutcome = 'success' | 'failure' | 'unknown' | 'conflict'

export const userSchema = z.object({
  id: z.string(),
  login: z.string(),
  role: z.enum(['ADMIN', 'ANALYST']),
})
export type User = z.infer<typeof userSchema>
export const eventSchema = z.object({
  eventId: z.uuid(),
  simulationId: z.uuid(),
  occurredAt: z.iso.datetime(),
  receivedAt: z.iso.datetime(),
  type: z.enum(eventTypes),
  sourceIp: z.union([z.ipv4(), z.ipv6()]),
  accountId: z.uuid().nullable(),
  assetId: z.uuid(),
  outcome: z.string(),
})
export type SecurityEvent = z.infer<typeof eventSchema>
export const ruleSchema = z.object({
  id: z.enum(['R1', 'R2', 'R3']),
  name: z.string(),
  version: z.number().int().positive(),
  enabled: z.boolean(),
  eventType: z.enum(eventTypes),
  threshold: z.number().int().positive(),
  windowSeconds: z.number().positive(),
  baseScore: z.number().min(0).max(100),
})
export type Rule = z.infer<typeof ruleSchema>
export const responseSchema = z.object({
  id: z.string(),
  incidentId: z.string(),
  operationId: z.string(),
  type: z.enum(['ACCOUNT_SUSPEND', 'IP_BLOCK']),
  targetId: z.string(),
  status: z.enum(responseStatuses),
  approvedBy: z.string().nullable(),
  previousState: z.boolean().nullable(),
  result: z.string().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  revertOperationId: z.string().optional(),
  revertStatus: z.enum(['EN_COURS', 'REUSSIE', 'ECHEC', 'A_VERIFIER']).optional(),
  lastError: z.string().nullable().optional(),
})
export type ResponseAction = z.infer<typeof responseSchema>
export const auditSchema = z.object({
  id: z.string(),
  actorId: z.string(),
  action: z.string(),
  entityId: z.string(),
  correlationId: z.string(),
  timestamp: z.iso.datetime(),
  result: z.string(),
})
export type AuditEntry = z.infer<typeof auditSchema>
export const incidentSchema = z.object({
  id: z.string(),
  simulationId: z.string(),
  ruleId: z.enum(['R1', 'R2', 'R3']),
  ruleVersion: z.number(),
  groupingKey: z.string(),
  score: z.number().min(0).max(100),
  severity: z.enum(severities),
  status: z.enum(incidentStatuses),
  contextStatus: z.enum(['COMPLETE', 'INCOMPLETE']),
  assignedTo: z.string().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  baseScore: z.number(),
  bonuses: z.array(z.object({ label: z.string(), points: z.number(), evaluated: z.boolean() })),
  ruleSnapshot: ruleSchema,
  evidence: z.array(eventSchema),
  responses: z.array(responseSchema),
  timeline: z.array(auditSchema),
})
export type Incident = z.infer<typeof incidentSchema>
export const simulationSchema = z.object({
  id: z.string(),
  scenario: z.enum(['BASELINE', 'R1', 'R2', 'R3']),
  seed: z.number().int(),
  status: z.enum(['PREPARING', 'RUNNING', 'STOPPING', 'COMPLETED', 'STOPPED', 'FAILED']),
  startedAt: z.iso.datetime(),
  endedAt: z.iso.datetime().nullable(),
  duration: z.number(),
  eventCount: z.number(),
  elapsedSeconds: z.number().nonnegative().optional(),
})
export type Simulation = z.infer<typeof simulationSchema>
export interface MonitoredAccount {
  id: string
  name: string
  email: string
  privileged: boolean
  enabled: boolean
  version: number
}
export interface Asset {
  id: string
  name: string
  resource: string
  criticality: 'CRITICAL' | 'HIGH' | 'STANDARD'
  sensitive: boolean
}
export interface Inventory {
  accounts: MonitoredAccount[]
  assets: Asset[]
  blockedIps: string[]
}
export interface ServiceHealth {
  id: string
  name: string
  protocol: string
  status: 'healthy' | 'degraded' | 'unavailable' | 'unknown'
  detail: string
}
export interface PageResult<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}
export interface Filters {
  search?: string
  type?: string
  severity?: string
  status?: string
  ruleId?: string
  simulationId?: string
  from?: string
  to?: string
  sort?: string
  page?: number
  pageSize?: number
}
export interface SimulationInput {
  scenario: Scenario
  duration: number
  seed: number
}
export interface IncidentPatch {
  status?: IncidentStatus
  assignedTo?: string | null
  comment?: string
}
export interface ResponseInput {
  type: ResponseAction['type']
  targetId: string
}
export interface Snapshot {
  events: SecurityEvent[]
  incidents: Incident[]
  simulations: Simulation[]
  rules: Rule[]
  inventory: Inventory
  audit: AuditEntry[]
  clock: string
}

export interface DataAdapter {
  demo?: DemoControls
  login(login: string, password: string): Promise<{ user: User; token: string; expiresAt: number }>
  events(filters?: Filters): Promise<PageResult<SecurityEvent>>
  incidents(filters?: Filters): Promise<PageResult<Incident>>
  incident(id: string): Promise<Incident>
  simulations(): Promise<Simulation[]>
  startSimulation(input: SimulationInput): Promise<Simulation>
  stopSimulation(id: string): Promise<Simulation>
  patchIncident(id: string, patch: IncidentPatch, actor: User): Promise<Incident>
  proposeResponse(id: string, input: ResponseInput, actor: User): Promise<ResponseAction>
  approveResponse(id: string, actor: User): Promise<ResponseAction>
  revertResponse(id: string, actor: User): Promise<ResponseAction>
  responses(): Promise<ResponseAction[]>
  rules(): Promise<Rule[]>
  updateRule(rule: Rule, actor: User): Promise<Rule>
  inventory(): Promise<Inventory>
  audit(): Promise<AuditEntry[]>
  health(): Promise<ServiceHealth[]>
  exportIncidents(filters?: Filters): Promise<Blob>
}

export interface ReplayInfo {
  paused: boolean
  burstCount: number
  threshold: number
  windowSeconds: number
  ruleVersion: number
  enabled: boolean
}
export interface DemoControls {
  replayInfo(id: string): ReplayInfo | null
  pauseReplay(id: string, paused: boolean): Promise<void>
  stepReplay(id: string, target: 'next' | 'beforeThreshold' | 'threshold'): Promise<void>
  reset(): Promise<void>
}
