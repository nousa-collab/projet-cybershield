import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowUpRight, Crosshair, Network, ShieldAlert } from 'lucide-react'
import { useCollection, useData, useEvents, useIncidents } from '../../hooks/useData'
import { NetworkGraph } from '../../components/animations/NetworkGraph'
import { CyberSkeleton } from '../../components/animations/Motion'
import {
  Badge,
  EmptyState,
  ErrorState,
  PageHeader,
  Panel,
  SearchInput,
  Select,
  SeverityBadge,
} from '../../components/ui/Primitives'
import { isActive } from '../incidents/business'
import { shortId } from '../../utils/format'

export default function ThreatMapPage() {
  const { mode } = useData()
  const [scope, setScope] = useState(''),
    [lens, setLens] = useState('all'),
    [search, setSearch] = useState('')
  const events = useEvents({ simulationId: scope || undefined, pageSize: 1000 }),
    incidents = useIncidents({ simulationId: scope || undefined, pageSize: 1000 }),
    inventory = useCollection('inventory'),
    simulations = useCollection('simulations')
  const active = (incidents.data?.items ?? []).filter(isActive)
  const records = useMemo(() => {
    const evidence = new Set(
      (incidents.data?.items ?? [])
        .filter(isActive)
        .flatMap((i) => i.evidence.map((e) => e.eventId)),
    )
    return (events.data?.items ?? []).filter((e) => {
      const account = inventory.data?.accounts.find((a) => a.id === e.accountId),
        asset = inventory.data?.assets.find((a) => a.id === e.assetId)
      return (
        (lens !== 'incidents' || evidence.has(e.eventId)) &&
        `${e.sourceIp} ${account?.name ?? e.accountId} ${asset?.name ?? e.assetId}`
          .toLowerCase()
          .includes(search.toLowerCase())
      )
    })
  }, [events.data, incidents.data, inventory.data, lens, search])
  const relatedIds = new Set(records.map((e) => e.eventId))
  const related = active.filter((i) => i.evidence.some((e) => relatedIds.has(e.eventId)))
  const error = events.error ?? incidents.error ?? inventory.error
  return (
    <div>
      <PageHeader
        title="Threat map"
        description="Trace recorded relationships through your security operations center."
        actions={
          <Badge tone="accent" dot>
            {mode === 'demo' ? 'FICTIONAL RELATIONSHIPS' : 'REST RECORDS'}
          </Badge>
        }
      />
      <Panel>
        <div className="filter-toolbar">
          <SearchInput
            label="Search threat relationships"
            placeholder="Source IP, account or resource…"
            value={search}
            onChange={setSearch}
          />
          <Select
            label="Threat map simulation scope"
            value={scope}
            onChange={setScope}
            options={[
              { value: '', label: 'All simulations' },
              ...(simulations.data ?? []).map((s) => ({
                value: s.id,
                label: `${s.scenario} · ${shortId(s.id)}`,
              })),
            ]}
          />
          <Select
            label="Threat map lens"
            value={lens}
            onChange={setLens}
            options={[
              { value: 'all', label: 'All recorded relationships' },
              { value: 'incidents', label: 'Active incident evidence only' },
            ]}
          />
        </div>
      </Panel>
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
      <div className="map-metrics">
        <span>
          <Network size={16} />
          <strong>{records.length}</strong> loaded events
        </span>
        <span>
          <Crosshair size={16} />
          <strong>{new Set(records.map((e) => e.sourceIp)).size}</strong> sources
        </span>
        <span>
          <ShieldAlert size={16} />
          <strong>{related.length}</strong> active incidents
        </span>
      </div>
      <div className="threat-map-grid">
        <Panel
          className="expanded-topology"
          title="SOC relationship topology"
          subtitle="Select a node for its evidence and related investigations"
          action={<Badge tone="muted">LOGICAL VIEW</Badge>}
        >
          {events.isPending || incidents.isPending ? (
            <CyberSkeleton rows={8} />
          ) : (
            <NetworkGraph
              events={records}
              incidents={incidents.data?.items ?? []}
              inventory={inventory.data}
            />
          )}
        </Panel>
        <Panel
          title="Active investigations"
          subtitle="Incidents associated with the visible event scope"
        >
          <div className="map-investigations">
            {related.map((i) => (
              <Link className="map-incident" to={`/incidents/${i.id}`} key={i.id}>
                <span>
                  <strong>
                    {i.ruleId} · INC-{shortId(i.id)}
                  </strong>
                  <small>
                    {i.evidence.length} evidence records · score {i.score}
                  </small>
                </span>
                <SeverityBadge severity={i.severity} />
                <ArrowUpRight size={15} />
              </Link>
            ))}
            {!related.length && !incidents.isPending && !error && (
              <EmptyState
                title="No active investigations in this scope"
                description="Adjust the lens or launch a simulation to record new evidence."
              />
            )}
          </div>
        </Panel>
      </div>
      <p className="page-footnote">
        Positions represent application relationships, not geography or physical routing. The graph
        displays up to three prioritized nodes of each type.{' '}
        {events.data && events.data.total > 1000
          ? `Analysis is limited to the first 1,000 of ${events.data.total} matching events.`
          : 'Counts are calculated from loaded records.'}
      </p>
    </div>
  )
}
