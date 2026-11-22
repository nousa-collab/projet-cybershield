import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  ArrowDownToLine,
  ArrowUpRight,
  ShieldAlert,
  SlidersHorizontal,
  UserRound,
} from 'lucide-react'
import { useCollection, useData, useIncidents } from '../../hooks/useData'
import { useExport } from '../../hooks/useExport'
import { useClock } from '../../hooks/useClock'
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
  SeverityBadge,
  StatusBadge,
} from '../../components/ui/Primitives'
import { formatTime, shortId } from '../../utils/format'
import { CyberSkeleton } from '../../components/animations/Motion'
import { incidentStatuses, severities } from '../../types/domain'

export default function IncidentsPage() {
  const [params] = useSearchParams()
  const [search, setSearch] = useState(''),
    [severity, setSeverity] = useState(() => params.get('severity') ?? ''),
    [status, setStatus] = useState(''),
    [ruleId, setRule] = useState(''),
    [sort, setSort] = useState('score'),
    [period, setPeriod] = useState(''),
    [page, setPage] = useState(1)
  const { user } = useData(),
    inventory = useCollection('inventory'),
    exporter = useExport()
  const anchor = useClock()
  const filters = {
    search,
    severity,
    status,
    ruleId,
    sort,
    from: period
      ? new Date(Date.parse(anchor) - Number(period) * 3600000).toISOString()
      : undefined,
    page,
    pageSize: 15,
  }
  const query = useIncidents(filters),
    change = (setter: (v: string) => void) => (v: string) => {
      setter(v)
      setPage(1)
    }
  return (
    <div>
      <PageHeader
        title="Incident workspace"
        description="From rule-based suspicion to a documented analyst decision."
        actions={
          <Button
            disabled={exporter.isPending}
            onClick={() => exporter.mutate({ ...filters, page: undefined, pageSize: undefined })}
          >
            <ArrowDownToLine size={15} />
            {exporter.isPending ? 'Preparing…' : 'Export filtered CSV'}
          </Button>
        }
      />
      <div className="workflow-strip">
        <span className="workflow-step">
          <span>01</span>NEW
        </span>
        <i />
        <span className="workflow-step">
          <span>02</span>IN ANALYSIS
        </span>
        <i />
        <span className="workflow-step">
          <span>03</span>RESOLVED / FALSE POSITIVE
        </span>
        <p>
          <ShieldAlert size={14} />
          Closure requires a comment and no unresolved response execution.
        </p>
      </div>
      <Panel>
        <div className="filter-toolbar">
          <SearchInput
            label="Search incidents"
            value={search}
            onChange={change(setSearch)}
            placeholder="Search incident, source IP, account or rule…"
          />
          <Select
            label="Incident severity"
            value={severity}
            onChange={change(setSeverity)}
            options={[
              { value: '', label: 'All severities' },
              ...severities.map((v) => ({ value: v, label: v })),
            ]}
          />
          <Select
            label="Incident status"
            value={status}
            onChange={change(setStatus)}
            options={[
              { value: '', label: 'All statuses' },
              ...incidentStatuses.map((v) => ({ value: v, label: v.replaceAll('_', ' ') })),
            ]}
          />
          <Select
            label="Detection rule"
            value={ruleId}
            onChange={change(setRule)}
            options={[
              { value: '', label: 'All rules' },
              ...['R1', 'R2', 'R3'].map((v) => ({ value: v, label: v })),
            ]}
          />
        </div>
        <div className="secondary-filter-bar">
          <SlidersHorizontal size={13} />
          <span className="muted small">Prioritize your investigation</span>
          <Select
            label="Incident sort"
            value={sort}
            onChange={change(setSort)}
            options={[
              { value: 'score', label: 'Highest score first' },
              { value: 'recent', label: 'Most recent first' },
            ]}
          />
          <Select
            label="Incident period"
            value={period}
            onChange={change(setPeriod)}
            options={[
              { value: '', label: 'All time' },
              { value: '24', label: 'Last 24 hours' },
              { value: '168', label: 'Last 7 days' },
            ]}
          />
          <Badge tone="muted">{query.data?.total ?? 0} MATCHING INCIDENTS</Badge>
        </div>
        {query.error && <ErrorState error={query.error} retry={() => void query.refetch()} />}
        {query.isPending ? (
          <CyberSkeleton rows={7} />
        ) : (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>INCIDENT</th>
                    <th>SEVERITY / SCORE</th>
                    <th>TARGET</th>
                    <th>STATUS</th>
                    <th>ANALYST</th>
                    <th>EVIDENCE</th>
                    <th>CONTEXT</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {query.data?.items.map((incident) => {
                    const event = incident.evidence[0],
                      account = inventory.data?.accounts.find((a) => a.id === event?.accountId)
                    return (
                      <tr key={incident.id}>
                        <td>
                          <Link className="incident-table-title" to={`/incidents/${incident.id}`}>
                            <span className={`incident-rule-mark rule-${incident.ruleId}`}>
                              {incident.ruleId}
                            </span>
                            <span>
                              {incident.ruleSnapshot.name}
                              <small className="mono">
                                INC-{shortId(incident.id)} · v{incident.ruleVersion}
                              </small>
                            </span>
                          </Link>
                        </td>
                        <td>
                          <div className="severity-score-cell">
                            <SeverityBadge severity={incident.severity} />
                            <span className={`mono severity-${incident.severity.toLowerCase()}`}>
                              {incident.score}
                              <small>/100</small>
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className="mono">{event?.sourceIp ?? '—'}</span>
                          <small className="table-subline">
                            {account?.name ??
                              (event?.accountId ? shortId(event.accountId) : 'No account')}
                          </small>
                        </td>
                        <td>
                          <StatusBadge status={incident.status} />
                        </td>
                        <td>
                          <span className="analyst-cell">
                            <UserRound size={13} />
                            {incident.assignedTo === user?.id
                              ? 'You'
                              : incident.assignedTo
                                ? shortId(incident.assignedTo)
                                : 'Unassigned'}
                          </span>
                        </td>
                        <td>
                          <Badge tone="muted">{incident.evidence.length} events</Badge>
                        </td>
                        <td>
                          <Badge tone={incident.contextStatus === 'COMPLETE' ? 'green' : 'high'}>
                            {incident.contextStatus === 'COMPLETE' ? 'Complete' : 'Incomplete'}
                          </Badge>
                          <small className="table-subline mono">
                            {formatTime(incident.createdAt)} UTC
                          </small>
                        </td>
                        <td>
                          <Link
                            className="table-open"
                            aria-label={`Open incident ${shortId(incident.id)}`}
                            to={`/incidents/${incident.id}`}
                          >
                            <ArrowUpRight size={17} />
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {!query.data?.items.length && !query.error && (
              <EmptyState
                title="No incidents match your filters"
                description="Adjust your filters or launch a deterministic simulation."
                action={
                  <Link to="/simulations" className="button button-primary">
                    Open simulation lab
                    <ArrowUpRight size={14} />
                  </Link>
                }
              />
            )}
            <Pagination
              page={page}
              pageSize={15}
              total={query.data?.total ?? 0}
              setPage={setPage}
            />
          </>
        )}
      </Panel>
      <p className="page-footnote">
        Scores prioritize analyst review. A rule match indicates suspicious behavior and does not
        establish a proven attack.
      </p>
    </div>
  )
}
