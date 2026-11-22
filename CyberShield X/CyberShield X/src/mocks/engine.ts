import type {
  AuditEntry,
  DemoOutcome,
  IncidentPatch,
  ResponseAction,
  ResponseInput,
  ReplayInfo,
  Rule,
  SecurityEvent,
  Simulation,
  SimulationInput,
  Snapshot,
  User,
} from '../types/domain'
import {
  calculateRisk,
  groupKey,
  isActive,
  matchingWindow,
  severityFor,
  validateIncidentPatch,
} from '../features/incidents/business'
import { createInventory, demoAnalyst, initialRules, uuid } from './fixtures'
import { eventSchema } from '../types/domain'
import { DemoResponseService } from './operations'

export class DemoEngine {
  state: Snapshot = {
    events: [],
    incidents: [],
    simulations: [],
    rules: structuredClone(initialRules),
    inventory: createInventory(),
    audit: [],
    clock: '2026-10-15T09:41:00.000Z',
  }
  outcome: DemoOutcome = 'success'
  contextAvailable = true
  generation = 0
  private sequence = 1000
  private listeners = new Set<() => void>()
  private timers = new Set<ReturnType<typeof setTimeout>>()
  private runTimer: ReturnType<typeof setInterval> | undefined
  private frozenRules = new Map<string, Rule[]>()
  private replayProgress = new Map<
    string,
    { elapsed: number; burstCount: number; paused: boolean }
  >()
  private responseService = new DemoResponseService({
    state: () => this.state,
    getResponse: (id) => this.getResponse(id),
    nextId: () => this.nextId(),
    advance: () => this.advance(),
    emit: () => this.emit(),
    outcome: () => this.outcome,
    later: (callback, milliseconds) => this.later(callback, milliseconds),
    record: (action, entityId, actorId, result) => this.record(action, entityId, actorId, result),
  })

  nextId() {
    return uuid(this.sequence++)
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
  emit() {
    this.listeners.forEach((listener) => listener())
  }
  private later(callback: () => void, milliseconds: number) {
    const timer = setTimeout(() => {
      this.timers.delete(timer)
      callback()
    }, milliseconds)
    this.timers.add(timer)
  }
  dispose() {
    clearInterval(this.runTimer)
    this.timers.forEach(clearTimeout)
    this.timers.clear()
  }
  private advance(seconds = 1) {
    this.state.clock = new Date(Date.parse(this.state.clock) + seconds * 1000).toISOString()
  }
  record(
    action: string,
    entityId: string,
    actorId = 'demo-engine',
    result = 'RECORDED',
  ): AuditEntry {
    const entry: AuditEntry = {
      id: this.nextId(),
      action,
      entityId,
      actorId,
      result,
      correlationId: this.nextId(),
      timestamp: this.state.clock,
    }
    this.state.audit.unshift(entry)
    this.state.incidents.find((i) => i.id === entityId)?.timeline.push(entry)
    return entry
  }
  getIncident(id: string) {
    const incident = this.state.incidents.find((i) => i.id === id)
    if (!incident) throw new Error('Incident not found.')
    return incident
  }
  getResponse(id: string) {
    const incident = this.state.incidents.find((i) => i.responses.some((r) => r.id === id))
    const response = incident?.responses.find((r) => r.id === id)
    if (!incident || !response) throw new Error('Response not found.')
    return { incident, response }
  }
  receive(event: SecurityEvent) {
    const validation = eventSchema.safeParse(event)
    if (!validation.success)
      return `REJECTED: ${validation.error.issues[0]?.message ?? 'Invalid event'}`
    const existing = this.state.events.find((e) => e.eventId === event.eventId)
    if (existing)
      return JSON.stringify(eventSchema.parse(existing)) === JSON.stringify(validation.data)
        ? 'DUPLICATE'
        : 'CONFLICT: eventId already exists with different content'
    this.state.events.push(event)
    const simulation = this.state.simulations.find((s) => s.id === event.simulationId)
    if (simulation) simulation.eventCount++
    const asset = this.state.inventory.assets.find((a) => a.id === event.assetId)
    const account = this.state.inventory.accounts.find((a) => a.id === event.accountId)
    for (const rule of this.frozenRules.get(event.simulationId) ?? this.state.rules) {
      const evidence = matchingWindow(rule, event, this.state.events, asset?.sensitive ?? false)
      if (evidence.length < rule.threshold) continue
      let incident = this.state.incidents.find(
        (i) =>
          i.simulationId === event.simulationId &&
          i.ruleId === rule.id &&
          i.groupingKey === groupKey(rule, event) &&
          isActive(i),
      )
      if (incident) {
        for (const item of evidence)
          if (!incident.evidence.some((e) => e.eventId === item.eventId))
            incident.evidence.push(item)
        incident.updatedAt = event.receivedAt
        continue
      }
      const score = calculateRisk(
        rule.baseScore,
        asset?.criticality === 'CRITICAL',
        account?.privileged ?? false,
        this.contextAvailable,
      )
      incident = {
        id: this.nextId(),
        simulationId: event.simulationId,
        ruleId: rule.id,
        ruleVersion: rule.version,
        groupingKey: groupKey(rule, event),
        score,
        severity: severityFor(score),
        status: 'NOUVEAU',
        contextStatus: this.contextAvailable ? 'COMPLETE' : 'INCOMPLETE',
        assignedTo: null,
        createdAt: event.receivedAt,
        updatedAt: event.receivedAt,
        baseScore: rule.baseScore,
        bonuses: [
          {
            label: 'Critical resource',
            points: asset?.criticality === 'CRITICAL' ? 20 : 0,
            evaluated: this.contextAvailable,
          },
          {
            label: 'Privileged account',
            points: account?.privileged ? 20 : 0,
            evaluated: this.contextAvailable,
          },
        ],
        ruleSnapshot: structuredClone(rule),
        evidence: [...evidence],
        responses: [],
        timeline: [],
      }
      this.state.incidents.push(incident)
      this.record('EVENT_RECEIVED', incident.id, 'demo-ingestion', event.eventId)
      this.record(
        'RULE_MATCHED',
        incident.id,
        'demo-detection',
        `${rule.id} v${rule.version} · ${evidence.length}/${rule.threshold}`,
      )
      this.record(
        'INCIDENT_CREATED',
        incident.id,
        'demo-detection',
        `Score ${score} · ${incident.contextStatus}`,
      )
    }
    return 'ACCEPTED'
  }
  createEvent(
    simulation: Simulation,
    index: number,
    accountIndex = 0,
    assetIndex?: number,
  ): SecurityEvent {
    const type =
      simulation.scenario === 'R1'
        ? 'AUTH_FAILURE'
        : simulation.scenario === 'R3'
          ? 'ACCESS_DENIED'
          : 'REQUEST'
    const asset =
      this.state.inventory.assets[
        assetIndex ?? (simulation.scenario === 'R3' ? 2 : simulation.scenario === 'R2' ? 1 : 0)
      ]
    const sourceIp = `192.0.2.${20 + Math.abs(simulation.seed % 180)}`
    const blocked =
      this.state.inventory.blockedIps.includes(sourceIp) ||
      !this.state.inventory.accounts[accountIndex].enabled
    return {
      eventId: this.nextId(),
      simulationId: simulation.id,
      type,
      sourceIp,
      accountId: this.state.inventory.accounts[accountIndex].id,
      assetId: asset.id,
      occurredAt: new Date(Date.parse(this.state.clock) - (index % 3) * 10).toISOString(),
      receivedAt: this.state.clock,
      outcome: blocked ? 'BLOCKED' : type === 'REQUEST' ? 'RECEIVED' : 'DENIED',
    }
  }
  start(input: SimulationInput, actor = demoAnalyst) {
    if (this.state.simulations.some((s) => ['RUNNING', 'PREPARING', 'STOPPING'].includes(s.status)))
      throw new Error('A simulation is already active.')
    if (!Number.isInteger(input.duration) || input.duration < 10 || input.duration > 120)
      throw new Error('Demo duration must be 10–120 seconds.')
    if (!Number.isInteger(input.seed)) throw new Error('Use an integer seed.')
    this.advance()
    const simulation: Simulation = {
      id: this.nextId(),
      ...input,
      status: this.contextAvailable ? 'RUNNING' : 'PREPARING',
      startedAt: this.state.clock,
      endedAt: null,
      eventCount: 0,
    }
    this.state.simulations.unshift(simulation)
    this.frozenRules.set(simulation.id, structuredClone(this.state.rules))
    this.record('SIMULATION_STARTED', simulation.id, actor.id, simulation.status)
    this.emit()
    if (simulation.status === 'RUNNING') this.replay(simulation)
    return simulation
  }
  private replay(simulation: Simulation) {
    this.replayProgress.set(simulation.id, { elapsed: 0, burstCount: 0, paused: false })
    this.runTimer = setInterval(() => {
      if (simulation.status !== 'RUNNING') {
        clearInterval(this.runTimer)
        return
      }
      const progress = this.replayProgress.get(simulation.id)!
      if (progress.paused) return
      progress.elapsed++
      const rule = this.frozenRules.get(simulation.id)?.find((r) => r.id === simulation.scenario)
      const burstTicks = Math.max(1, Math.min(6, rule?.windowSeconds ?? 6))
      const limit = (rule?.threshold ?? 20) + Math.ceil((rule?.threshold ?? 20) / 10)
      const burst =
        simulation.scenario !== 'BASELINE' &&
        progress.elapsed <= burstTicks &&
        progress.burstCount < limit
      const count = burst ? Math.min(limit - progress.burstCount, Math.ceil(limit / burstTicks)) : 1
      this.deliverReplayEvents(simulation, count, burst)
      if (progress.elapsed >= simulation.duration) {
        simulation.status = 'COMPLETED'
        simulation.endedAt = this.state.clock
        this.record('SIMULATION_COMPLETED', simulation.id)
        clearInterval(this.runTimer)
      }
      this.emit()
    }, 1000)
  }
  private deliverReplayEvents(simulation: Simulation, count: number, burst: boolean) {
    const progress = this.replayProgress.get(simulation.id)!
    // Reception times belong to the replay clock. Analyst audit actions cannot distort rule windows.
    const receivedAt = new Date(
      Date.parse(simulation.startedAt) + progress.elapsed * 1000,
    ).toISOString()
    if (receivedAt > this.state.clock) this.state.clock = receivedAt
    simulation.elapsedSeconds = progress.elapsed
    for (let index = 0; index < count; index++) {
      const event = this.createEvent(simulation, index)
      event.receivedAt = receivedAt
      event.occurredAt = new Date(Date.parse(receivedAt) - (index % 3) * 10).toISOString()
      if (!burst) {
        event.type = 'REQUEST'
        event.assetId = this.state.inventory.assets[3].id
        const account = this.state.inventory.accounts[1 + (Math.floor(progress.elapsed) % 8)]
        event.accountId = account.id
        event.outcome =
          this.state.inventory.blockedIps.includes(event.sourceIp) || !account.enabled
            ? 'BLOCKED'
            : 'RECEIVED'
      }
      this.receive(event)
      if (burst) progress.burstCount++
    }
  }
  replayInfo(id: string): ReplayInfo | null {
    const progress = this.replayProgress.get(id)
    const simulation = this.state.simulations.find((s) => s.id === id)
    const rule = this.frozenRules.get(id)?.find((r) => r.id === simulation?.scenario)
    if (!progress || !rule) return null
    return {
      paused: progress.paused,
      burstCount: progress.burstCount,
      threshold: rule.threshold,
      windowSeconds: rule.windowSeconds,
      ruleVersion: rule.version,
      enabled: rule.enabled,
    }
  }
  pauseReplay(id: string, paused: boolean) {
    const simulation = this.state.simulations.find((s) => s.id === id),
      progress = this.replayProgress.get(id)
    if (simulation?.status !== 'RUNNING' || !progress)
      throw new Error('Only an active demo replay can be paused or resumed.')
    progress.paused = paused
    this.emit()
  }
  stepReplay(id: string, target: 'next' | 'beforeThreshold' | 'threshold') {
    const simulation = this.state.simulations.find((s) => s.id === id),
      info = this.replayInfo(id),
      progress = this.replayProgress.get(id)
    if (simulation?.status !== 'RUNNING' || !info || !progress || !info.paused)
      throw new Error('Pause the active scenario before advancing its demo replay.')
    const desired =
      target === 'next'
        ? progress.burstCount + 1
        : target === 'beforeThreshold'
          ? info.threshold - 1
          : info.threshold
    if (desired <= progress.burstCount)
      throw new Error('This threshold checkpoint has already been reached.')
    progress.elapsed += 0.1
    this.deliverReplayEvents(simulation, desired - progress.burstCount, true)
    this.emit()
  }
  reset() {
    this.dispose()
    this.generation++
    this.sequence = 1000
    this.frozenRules.clear()
    this.replayProgress.clear()
    this.responseService.reset()
    this.outcome = 'success'
    this.contextAvailable = true
    this.state = {
      events: [],
      incidents: [],
      simulations: [],
      rules: structuredClone(initialRules),
      inventory: createInventory(),
      audit: [],
      clock: '2026-10-15T09:41:00.000Z',
    }
    this.seed()
    this.emit()
  }
  stop(id: string, actor = demoAnalyst) {
    const simulation = this.state.simulations.find((s) => s.id === id)
    if (!simulation) throw new Error('Simulation not found.')
    if (!['RUNNING', 'PREPARING'].includes(simulation.status))
      throw new Error('This simulation is not active.')
    clearInterval(this.runTimer)
    this.advance()
    simulation.status = 'STOPPED'
    simulation.endedAt = this.state.clock
    this.record('SIMULATION_STOPPED', id, actor.id, 'Demo queue drained')
    this.emit()
    return simulation
  }
  patch(id: string, patch: IncidentPatch, actor: User) {
    const incident = this.getIncident(id)
    validateIncidentPatch(incident, patch)
    this.advance()
    Object.assign(incident, patch, { updatedAt: this.state.clock })
    this.record(
      patch.status ? 'ANALYST_REVIEW' : 'INCIDENT_ASSIGNED',
      id,
      actor.id,
      patch.comment?.trim() || patch.status || String(patch.assignedTo),
    )
    this.emit()
    return incident
  }
  propose(id: string, input: ResponseInput, actor: User) {
    const incident = this.getIncident(id)
    if (!isActive(incident)) throw new Error('Responses require an active incident.')
    const evidence = incident.evidence[0]
    if (
      !evidence ||
      input.targetId !== (input.type === 'IP_BLOCK' ? evidence.sourceIp : evidence.accountId)
    )
      throw new Error('Response target must match the incident evidence.')
    if (incident.responses.some((r) => !['ECHEC', 'ANNULEE'].includes(r.status)))
      throw new Error('An existing response must be resolved or reverted first.')
    this.advance()
    const response: ResponseAction = {
      id: this.nextId(),
      incidentId: id,
      operationId: this.nextId(),
      ...input,
      status: 'PROPOSEE',
      approvedBy: null,
      previousState: null,
      result: null,
      createdAt: this.state.clock,
      updatedAt: this.state.clock,
    }
    incident.responses.push(response)
    this.record('RESPONSE_PROPOSED', id, actor.id, `${input.type} · ${input.targetId}`)
    this.emit()
    return response
  }
  approve(id: string, actor: User) {
    return this.responseService.approve(id, actor)
  }
  verify(id: string, actor: User) {
    return this.responseService.verify(id, actor)
  }
  revert(id: string, actor: User) {
    return this.responseService.revert(id, actor)
  }
  setContext(available: boolean) {
    this.contextAvailable = available
    if (available) {
      for (const incident of this.state.incidents.filter((i) => i.contextStatus === 'INCOMPLETE')) {
        incident.contextStatus = 'COMPLETE'
        incident.bonuses.forEach((b) => {
          b.evaluated = true
        })
        incident.score = Math.min(
          100,
          incident.baseScore + incident.bonuses.reduce((sum, b) => sum + b.points, 0),
        )
        incident.severity = severityFor(incident.score)
        this.record(
          'CONTEXT_RECOVERED',
          incident.id,
          'demo-resources',
          `Recalculated score ${incident.score}`,
        )
      }
      for (const simulation of this.state.simulations.filter((s) => s.status === 'PREPARING')) {
        simulation.status = 'RUNNING'
        this.replay(simulation)
      }
    }
    this.emit()
  }
  seed() {
    const originalClock = this.state.clock
    const scenarios = ['R1', 'R2', 'R3', 'R1', 'R2', 'R3', 'BASELINE'] as const
    scenarios.forEach((scenario, run) => {
      this.state.clock = new Date(Date.parse(originalClock) - (7 - run) * 6 * 60000).toISOString()
      const simulation: Simulation = {
        id: this.nextId(),
        scenario,
        seed: 42 + run * 7,
        status: 'COMPLETED',
        duration: 30,
        startedAt: this.state.clock,
        endedAt: this.state.clock,
        eventCount: 0,
      }
      this.state.simulations.push(simulation)
      this.frozenRules.set(simulation.id, structuredClone(this.state.rules))
      this.record('SIMULATION_STARTED', simulation.id, demoAnalyst.id, 'Fictional seeded replay')
      this.contextAvailable = run !== 3
      const count = scenario === 'R2' ? 108 : scenario === 'R1' ? 24 : scenario === 'R3' ? 14 : 56
      for (let i = 0; i < count; i++) {
        this.state.clock = new Date(
          Date.parse(simulation.startedAt) + i * (scenario === 'R2' ? 70 : 300),
        ).toISOString()
        this.receive(
          this.createEvent(
            simulation,
            i,
            run % 3,
            scenario === 'R2' ? (run === 4 ? 0 : 1) : undefined,
          ),
        )
      }
      simulation.endedAt = this.state.clock
      this.record('SIMULATION_COMPLETED', simulation.id, 'demo-engine', `${count} accepted events`)
    })
    this.contextAvailable = true
    this.state.clock = originalClock
    const first = this.state.incidents[0]
    if (first)
      this.patch(first.id, { status: 'EN_ANALYSE', assignedTo: demoAnalyst.id }, demoAnalyst)
  }
}
export const demoEngine = new DemoEngine()
demoEngine.seed()
