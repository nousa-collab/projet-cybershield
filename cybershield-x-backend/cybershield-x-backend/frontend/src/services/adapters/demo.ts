import { demoEngine } from '../../mocks/engine'
import { useSession } from '../../stores/session'
import type { DataAdapter, Filters, Incident, SecurityEvent } from '../../types/domain'
import { filterRecords, incidentCsv, paginate } from './filter'

const copy = <T>(value: T) => Promise.resolve(structuredClone(value))
export const demoAdapter: DataAdapter = {
  demo: {
    replayInfo: (id) => demoEngine.replayInfo(id),
    pauseReplay: async (id, paused) => demoEngine.pauseReplay(id, paused),
    stepReplay: async (id, target) => demoEngine.stepReplay(id, target),
    reset: async () => demoEngine.reset(),
  },
  login: async () => {
    throw new Error('Demo uses an explicit role selection, not production credentials.')
  },
  events: (filters: Filters = {}) =>
    copy(paginate(filterRecords<SecurityEvent>(demoEngine.state.events, filters), filters)),
  incidents: (filters: Filters = {}) =>
    copy(paginate(filterRecords<Incident>(demoEngine.state.incidents, filters), filters)),
  incident: (id) => copy(demoEngine.getIncident(id)),
  simulations: () =>
    copy([...demoEngine.state.simulations].sort((a, b) => b.startedAt.localeCompare(a.startedAt))),
  startSimulation: async (input) =>
    copy(demoEngine.start(input, useSession.getState().user ?? undefined)),
  stopSimulation: async (id) => copy(demoEngine.stop(id, useSession.getState().user ?? undefined)),
  patchIncident: async (id, patch, actor) => copy(demoEngine.patch(id, patch, actor)),
  proposeResponse: async (id, input, actor) => copy(demoEngine.propose(id, input, actor)),
  approveResponse: async (id, actor) => copy(demoEngine.approve(id, actor)),
  revertResponse: async (id, actor) => copy(demoEngine.revert(id, actor)),
  responses: () => copy(demoEngine.state.incidents.flatMap((i) => i.responses)),
  rules: () => copy(demoEngine.state.rules),
  updateRule: async (rule, actor) => {
    if (actor.role !== 'ADMIN') throw new Error('Only administrators can modify detection rules.')
    if (rule.threshold > 1000)
      throw new Error('The local demo replay supports thresholds up to 1,000 events.')
    const index = demoEngine.state.rules.findIndex((r) => r.id === rule.id)
    if (index < 0) throw new Error('Rule not found.')
    const next = { ...rule, version: demoEngine.state.rules[index].version + 1 }
    demoEngine.state.rules[index] = next
    demoEngine.record(
      'RULE_UPDATED',
      rule.id,
      actor.id,
      `Version ${next.version}; new simulations only`,
    )
    demoEngine.emit()
    return structuredClone(next)
  },
  inventory: () => copy(demoEngine.state.inventory),
  audit: () => copy(demoEngine.state.audit),
  health: () =>
    copy([
      {
        id: 'rest',
        name: 'REST core',
        protocol: 'REST / JSON',
        status: 'unknown',
        detail: 'Demo adapter. No backend health measurement.',
      },
      {
        id: 'grpc',
        name: 'Event ingestion',
        protocol: 'gRPC',
        status: 'unknown',
        detail: 'Demo replay. No gRPC connection is made.',
      },
      {
        id: 'soap',
        name: 'Resource service',
        protocol: 'SOAP',
        status: demoEngine.contextAvailable ? 'unknown' : 'unavailable',
        detail: demoEngine.contextAvailable
          ? 'Fictional resource adapter. No SOAP connection is made.'
          : 'Controlled demo outage; live status is unknown.',
      },
      {
        id: 'database',
        name: 'PostgreSQL',
        protocol: 'SQL',
        status: 'unknown',
        detail: 'Demo state is held in browser memory.',
      },
    ]),
  exportIncidents: async (filters) => {
    const items = filterRecords(demoEngine.state.incidents, filters)
    const result = new Blob([incidentCsv(items)], { type: 'text/csv;charset=utf-8' })
    demoEngine.record(
      'INCIDENTS_EXPORTED',
      'incidents',
      useSession.getState().user?.id ?? 'demo-user',
      `${items.length} filtered incidents exported`,
    )
    demoEngine.emit()
    return result
  },
}
