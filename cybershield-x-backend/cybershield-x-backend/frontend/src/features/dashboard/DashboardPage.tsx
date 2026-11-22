import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  FlaskConical,
  Radio,
  RefreshCw,
  ServerCog,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useCollection, useData, useEvents, useIncidents } from '../../hooks/useData'
import { useExport } from '../../hooks/useExport'
import { useClock } from '../../hooks/useClock'
import { isActive } from '../incidents/business'
import {
  AnimatedNumber,
  CyberSkeleton,
  Reveal,
  ThreatPulse,
} from '../../components/animations/Motion'
import { EventStream } from '../../components/animations/EventStream'
import { NetworkGraph } from '../../components/animations/NetworkGraph'
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Panel,
  Select,
  SeverityBadge,
  StatusBadge,
} from '../../components/ui/Primitives'
import { formatDate, shortId } from '../../utils/format'
import { ActivityChart } from './Charts'
import { EventDetails } from '../events/EventDetails'
import type { SecurityEvent } from '../../types/domain'
import { severities } from '../../types/domain'
import { FocusPanel } from './FocusPanel'
import { SystemStatus } from './SystemStatus'
import { useSession } from '../../stores/session'

export default function DashboardPage() {
  const user = useSession((s) => s.user)
  const [params, setParams] = useSearchParams(),
    [period, setPeriod] = useState('24'),
    [selectedEvent, setSelectedEvent] = useState<SecurityEvent | null>(null)
  const { mode, key, adapter } = useData(),
    client = useQueryClient(),
    exporter = useExport(),
    anchor = useClock()
  const filters = {
    simulationId: params.get('simulationId') || undefined,
    from: new Date(Date.parse(anchor) - Number(period) * 3600000).toISOString(),
    pageSize: 1000,
  }
  const eventsQuery = useEvents(filters),
    incidentsQuery = useIncidents(filters),
    inventory = useCollection('inventory'),
    simulations = useCollection('simulations'),
    health = useCollection('health')
  const events = eventsQuery.data?.items ?? [],
    incidents = incidentsQuery.data?.items ?? [],
    active = incidents.filter(isActive),
    responses = incidents.flatMap((i) => i.responses),
    confirmed = responses.filter((r) => r.status === 'REUSSIE')
  const simulation = simulations.data?.find(
    (s) =>
      (!filters.simulationId || s.id === filters.simulationId) &&
      ['RUNNING', 'PREPARING'].includes(s.status),
  )
  const measured = mode === 'demo' ? [] : (health.data?.filter((s) => s.status !== 'unknown') ?? [])
  const healthLabel = health.error
    ? 'Unknown'
    : !measured.length
      ? 'Unknown'
      : measured.some((s) => s.status === 'unavailable')
        ? 'Unavailable'
        : measured.some((s) => s.status === 'degraded')
          ? 'Degraded'
          : measured.length === health.data?.length
            ? 'Operational'
            : 'Partial'
  const stats = [
    {
      title: 'Security Events',
      value: eventsQuery.data?.total ?? 0,
      icon: Activity,
      color: 'accent',
      hint: 'Received and validated records',
      micro: `${new Set(events.map((e) => e.type)).size} event types`,
      pending: eventsQuery.isPending || Boolean(eventsQuery.error),
    },
    {
      title: 'Active Incidents',
      value: active.length,
      icon: ShieldAlert,
      color: 'amber',
      hint: 'New or under investigation',
      micro: `${active.filter((i) => i.severity === 'CRITICAL').length} critical`,
      pending: incidentsQuery.isPending || Boolean(incidentsQuery.error),
    },
    {
      title: mode === 'demo' ? 'Confirmed Simulated Responses' : 'Confirmed Responses',
      value: confirmed.length,
      icon: ShieldCheck,
      color: 'green',
      hint: 'Successful, unreverted actions',
      micro: mode === 'demo' ? 'Demo confirmations' : 'Backend confirmed',
      pending: incidentsQuery.isPending || Boolean(incidentsQuery.error),
    },
  ]
  return (
    <div className="dashboard-page">
      <PageHeader
        title="SOC Dashboard"
        description="Observe the signal. Understand the threat. Coordinate the response."
        actions={
          <>
            <span className="date-chip">
              <CalendarDays size={14} />
              {formatDate(anchor)}
              <span className="scenario-clock-label">{mode === 'demo' ? 'REPLAY' : 'UTC'}</span>
            </span>
            <Link className="button button-primary" to="/simulations">
              <FlaskConical size={16} />
              Launch simulation
              <ArrowUpRight size={15} />
            </Link>
          </>
        }
      />
      <Reveal>
        <div className="observation-strip">
          <div>
            <span className="observation-icon">
              <Radio size={18} />
            </span>
            <span>
              <strong>
                {simulation
                  ? `${simulation.scenario} simulation ${simulation.status.toLowerCase()}`
                  : 'Security operations · observation workspace'}
              </strong>
              <small>
                {mode === 'demo'
                  ? 'Fictional enterprise data. Deterministic attacks. Analyst-approved simulated responses.'
                  : 'Authoritative REST records from your connected core.'}
              </small>
            </span>
          </div>
          <Badge tone={mode === 'demo' ? 'amber' : 'accent'} dot>
            {mode === 'demo' ? 'DEMO ENVIRONMENT' : 'LIVE ENVIRONMENT'}
          </Badge>
        </div>
      </Reveal>
      <div className="section-toolbar">
        <div className="section-label">
          <span className="tiny-square" />
          OPERATIONAL SNAPSHOT<span className="muted">/ all times UTC</span>
        </div>
        <div>
          <Select
            label="Dashboard simulation scope"
            value={filters.simulationId ?? ''}
            onChange={(value) => {
              const next = new URLSearchParams(params)
              if (value) next.set('simulationId', value)
              else next.delete('simulationId')
              setParams(next)
            }}
            options={[
              { value: '', label: 'All simulations' },
              ...(simulations.data ?? []).map((run) => ({
                value: run.id,
                label: `${run.scenario} · ${shortId(run.id)}${run.status === 'RUNNING' ? ' · RUNNING' : ''}`,
              })),
            ]}
          />
          <Button
            variant="ghost"
            aria-label="Refresh dashboard"
            onClick={() => void client.invalidateQueries({ queryKey: key })}
          >
            <RefreshCw size={13} />
            Refresh
          </Button>
          <Select
            label="Dashboard period"
            value={period}
            onChange={setPeriod}
            options={[
              { value: '0.083333', label: 'Last 5 minutes' },
              { value: '24', label: 'Last 24 hours' },
              { value: '168', label: 'Last 7 days' },
            ]}
          />
        </div>
      </div>
      {(eventsQuery.error || incidentsQuery.error) && (
        <ErrorState
          error={eventsQuery.error ?? incidentsQuery.error}
          retry={() => {
            void eventsQuery.refetch()
            void incidentsQuery.refetch()
          }}
        />
      )}
      {((eventsQuery.data?.total ?? 0) > events.length ||
        (incidentsQuery.data?.total ?? 0) > incidents.length) && (
        <p className="notice">
          Charts, relationships and incident summaries use the first {events.length} loaded events
          and {incidents.length} incidents. The event total comes from the server. Open the
          paginated workspaces for all matching records.
        </p>
      )}
      <div className="stat-grid">
        {stats.map((stat, i) => (
          <Reveal key={stat.title} delay={i * 0.04}>
            <div className={`stat-card stat-${stat.color}`}>
              <div className="stat-top">
                <span>{stat.title}</span>
                <span className="stat-icon">
                  <stat.icon size={17} />
                </span>
              </div>
              <div className="stat-value">
                {stat.pending ? <span>—</span> : <AnimatedNumber value={stat.value} />}
                <span className="stat-micro">{stat.micro}</span>
              </div>
              <div className="stat-bottom">
                <span>{stat.hint}</span>
                <ArrowUpRight size={14} />
              </div>
            </div>
          </Reveal>
        ))}
        <Reveal delay={0.12}>
          <Link
            to="/health"
            className="stat-card stat-accent health-kpi"
            aria-label="Inspect measured system health"
          >
            <div className="stat-top">
              <span>System Health</span>
              <span className="stat-icon">
                <ServerCog size={17} />
              </span>
            </div>
            <div className="stat-value health-value">
              {health.isPending ? '—' : healthLabel}
              <span className="stat-micro">{measured.length} measured</span>
            </div>
            <div className="stat-bottom">
              <span>
                {mode === 'demo'
                  ? 'Live backend status is not measured'
                  : 'Inspect available measurements'}
              </span>
              <ArrowUpRight size={14} />
            </div>
          </Link>
        </Reveal>
      </div>
      <div className="soc-live-grid">
        <Reveal delay={0.1}>
          <Panel
            className="terminal-panel"
            title={
              <>
                <span className="live-title-dot" />
                Live Security Event Stream
              </>
            }
            subtitle="Received records · select a line to inspect the original payload"
            action={<Badge tone="muted">{mode === 'demo' ? 'DEMO REPLAY' : 'REST FEED'}</Badge>}
          >
            {eventsQuery.isPending ? (
              <CyberSkeleton rows={8} />
            ) : eventsQuery.error ? (
              <EmptyState
                title="Event stream unavailable"
                description="Security records could not be loaded. Use Refresh to retry."
              />
            ) : (
              <EventStream
                onInspect={setSelectedEvent}
                events={[...events].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))}
                incidents={incidents}
                inventory={inventory.data}
              />
            )}
          </Panel>
        </Reveal>
        <Reveal delay={0.15}>
          <Panel
            className="network-panel"
            title={
              <>
                <Radio size={16} />
                Network Topology
              </>
            }
            subtitle="Logical relationships observed by the SOC · no geographic inference"
            action={
              <Link to="/threat-map" className="text-link" aria-label="Expand threat map">
                <ArrowUpRight size={16} />
              </Link>
            }
          >
            {eventsQuery.isPending || incidentsQuery.isPending ? (
              <CyberSkeleton rows={8} />
            ) : eventsQuery.error || incidentsQuery.error ? (
              <EmptyState
                title="Topology unavailable"
                description="Event and incident records are required to explain these relationships."
              />
            ) : (
              <NetworkGraph events={events} incidents={incidents} inventory={inventory.data} />
            )}
          </Panel>
        </Reveal>
      </div>
      <div className="soc-analytics-grid">
        <Reveal delay={0.2}>
          <Panel
            title={
              <>
                <Activity size={16} />
                Threat Severity Timeline
              </>
            }
            subtitle="Five-minute event buckets · severity inherited from recorded incident evidence"
            action={<Badge tone="accent">LAST LOADED HOUR</Badge>}
          >
            {eventsQuery.isPending ? (
              <CyberSkeleton />
            ) : eventsQuery.error || incidentsQuery.error ? (
              <EmptyState
                title="Timeline unavailable"
                description="Event and incident evidence must load before severity can be shown."
              />
            ) : (
              <ActivityChart events={events} incidents={incidents} />
            )}
            {!incidentsQuery.error && (
              <div className="severity-filter-links">
                {[...severities].reverse().map((severity) => {
                  const count = incidents.filter((i) => i.severity === severity).length
                  return (
                    <Link
                      key={severity}
                      to={`/incidents?severity=${severity}`}
                      aria-label={`Inspect ${count} ${severity.toLowerCase()} incidents`}
                    >
                      <SeverityBadge severity={severity} />
                      <strong>{count}</strong>
                    </Link>
                  )
                })}
                <span className="muted">incidents in scope</span>
              </div>
            )}
          </Panel>
        </Reveal>
        <Reveal delay={0.25}>
          <SystemStatus />
        </Reveal>
      </div>
      <Panel
        className="recent-incidents-panel"
        title={
          <>
            <ShieldAlert size={16} />
            Recent Incidents
          </>
        }
        subtitle="Recorded rule-based suspicions · score prioritizes analyst review"
        action={
          <Link to="/incidents" className="text-link">
            View all incidents
            <ArrowRight size={14} />
          </Link>
        }
      >
        {incidentsQuery.isPending ? (
          <CyberSkeleton rows={5} />
        ) : incidentsQuery.error ? (
          <EmptyState
            title="Incident records unavailable"
            description="An unsuccessful request does not establish that no incidents exist."
          />
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>INCIDENT ID</th>
                  <th>RULE</th>
                  <th>DESCRIPTION</th>
                  <th>SEVERITY</th>
                  <th>RISK SCORE</th>
                  <th>STATUS</th>
                  <th>SOURCE</th>
                  <th>ASSIGNED ANALYST</th>
                  <th>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {incidents
                  .slice()
                  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                  .slice(0, 6)
                  .map((incident) => (
                    <tr key={incident.id}>
                      <td>
                        <Link className="mono text-link" to={`/incidents/${incident.id}`}>
                          INC-{shortId(incident.id)}
                        </Link>
                      </td>
                      <td>
                        <span className={`incident-rule-mark rule-${incident.ruleId}`}>
                          {incident.ruleId}
                        </span>
                      </td>
                      <td>
                        {incident.ruleId === 'R1'
                          ? 'Brute-force suspicion'
                          : incident.ruleId === 'R2'
                            ? 'Abnormal request volume'
                            : 'Repeated denied access'}
                      </td>
                      <td>
                        <SeverityBadge severity={incident.severity} />
                      </td>
                      <td>
                        <span className={`table-score severity-${incident.severity.toLowerCase()}`}>
                          {incident.score}
                          <small>/100</small>
                        </span>
                      </td>
                      <td>
                        <StatusBadge status={incident.status} />
                      </td>
                      <td className="mono">{incident.evidence[0]?.sourceIp ?? 'Unknown'}</td>
                      <td>
                        {incident.assignedTo === user?.id
                          ? user.login
                          : incident.assignedTo
                            ? `Analyst ${shortId(incident.assignedTo)}`
                            : 'Unassigned'}
                      </td>
                      <td>
                        <Link
                          to={`/incidents/${incident.id}`}
                          aria-label={`Investigate incident ${shortId(incident.id)}`}
                          className="table-open"
                        >
                          <ArrowUpRight size={16} />
                        </Link>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
        {!incidents.length && !incidentsQuery.isPending && !incidentsQuery.error && (
          <EmptyState
            title="No incidents in this period"
            description="Launch a scenario or adjust the scope to inspect detection and response."
          />
        )}
        <div className="panel-table-footer">
          <span>
            <ThreatPulse tone="accent" />
            {incidentsQuery.error
              ? 'Incident count unavailable'
              : `${active.length} active incidents in this period`}
          </span>
          <Button
            variant="ghost"
            disabled={exporter.isPending}
            onClick={() => exporter.mutate(filters)}
          >
            <ArrowDownToLine size={13} />
            Export CSV
          </Button>
        </div>
      </Panel>
      {!incidentsQuery.error && !simulations.error && (
        <div className="dashboard-investigation-focus">
          <FocusPanel
            incidents={active}
            simulation={simulation}
            inventory={inventory.data}
            replay={simulation ? adapter.demo?.replayInfo(simulation.id) : null}
          />
        </div>
      )}
      <div className="dashboard-footnote">
        <ShieldCheck size={12} />
        Explainable detection. Analyst-approved responses. Every decision traceable.
        <Link to="/audit">
          Open audit trail
          <ArrowUpRight size={12} />
        </Link>
      </div>
      <EventDetails
        event={selectedEvent}
        inventory={inventory.data}
        onClose={() => setSelectedEvent(null)}
      />
    </div>
  )
}
