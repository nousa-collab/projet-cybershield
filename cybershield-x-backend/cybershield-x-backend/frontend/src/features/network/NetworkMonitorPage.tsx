import { useState } from 'react'
import { Link } from 'react-router'
import { ArrowUpRight, Network } from 'lucide-react'
import { useCollection, useData, useEvents, useIncidents } from '../../hooks/useData'
import {
  Badge,
  EmptyState,
  ErrorState,
  PageHeader,
  Panel,
  SearchInput,
  Select,
} from '../../components/ui/Primitives'
import { CyberSkeleton } from '../../components/animations/Motion'
import { formatTime } from '../../utils/format'
import { summarizeSources } from './relationships'

export default function NetworkMonitorPage() {
  const { mode } = useData()
  const events = useEvents({ pageSize: 1000 }),
    incidents = useIncidents({ pageSize: 1000 }),
    inventory = useCollection('inventory')
  const [search, setSearch] = useState(''),
    [scope, setScope] = useState('all'),
    [sort, setSort] = useState('events')
  const sources = summarizeSources(
    events.data?.items ?? [],
    incidents.data?.items ?? [],
    inventory.data,
  )
    .filter(
      (s) =>
        s.ip.includes(search) &&
        (scope === 'all' || (scope === 'incidents' ? s.incidents.length > 0 : s.blocked)),
    )
    .sort((a, b) =>
      sort === 'recent'
        ? b.latest.localeCompare(a.latest)
        : sort === 'risk'
          ? b.incidents.length - a.incidents.length
          : b.total - a.total,
    )
  const error = events.error ?? incidents.error ?? inventory.error
  return (
    <div>
      <PageHeader
        title="Network monitor"
        description="Observe source activity across recorded application events."
        actions={
          <Badge tone="accent" dot>
            {mode === 'demo' ? 'DEMO TELEMETRY' : 'REST TELEMETRY'}
          </Badge>
        }
      />
      <div className="notice">
        <Network size={17} />
        <span>
          Application telemetry only. Packet capture, bandwidth, physical routes and network
          availability require backend telemetry and are not measured here.
        </span>
      </div>
      <Panel
        title="Source activity"
        subtitle="Counts reflect loaded records; a source is blocked only after a confirmed response."
      >
        <div className="filter-toolbar">
          <SearchInput
            label="Search network sources"
            placeholder="Filter by source IP…"
            value={search}
            onChange={setSearch}
          />
          <Select
            label="Source activity scope"
            value={scope}
            onChange={setScope}
            options={[
              { value: 'all', label: 'All sources' },
              { value: 'incidents', label: 'With active incidents' },
              { value: 'blocked', label: 'Confirmed blocked sources' },
            ]}
          />
          <Select
            label="Sort network sources"
            value={sort}
            onChange={setSort}
            options={[
              { value: 'events', label: 'Most events' },
              { value: 'recent', label: 'Most recent' },
              { value: 'risk', label: 'Most active incidents' },
            ]}
          />
        </div>
        {error && (
          <ErrorState
            error={error}
            retry={() => {
              void events.refetch()
              void incidents.refetch()
              void inventory.refetch()
            }}
          />
        )}
        {events.isPending ? (
          <CyberSkeleton rows={7} />
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>SOURCE IP</th>
                  <th>EVENTS</th>
                  <th>REQUEST</th>
                  <th>AUTH FAILURE</th>
                  <th>ACCESS DENIED</th>
                  <th>ACCOUNTS / ASSETS</th>
                  <th>ACTIVE INCIDENTS</th>
                  <th>CONFIRMED STATE</th>
                  <th>LAST RECEIVED UTC</th>
                  <th>INSPECT</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((s) => (
                  <tr key={s.ip}>
                    <td className="mono">{s.ip}</td>
                    <td>{s.total}</td>
                    <td>{s.requests}</td>
                    <td>{s.auth}</td>
                    <td>{s.denied}</td>
                    <td>
                      {s.accounts.size} / {s.assets.size}
                    </td>
                    <td>{s.incidents.length}</td>
                    <td>
                      <Badge tone={s.blocked ? 'green' : 'muted'}>
                        {s.blocked ? 'BLOCKED' : 'NO CONFIRMED BLOCK'}
                      </Badge>
                    </td>
                    <td className="mono">{formatTime(s.latest)}</td>
                    <td>
                      <Link
                        className="text-link"
                        aria-label={`Inspect events from ${s.ip}`}
                        to={`/events?search=${encodeURIComponent(s.ip)}`}
                      >
                        View evidence
                        <ArrowUpRight size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!sources.length && !events.isPending && !error && (
          <EmptyState
            title="No sources match your filters"
            description="Change the source filter or generate activity in Simulations."
          />
        )}
        <div className="panel-table-footer">
          <span>
            {sources.length} visible sources · {events.data?.items.length ?? 0} loaded events
            {events.data && events.data.total > 1000 ? ` / ${events.data.total} total` : ''}
          </span>
          <Link className="text-link" to="/threat-map">
            Explore threat relationships
            <ArrowUpRight size={14} />
          </Link>
        </div>
      </Panel>
    </div>
  )
}
