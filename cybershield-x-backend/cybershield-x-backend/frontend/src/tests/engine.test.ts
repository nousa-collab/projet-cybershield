import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DemoEngine } from '../mocks/engine'
import { demoAdmin, demoAnalyst, uuid } from '../mocks/fixtures'
import { calculateRisk, severityFor } from '../features/incidents/business'
import type { Scenario, SecurityEvent, Simulation } from '../types/domain'

let engine: DemoEngine
beforeEach(() => {
  vi.useFakeTimers()
  engine = new DemoEngine()
})
afterEach(() => {
  engine.dispose()
  vi.useRealTimers()
})
function run(scenario: Scenario, number = 800): Simulation {
  const item: Simulation = {
    id: uuid(number),
    scenario,
    seed: 42,
    status: 'COMPLETED',
    startedAt: engine.state.clock,
    endedAt: engine.state.clock,
    duration: 20,
    eventCount: 0,
  }
  engine.state.simulations.push(item)
  return item
}
function inject(scenario: Scenario, count: number, simulation = run(scenario)) {
  const events: SecurityEvent[] = []
  for (let i = 0; i < count; i++) {
    const event = engine.createEvent(simulation, i)
    events.push(event)
    engine.receive(event)
  }
  return events
}
function proposal(scenario: Scenario = 'R1') {
  inject(scenario, scenario === 'R2' ? 100 : 20)
  const incident = engine.state.incidents[0]
  const type = scenario === 'R2' ? 'IP_BLOCK' : 'ACCOUNT_SUSPEND'
  const response = engine.propose(
    incident.id,
    {
      type,
      targetId:
        type === 'IP_BLOCK' ? incident.evidence[0].sourceIp : incident.evidence[0].accountId!,
    },
    demoAnalyst,
  )
  return { incident, response }
}

describe('specified detection rules', () => {
  it.each([
    ['R1', 20],
    ['R2', 100],
    ['R3', 10],
  ] as const)('%s creates exactly one incident at %i events', (scenario, threshold) => {
    const simulation = run(scenario)
    inject(scenario, threshold - 1, simulation)
    expect(engine.state.incidents).toHaveLength(0)
    const trigger = engine.createEvent(simulation, threshold)
    engine.receive(trigger)
    expect(engine.state.incidents).toHaveLength(1)
    expect(engine.state.incidents[0].evidence).toHaveLength(threshold)
    engine.receive(engine.createEvent(simulation, threshold + 1))
    expect(engine.state.incidents).toHaveLength(1)
    expect(engine.state.incidents[0].evidence).toHaveLength(threshold + 1)
  })
  it('excludes the lower boundary and uses receivedAt rather than occurredAt', () => {
    const simulation = run('R1')
    inject('R1', 19, simulation)
    engine.state.clock = new Date(Date.parse(engine.state.clock) + 60000).toISOString()
    const event = engine.createEvent(simulation, 20)
    event.occurredAt = simulation.startedAt
    engine.receive(event)
    expect(engine.state.incidents).toHaveLength(0)
  })
  it('never combines windows from separate simulations', () => {
    inject('R1', 19, run('R1', 800))
    inject('R1', 1, run('R1', 801))
    expect(engine.state.incidents).toHaveLength(0)
  })
  it('deduplicates events and evidence', () => {
    const events = inject('R1', 20)
    events.forEach((e) => expect(engine.receive(e)).toBe('DUPLICATE'))
    expect(engine.state.events).toHaveLength(20)
    expect(engine.state.incidents).toHaveLength(1)
    expect(engine.state.incidents[0].evidence).toHaveLength(20)
  })
  it('rejects invalid events and reports conflicting reuse of an event ID', () => {
    const simulation = run('R1'),
      event = engine.createEvent(simulation, 0)
    expect(engine.receive({ ...event, sourceIp: 'invalid' })).toMatch(/^REJECTED:/)
    expect(engine.state.events).toHaveLength(0)
    engine.receive(event)
    expect(engine.receive({ ...event, sourceIp: '192.0.2.99' })).toMatch(/^CONFLICT:/)
    expect(engine.state.events).toHaveLength(1)
  })
  it('does not trigger R3 on a non-sensitive resource', () => {
    const simulation = run('R3')
    for (let i = 0; i < 15; i++) engine.receive(engine.createEvent(simulation, i, 0, 3))
    expect(engine.state.incidents).toHaveLength(0)
  })
  it('baseline stays below all thresholds', () => {
    engine.start({ scenario: 'BASELINE', duration: 20, seed: 42 })
    vi.advanceTimersByTime(20000)
    expect(engine.state.events).toHaveLength(20)
    expect(engine.state.incidents).toHaveLength(0)
  })
  it('freezes rule parameters for an active simulation', () => {
    engine.start({ scenario: 'R1', duration: 20, seed: 42 })
    engine.state.rules[0] = { ...engine.state.rules[0], threshold: 100, version: 2 }
    vi.advanceTimersByTime(6000)
    expect(engine.state.incidents[0].ruleSnapshot.threshold).toBe(20)
    expect(engine.state.incidents[0].ruleVersion).toBe(1)
  })
  it('waits for initial resource context before generating', () => {
    engine.setContext(false)
    const simulation = engine.start({ scenario: 'R3', duration: 20, seed: 42 })
    vi.advanceTimersByTime(5000)
    expect(simulation.status).toBe('PREPARING')
    expect(engine.state.events).toHaveLength(0)
    engine.setContext(true)
    vi.advanceTimersByTime(1000)
    expect(simulation.status).toBe('RUNNING')
    expect(engine.state.events.length).toBeGreaterThan(0)
  })
})
describe('priority and context', () => {
  it.each([
    [0, 'LOW'],
    [24, 'LOW'],
    [25, 'MEDIUM'],
    [49, 'MEDIUM'],
    [50, 'HIGH'],
    [79, 'HIGH'],
    [80, 'CRITICAL'],
    [100, 'CRITICAL'],
  ] as const)('score %i is %s', (score, severity) => expect(severityFor(score)).toBe(severity))
  it('R1 + critical resource + privileged account scores 90 and caps at 100', () => {
    expect(calculateRisk(50, true, true, true)).toBe(90)
    expect(calculateRisk(90, true, true, true)).toBe(100)
  })
  it('keeps missing bonuses unevaluated, then recalculates on recovery', () => {
    engine.contextAvailable = false
    inject('R1', 20)
    const incident = engine.state.incidents[0]
    expect(incident.score).toBe(50)
    expect(incident.contextStatus).toBe('INCOMPLETE')
    expect(incident.bonuses.every((b) => !b.evaluated)).toBe(true)
    engine.setContext(true)
    expect(incident.score).toBe(90)
    expect(incident.severity).toBe('CRITICAL')
    expect(incident.contextStatus).toBe('COMPLETE')
  })
})
describe('analyst-approved response lifecycle', () => {
  it('does not execute a proposal; only changes resource state after confirmation', () => {
    const { response } = proposal()
    expect(response.status).toBe('PROPOSEE')
    expect(engine.state.inventory.accounts[0].enabled).toBe(true)
    engine.approve(response.id, demoAnalyst)
    expect(response.status).toBe('VALIDEE')
    expect(engine.state.inventory.accounts[0].enabled).toBe(true)
    vi.advanceTimersByTime(450)
    expect(response.status).toBe('EN_COURS')
    expect(engine.state.inventory.accounts[0].enabled).toBe(true)
    vi.advanceTimersByTime(1550)
    expect(response.status).toBe('REUSSIE')
    expect(engine.state.inventory.accounts[0].enabled).toBe(false)
    expect(() => engine.approve(response.id, demoAnalyst)).toThrow('Only a proposed')
  })
  it('failure never confirms protection', () => {
    engine.outcome = 'failure'
    const { response } = proposal()
    engine.approve(response.id, demoAnalyst)
    vi.advanceTimersByTime(2000)
    expect(response.status).toBe('ECHEC')
    expect(engine.state.inventory.accounts[0].enabled).toBe(true)
  })
  it('unknown result blocks closure until verified with the same operation', () => {
    engine.outcome = 'unknown'
    const { response, incident } = proposal()
    const operationId = response.operationId
    engine.patch(incident.id, { status: 'EN_ANALYSE' }, demoAnalyst)
    engine.approve(response.id, demoAnalyst)
    vi.advanceTimersByTime(2000)
    expect(response.status).toBe('A_VERIFIER')
    expect(() =>
      engine.patch(incident.id, { status: 'RESOLU', comment: 'Done' }, demoAnalyst),
    ).toThrow('pending response')
    engine.verify(response.id, demoAnalyst)
    expect(response.status).toBe('REUSSIE')
    expect(response.operationId).toBe(operationId)
  })
  it('restores a suspended account only after reversal confirmation', () => {
    const { response } = proposal()
    engine.approve(response.id, demoAnalyst)
    vi.advanceTimersByTime(2000)
    engine.revert(response.id, demoAnalyst)
    expect(engine.state.inventory.accounts[0].enabled).toBe(false)
    vi.advanceTimersByTime(1700)
    expect(response.status).toBe('ANNULEE')
    expect(engine.state.inventory.accounts[0].enabled).toBe(true)
  })
  it('blocks then reverses an IP response', () => {
    const { response } = proposal('R2')
    engine.approve(response.id, demoAnalyst)
    vi.advanceTimersByTime(2000)
    expect(engine.state.inventory.blockedIps).toContain(response.targetId)
    engine.revert(response.id, demoAdmin)
    vi.advanceTimersByTime(1700)
    expect(engine.state.inventory.blockedIps).not.toContain(response.targetId)
    expect(response.status).toBe('ANNULEE')
  })
  it('recovers an unknown reversal without reapplying the original action', () => {
    const { response } = proposal()
    engine.approve(response.id, demoAnalyst)
    vi.advanceTimersByTime(2000)
    engine.outcome = 'unknown'
    engine.revert(response.id, demoAnalyst)
    vi.advanceTimersByTime(1700)
    expect(response.status).toBe('A_VERIFIER')
    engine.verify(response.id, demoAnalyst)
    expect(response.status).toBe('ANNULEE')
    expect(engine.state.inventory.accounts[0].enabled).toBe(true)
  })
  it('reports reversal version conflicts without claiming restoration', () => {
    const { response } = proposal()
    engine.approve(response.id, demoAnalyst)
    vi.advanceTimersByTime(2000)
    engine.state.inventory.accounts[0].version++
    expect(() => engine.revert(response.id, demoAnalyst)).toThrow('CONFLICT')
    expect(response.status).toBe('REUSSIE')
    expect(engine.state.inventory.accounts[0].enabled).toBe(false)
  })
  it('requires a closing comment and valid transitions', () => {
    inject('R1', 20)
    const incident = engine.state.incidents[0]
    expect(() =>
      engine.patch(incident.id, { status: 'RESOLU', comment: 'Done' }, demoAnalyst),
    ).toThrow('transition')
    engine.patch(incident.id, { status: 'EN_ANALYSE' }, demoAnalyst)
    expect(() =>
      engine.patch(incident.id, { status: 'RESOLU', comment: '   ' }, demoAnalyst),
    ).toThrow('comment')
    engine.patch(
      incident.id,
      { status: 'FAUX_POSITIF', comment: 'Expected test fixture.' },
      demoAnalyst,
    )
    expect(incident.status).toBe('FAUX_POSITIF')
    expect(incident.timeline.at(-1)?.actorId).toBe(demoAnalyst.id)
  })
  it('blocks closure while execution is in progress', () => {
    const { incident, response } = proposal()
    engine.patch(incident.id, { status: 'EN_ANALYSE' }, demoAnalyst)
    engine.approve(response.id, demoAnalyst)
    vi.advanceTimersByTime(450)
    expect(() =>
      engine.patch(incident.id, { status: 'RESOLU', comment: 'Done' }, demoAnalyst),
    ).toThrow('pending response')
  })
  it('rejects an action against a target absent from incident evidence', () => {
    inject('R1', 20)
    expect(() =>
      engine.propose(
        engine.state.incidents[0].id,
        { type: 'IP_BLOCK', targetId: '192.0.2.250' },
        demoAnalyst,
      ),
    ).toThrow('target')
  })
})
