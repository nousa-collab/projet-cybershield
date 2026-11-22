import { beforeEach, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'
import { useSession } from '../stores/session'
import { demoAdmin, demoAnalyst } from '../mocks/fixtures'
import { demoEngine } from '../mocks/engine'
import RulesPage from '../features/rules/RulesPage'
import EventsPage from '../features/events/EventsPage'
import { SeverityBadge } from '../components/ui/Primitives'
import { EventStream } from '../components/animations/EventStream'

beforeEach(() => useSession.getState().enterDemo(demoAnalyst))
function mount(children: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <MotionConfig reducedMotion="always">{children}</MotionConfig>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
it('makes detection rule modifications unavailable to analysts', async () => {
  mount(<RulesPage />)
  const buttons = await screen.findAllByRole('button', { name: 'Administrator required' })
  expect(buttons).toHaveLength(3)
  buttons.forEach((button) => expect(button).toBeDisabled())
  expect(screen.queryByRole('button', { name: 'Edit rule parameters' })).not.toBeInTheDocument()
})
it('exposes the versioned rule editor to an administrator', async () => {
  useSession.getState().enterDemo(demoAdmin)
  mount(<RulesPage />)
  const buttons = await screen.findAllByRole('button', { name: 'Edit rule parameters' })
  fireEvent.click(buttons[0])
  expect(screen.getByRole('dialog', { name: 'Edit detection rule' })).toBeVisible()
  expect(screen.getByLabelText('Event threshold')).toHaveValue(20)
})
it('renders events, filters by type and opens original evidence', async () => {
  mount(<EventsPage />)
  await screen.findAllByRole('button', { name: /Inspect event/ })
  fireEvent.change(screen.getByLabelText('Event type'), { target: { value: 'AUTH_FAILURE' } })
  await waitFor(() => expect(screen.getAllByText('AUTH_FAILURE').length).toBeGreaterThan(1))
  fireEvent.click(screen.getAllByRole('button', { name: /Inspect event/ })[0])
  expect(screen.getByRole('dialog', { name: 'Security event evidence' })).toBeVisible()
  expect(screen.getByText('Recorded event payload')).toBeInTheDocument()
})
it('keeps severity readable without relying on color', () => {
  mount(<SeverityBadge severity="CRITICAL" />)
  expect(screen.getByText('CRITICAL')).toBeVisible()
})
it('pauses the stream on an inspectable snapshot', () => {
  const events = demoEngine.state.events.slice(0, 6),
    view = render(
      <MemoryRouter>
        <EventStream events={events} />
      </MemoryRouter>,
    )
  fireEvent.click(screen.getByRole('button', { name: 'Pause event stream' }))
  expect(screen.getByRole('button', { name: 'Resume event stream' })).toBeInTheDocument()
  view.rerender(
    <MemoryRouter>
      <EventStream events={[]} />
    </MemoryRouter>,
  )
  expect(screen.getAllByText('AUTH_FAILURE')).toHaveLength(6)
})
