import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DemoEngine } from '../mocks/engine'
import { demoAnalyst, uuid } from '../mocks/fixtures'
import type { Scenario, Simulation } from '../types/domain'

let engine: DemoEngine
beforeEach(() => {
  vi.useFakeTimers()
  engine = new DemoEngine()
})
afterEach(() => {
  engine.dispose()
  vi.useRealTimers()
})
function createResponse(scenario: Scenario = 'R1', runId = 700) {
  const simulation: Simulation = {
    id: uuid(runId),
    scenario,
    seed: 42,
    status: 'COMPLETED',
    startedAt: engine.state.clock,
    endedAt: engine.state.clock,
    duration: 20,
    eventCount: 0,
  }
  engine.state.simulations.push(simulation)
  for (let n = 0; n < (scenario === 'R2' ? 100 : 20); n++)
    engine.receive(engine.createEvent(simulation, n))
  const incident = engine.state.incidents.find((i) => i.simulationId === simulation.id)!
  const type = scenario === 'R2' ? 'IP_BLOCK' : 'ACCOUNT_SUSPEND'
  return engine.propose(
    incident.id,
    {
      type,
      targetId:
        type === 'IP_BLOCK' ? incident.evidence[0].sourceIp : incident.evidence[0].accountId!,
    },
    demoAnalyst,
  )
}
describe('jury replay controls', () => {
  it.each([
    ['R1', 20],
    ['R2', 100],
    ['R3', 10],
  ] as const)(
    'demonstrates %s immediately below and exactly at its threshold',
    (scenario, threshold) => {
      const run = engine.start({ scenario, seed: 42, duration: 20 })
      engine.pauseReplay(run.id, true)
      vi.advanceTimersByTime(10000)
      expect(run.eventCount).toBe(0)
      engine.stepReplay(run.id, 'beforeThreshold')
      expect(run.eventCount).toBe(threshold - 1)
      expect(engine.state.incidents).toHaveLength(0)
      engine.stepReplay(run.id, 'threshold')
      expect(run.eventCount).toBe(threshold)
      expect(engine.state.incidents).toHaveLength(1)
      expect(engine.state.incidents[0].evidence).toHaveLength(threshold)
      engine.pauseReplay(run.id, false)
      vi.advanceTimersByTime(1000)
      expect(run.eventCount).toBeGreaterThan(threshold)
    },
  )
  it('keeps R2 reception windows deterministic during unrelated analyst actions', () => {
    const response = createResponse('R1'),
      run = engine.start({ scenario: 'R2', duration: 20, seed: 42 })
    for (let second = 0; second < 6; second++) {
      for (let audit = 0; audit < 4; audit++)
        engine.patch(response.incidentId, { assignedTo: demoAnalyst.id }, demoAnalyst)
      vi.advanceTimersByTime(1000)
    }
    expect(engine.state.incidents.filter((i) => i.simulationId === run.id)).toHaveLength(1)
  })
  it('supports a frozen one-second rule window', () => {
    engine.state.rules[1].windowSeconds = 1
    const run = engine.start({ scenario: 'R2', duration: 10, seed: 42 })
    vi.advanceTimersByTime(1000)
    expect(
      engine.state.incidents.find((i) => i.simulationId === run.id)?.ruleSnapshot.windowSeconds,
    ).toBe(1)
  })
  it('resets pending responses, replay, rules and inventory without losing subscribers', () => {
    const listener = vi.fn()
    engine.subscribe(listener)
    const response = createResponse()
    engine.approve(response.id, demoAnalyst)
    engine.start({ scenario: 'R2', duration: 20, seed: 42 })
    engine.state.rules[0].version = 8
    engine.reset()
    const snapshot = structuredClone(engine.state)
    vi.advanceTimersByTime(30000)
    expect(engine.state).toEqual(snapshot)
    expect(engine.state.events).toHaveLength(348)
    expect(engine.state.rules[0].version).toBe(1)
    expect(engine.state.inventory.accounts.every((a) => a.enabled)).toBe(true)
    expect(engine.state.incidents.flatMap((i) => i.responses)).toHaveLength(0)
    expect(engine.generation).toBe(1)
    expect(listener).toHaveBeenCalled()
  })
})
describe('operation idempotency and resource versions', () => {
  it('recovers a lost execution result without applying it a second time', () => {
    engine.outcome = 'unknown'
    const response = createResponse()
    engine.approve(response.id, demoAnalyst)
    vi.advanceTimersByTime(2000)
    expect(response.status).toBe('A_VERIFIER')
    expect(engine.state.inventory.accounts[0].version).toBe(1)
    engine.verify(response.id, demoAnalyst)
    expect(response.status).toBe('REUSSIE')
    expect(engine.state.inventory.accounts[0].version).toBe(2)
    expect(() => engine.verify(response.id, demoAnalyst)).toThrow('does not require')
    expect(engine.state.inventory.accounts[0].version).toBe(2)
  })
  it('uses the dedicated reversal operation ID when recovering a lost reversal', () => {
    const response = createResponse()
    engine.approve(response.id, demoAnalyst)
    vi.advanceTimersByTime(2000)
    engine.outcome = 'unknown'
    engine.revert(response.id, demoAnalyst)
    vi.advanceTimersByTime(1700)
    expect(response.revertOperationId).not.toBe(response.operationId)
    expect(engine.state.inventory.accounts[0].enabled).toBe(false)
    engine.verify(response.id, demoAnalyst)
    expect(engine.state.audit[0].result).toBe(response.revertOperationId)
    expect(response.status).toBe('ANNULEE')
    expect(engine.state.inventory.accounts[0].version).toBe(3)
  })
  it('detects concurrent changes during reversal execution, not only before submitting it', () => {
    const response = createResponse()
    engine.approve(response.id, demoAnalyst)
    vi.advanceTimersByTime(2000)
    engine.revert(response.id, demoAnalyst)
    engine.state.inventory.accounts[0].version++
    vi.advanceTimersByTime(1700)
    expect(response.status).toBe('REUSSIE')
    expect(response.revertStatus).toBe('ECHEC')
    expect(response.lastError).toContain('CONFLICT')
    expect(engine.state.inventory.accounts[0].enabled).toBe(false)
  })
  it('detects version conflicts for blocked IPs across incident responses', () => {
    const first = createResponse('R2', 700)
    engine.approve(first.id, demoAnalyst)
    vi.advanceTimersByTime(2000)
    const second = createResponse('R2', 701)
    engine.approve(second.id, demoAnalyst)
    vi.advanceTimersByTime(2000)
    expect(() => engine.revert(first.id, demoAnalyst)).toThrow('CONFLICT')
    expect(engine.state.inventory.blockedIps).toContain(first.targetId)
  })
  it('does not report a failed reversal as a newly successful operation', () => {
    const response = createResponse()
    engine.approve(response.id, demoAnalyst)
    vi.advanceTimersByTime(2000)
    engine.outcome = 'failure'
    engine.revert(response.id, demoAnalyst)
    vi.advanceTimersByTime(1700)
    expect(response.status).toBe('REUSSIE')
    expect(response.revertStatus).toBe('ECHEC')
    expect(response.lastError).toContain('unavailable')
    expect(engine.state.inventory.accounts[0].enabled).toBe(false)
  })
})
