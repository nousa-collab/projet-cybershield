import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { ArrowUpRight, Filter, Pause, Play, Radio } from 'lucide-react'
import { useCollection, useEvents } from '../../hooks/useData'
import type { SecurityEvent } from '../../types/domain'
import { eventTypes } from '../../types/domain'
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  Panel,
  SearchInput,
  Select,
} from '../../components/ui/Primitives'
import { formatTime, shortId } from '../../utils/format'
import { CyberSkeleton } from '../../components/animations/Motion'
import { EventDetails } from './EventDetails'

export default function EventsPage() {
  const [params, setParams] = useSearchParams(),
    [search, setSearch] = useState(params.get('search') ?? ''),
    [type, setType] = useState(''),
    [page, setPage] = useState(1)
  const [selected, setSelected] = useState<SecurityEvent | null>(null),
    [paused, setPaused] = useState(false),
    [frozen, setFrozen] = useState<SecurityEvent[]>([])
  const [from, setFrom] = useState(''),
    [to, setTo] = useState(''),
    inventory = useCollection('inventory')
  const query = useEvents({
    search,
    type,
    simulationId: params.get('simulationId') ?? undefined,
    from: from ? new Date(`${from}Z`).toISOString() : undefined,
    to: to ? new Date(`${to}Z`).toISOString() : undefined,
    page,
    pageSize: 15,
  })
  const records = paused ? frozen : (query.data?.items ?? [])
  const resetPage = () => {
    setPage(1)
    setPaused(false)
  }
  return (
    <div>
      <PageHeader
        title="Event explorer"
        description="Inspect every signal. Follow the evidence to its source."
        actions={
          <Badge tone="accent" dot>
            <Radio size={12} />
            {paused ? 'VIEW PAUSED' : 'RECORDED EVENT FEED'}
          </Badge>
        }
      />
      <Panel>
        <div className="filter-toolbar">
          <SearchInput
            label="Search events"
            value={search}
            onChange={(v) => {
              setSearch(v)
              resetPage()
            }}
            placeholder="Search IP, event ID, account or resource…"
          />
          <Select
            label="Event type"
            value={type}
            onChange={(v) => {
              setType(v)
              resetPage()
            }}
            options={[
              { value: '', label: 'All event types' },
              ...eventTypes.map((v) => ({ value: v, label: v })),
            ]}
          />
          <Button
            onClick={() => {
              setFrozen(query.data?.items ?? [])
              setPaused(!paused)
            }}
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
            {paused ? 'Resume' : 'Pause view'}
          </Button>
        </div>
        <div className="secondary-filter-bar">
          <Filter size={13} />
          <label>
            Received from (UTC)
            <input
              aria-label="Received from UTC"
              type="datetime-local"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value)
                resetPage()
              }}
            />
          </label>
          <label>
            To (UTC)
            <input
              aria-label="Received to UTC"
              type="datetime-local"
              value={to}
              onChange={(e) => {
                setTo(e.target.value)
                resetPage()
              }}
            />
          </label>
          {params.has('simulationId') && (
            <Badge tone="accent">
              SIM-{shortId(params.get('simulationId')!)}
              <button
                aria-label="Clear simulation filter"
                onClick={() => {
                  setParams({})
                  resetPage()
                }}
              >
                ×
              </button>
            </Badge>
          )}
          <span className="muted small">
            {paused
              ? 'Frozen page snapshot · resume for current records'
              : 'Received time is the detection window clock'}
          </span>
        </div>
        {query.error && <ErrorState error={query.error} retry={() => void query.refetch()} />}
        {query.isPending ? (
          <CyberSkeleton rows={8} />
        ) : (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>EVENT / TYPE</th>
                    <th>SOURCE IP</th>
                    <th>ACCOUNT</th>
                    <th>RESOURCE</th>
                    <th>RECEIVED (UTC)</th>
                    <th>SIMULATION</th>
                    <th>OUTCOME</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {records.map((event) => (
                    <tr key={event.eventId}>
                      <td>
                        <span className="event-type-label">
                          <i className={`event-type-dot type-${event.type}`} />
                          {event.type}
                        </span>
                        <small className="mono table-subline">EVT-{shortId(event.eventId)}</small>
                      </td>
                      <td className="mono">{event.sourceIp}</td>
                      <td>
                        {inventory.data?.accounts.find((a) => a.id === event.accountId)?.name ??
                          (event.accountId ? shortId(event.accountId) : '—')}
                      </td>
                      <td>
                        {inventory.data?.assets.find((a) => a.id === event.assetId)?.name ??
                          shortId(event.assetId)}
                      </td>
                      <td className="mono muted">{formatTime(event.receivedAt)}</td>
                      <td className="mono muted">{shortId(event.simulationId)}</td>
                      <td>
                        <Badge tone={event.outcome === 'BLOCKED' ? 'green' : 'muted'}>
                          {event.outcome}
                        </Badge>
                      </td>
                      <td>
                        <Button
                          variant="ghost"
                          aria-label={`Inspect event ${shortId(event.eventId)}`}
                          onClick={() => setSelected(event)}
                        >
                          <ArrowUpRight size={15} />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!records.length && !query.error && (
              <EmptyState
                title="No events match these filters"
                description="Try a different event type, time range or search term."
              />
            )}
            <Pagination
              page={page}
              pageSize={15}
              total={query.data?.total ?? 0}
              setPage={(v) => {
                setPage(v)
                setPaused(false)
              }}
            />
          </>
        )}
      </Panel>
      <p className="page-footnote">
        At most 15 records are rendered per page. Event IDs, timestamps and simulation IDs remain
        inspectable in the evidence dialog.
      </p>
      <EventDetails event={selected} inventory={inventory.data} onClose={() => setSelected(null)} />
    </div>
  )
}
