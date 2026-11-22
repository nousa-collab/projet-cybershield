import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import {
  buildSeverityTimeline,
  eventSeverityMap,
  summarizeSources,
} from '../features/network/relationships'
import { demoEngine } from '../mocks/engine'
import { usePreferences } from '../stores/preferences'
import { useSession } from '../stores/session'
import { demoAnalyst } from '../mocks/fixtures'
import SettingsPage from '../features/settings/SettingsPage'
import NetworkMonitorPage from '../features/network/NetworkMonitorPage'
import EventsPage from '../features/events/EventsPage'
import { PreferencesProvider } from '../app/PreferencesProvider'
import { NetworkGraph } from '../components/animations/NetworkGraph'
import DashboardPage from '../features/dashboard/DashboardPage'
import { demoAdapter } from '../services/adapters/demo'

beforeEach(() => {
  useSession.getState().enterDemo(demoAnalyst)
  usePreferences.getState().reset()
})
function mount(children: ReactNode, path = '/') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <PreferencesProvider>{children}</PreferencesProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
it('does not infer event severity from a failure type or blocked outcome', () => {
  const event = { ...demoEngine.state.events[0], outcome: 'BLOCKED' as const }
  const timeline = buildSeverityTimeline([event], [])
  expect(timeline.reduce((sum, b) => sum + b.UNCLASSIFIED, 0)).toBe(1)
  expect(timeline.reduce((sum, b) => sum + b.HIGH + b.CRITICAL, 0)).toBe(0)
})
it('uses the highest associated incident score for shared evidence', () => {
  const first = demoEngine.state.incidents[0]
  const map = eventSeverityMap([
    { ...first, score: 50, severity: 'HIGH' },
    { ...first, score: 90, severity: 'CRITICAL' },
  ])
  expect(map.get(first.evidence[0].eventId)).toEqual({ score: 90, severity: 'CRITICAL' })
})
it('counts timeline buckets once using strict lower and inclusive upper bounds', () => {
  const event = demoEngine.state.events[0]
  const events = ['09:00:00', '09:00:01', '09:05:00', '10:00:00'].map((time, index) => ({
    ...event,
    eventId: `e-${index}`,
    receivedAt: `2026-10-15T${time}.000Z`,
  }))
  const timeline = buildSeverityTimeline(events, [])
  expect(timeline).toHaveLength(12)
  expect(timeline[0]).toMatchObject({ time: '09:05', UNCLASSIFIED: 2 })
  expect(timeline.reduce((sum, b) => sum + b.UNCLASSIFIED, 0)).toBe(3)
  expect(buildSeverityTimeline([], [])).toEqual([])
})
it('aggregates actual event sources and only confirmed inventory blocking', () => {
  const events = demoEngine.state.events
    .slice(0, 6)
    .map((e) => ({ ...e, outcome: 'BLOCKED' as const }))
  const sources = summarizeSources(events, [], { ...demoEngine.state.inventory, blockedIps: [] })
  expect(sources.reduce((sum, s) => sum + s.total, 0)).toBe(6)
  expect(sources.every((s) => !s.blocked)).toBe(true)
  expect(
    summarizeSources(events, [], {
      ...demoEngine.state.inventory,
      blockedIps: [events[0].sourceIp],
    })[0].blocked,
  ).toBe(true)
})
it('applies display preferences immediately, persists them and confirms reset', async () => {
  mount(<SettingsPage />)
  fireEvent.click(screen.getByRole('switch', { name: 'Reduce interface motion' }))
  fireEvent.click(screen.getByRole('switch', { name: 'Compact table density' }))
  await waitFor(() => expect(document.documentElement.dataset.density).toBe('compact'))
  expect(document.documentElement.dataset.reduceMotion).toBe('true')
  expect(
    JSON.parse(localStorage.getItem('cybershield-display-preferences')!).state.compactDensity,
  ).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Restore display defaults' }))
  expect(usePreferences.getState().compactDensity).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Restore preferences' }))
  expect(usePreferences.getState().compactDensity).toBe(false)
})
it('keeps display preferences independent from analyst permissions', () => {
  mount(<SettingsPage />)
  fireEvent.click(screen.getByRole('switch', { name: 'Incident alert toasts' }))
  expect(usePreferences.getState().incidentToasts).toBe(false)
  expect(useSession.getState().user?.role).toBe('ANALYST')
  expect(screen.getByText(/grant no additional permissions/)).toBeVisible()
})
it('supports source drill-down into a prefiltered event explorer', async () => {
  const source = demoEngine.state.events[0].sourceIp
  mount(<EventsPage />, `/events?search=${source}`)
  expect(screen.getByRole('textbox', { name: 'Search events' })).toHaveValue(source)
  await screen.findAllByRole('button', { name: /Inspect event/ })
  expect(
    screen
      .getAllByRole('cell', { name: /192\.0\.2\./ })
      .every((cell) => cell.textContent === source),
  ).toBe(true)
})
it('shows an honest empty state for unconfirmed blocked sources', async () => {
  mount(<NetworkMonitorPage />)
  await screen.findAllByRole('link', { name: /Inspect events from/ })
  fireEvent.change(screen.getByRole('combobox', { name: 'Source activity scope' }), {
    target: { value: 'blocked' },
  })
  await waitFor(() => expect(screen.getByText('No sources match your filters')).toBeVisible())
})
it('does not label live topology as a fictional environment', () => {
  useSession.setState({ mode: 'live' })
  mount(<NetworkGraph events={demoEngine.state.events.slice(0, 3)} incidents={[]} />)
  expect(screen.queryByText('FICTIONAL ENVIRONMENT')).not.toBeInTheDocument()
  expect(screen.getAllByText('RECORDED RELATIONSHIPS')[0]).toBeVisible()
})

it('shows unavailable records instead of asserting there are no incidents after a failed load', async () => {
  const request = vi
    .spyOn(demoAdapter, 'incidents')
    .mockRejectedValue(new Error('Incident service unavailable'))
  try {
    mount(<DashboardPage />)
    await screen.findByRole('heading', { name: 'Incident records unavailable' })
    expect(screen.queryByText('No incidents in this period')).not.toBeInTheDocument()
    expect(screen.queryByText('No active incidents in this scope')).not.toBeInTheDocument()
    expect(screen.getByText('Incident count unavailable')).toBeVisible()
  } finally {
    request.mockRestore()
  }
})

it('keeps a newly detected source visible even when older sources have more traffic', () => {
  const event = {
    ...demoEngine.state.events[0],
    eventId: 'new-evidence',
    sourceIp: '192.0.2.222',
    receivedAt: '2026-10-15T12:00:00.000Z',
  }
  const incident = {
    ...demoEngine.state.incidents[0],
    id: 'latest-incident',
    evidence: [event],
    createdAt: event.receivedAt,
  }
  mount(
    <NetworkGraph
      events={[...demoEngine.state.events, event]}
      incidents={[...demoEngine.state.incidents, incident]}
    />,
  )
  expect(screen.getByRole('button', { name: 'Inspect 192.0.2.222, 1 events' })).toBeVisible()
})
