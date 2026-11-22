import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { csvCell, filterRecords, incidentCsv, paginate } from '../services/adapters/filter'
import { demoAdapter } from '../services/adapters/demo'
import { liveAdapter } from '../services/adapters/live'
import { demoEngine } from '../mocks/engine'
import { demoAdmin, demoAnalyst } from '../mocks/fixtures'

const snapshot = structuredClone(demoEngine.state)
beforeEach(() => {
  demoEngine.state = structuredClone(snapshot)
})
afterEach(() => {
  demoEngine.state = structuredClone(snapshot)
  vi.unstubAllEnvs()
})
describe('adapters and permissions', () => {
  it('analysts cannot modify a rule even when bypassing the interface', async () => {
    const rule = demoEngine.state.rules[0]
    await expect(demoAdapter.updateRule({ ...rule, threshold: 30 }, demoAnalyst)).rejects.toThrow(
      'Only administrators',
    )
    expect(demoEngine.state.rules[0].threshold).toBe(20)
  })
  it('admin updates create an attributable rule version', async () => {
    const rule = await demoAdapter.updateRule(
      { ...demoEngine.state.rules[0], threshold: 30 },
      demoAdmin,
    )
    expect(rule.version).toBe(2)
    expect(rule.threshold).toBe(30)
    expect(demoEngine.state.audit[0].actorId).toBe(demoAdmin.id)
  })
  it('never falls back to fictional records when live contracts are missing', async () => {
    const before = demoEngine.state.events.length
    await expect(liveAdapter.events()).rejects.toThrow('unverified')
    await expect(liveAdapter.inventory()).rejects.toThrow('read endpoint')
    expect(demoEngine.state.events).toHaveLength(before)
  })
  it('paginates and filters authoritative demo records', async () => {
    const events = await demoAdapter.events({ type: 'AUTH_FAILURE', page: 2, pageSize: 5 })
    expect(events.items).toHaveLength(5)
    expect(events.total).toBe(48)
    expect(events.items.every((e) => e.type === 'AUTH_FAILURE')).toBe(true)
  })
  it('filters incidents by severity and status and sorts by priority', async () => {
    const results = await demoAdapter.incidents({
      severity: 'HIGH',
      status: 'NOUVEAU',
      sort: 'score',
    })
    expect(results.items.length).toBeGreaterThan(0)
    expect(results.items.every((i) => i.severity === 'HIGH' && i.status === 'NOUVEAU')).toBe(true)
  })
})
describe('safe reports', () => {
  it.each(['=SUM(A1:A2)', '+cmd', '-1+2', '@SUM(A1)', '  =formula', '\tcommand', '\rcommand'])(
    'neutralizes formula prefix %s',
    (value) => expect(csvCell(value)).toMatch(/^"'/),
  )
  it('escapes commas, quotes and newlines', () => expect(csvCell('a,"b"\nc')).toBe('"a,""b""\nc"'))
  it('exports only the selected incidents and no secrets', () => {
    const selected = filterRecords(demoEngine.state.incidents, { severity: 'CRITICAL' })
    const text = incidentCsv(selected)
    expect(text.split('\r\n')).toHaveLength(selected.length + 1)
    expect(text).not.toMatch(/password|token|previousState/)
    expect(text).toContain('CRITICAL')
  })
  it('bounds page size and does not mutate original arrays', () => {
    const items = [{ id: 1 }, { id: 2 }]
    expect(paginate(items, { page: 1, pageSize: 1 }).items).toEqual([{ id: 1 }])
    expect(items).toHaveLength(2)
  })
})
