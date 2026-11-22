import { useState } from 'react'
import { ArrowDownToLine, FileClock, Fingerprint, ShieldCheck } from 'lucide-react'
import { useCollection } from '../../hooks/useData'
import { useExport } from '../../hooks/useExport'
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
import { formatDate, formatTime, shortId } from '../../utils/format'
import { CyberSkeleton } from '../../components/animations/Motion'
import { severities, incidentStatuses } from '../../types/domain'

export default function AuditPage() {
  const query = useCollection('audit'),
    [search, setSearch] = useState(''),
    [action, setAction] = useState(''),
    [page, setPage] = useState(1)
  const [severity, setSeverity] = useState(''),
    [status, setStatus] = useState(''),
    exporter = useExport()
  const entries =
    query.data?.filter(
      (e) =>
        (!action || e.action === action) &&
        JSON.stringify(e).toLowerCase().includes(search.toLowerCase()),
    ) ?? []
  const actions = [...new Set(query.data?.map((e) => e.action) ?? [])]
  return (
    <div>
      <PageHeader
        title="Audit & reports"
        description="An accountable trail from first detection to the final decision."
        actions={
          <Badge tone="accent">
            <Fingerprint size={13} />
            RECORDED ACTIONS ONLY
          </Badge>
        }
      />
      <div className="audit-layout">
        <Panel
          title={
            <>
              <FileClock size={17} />
              Action journal
            </>
          }
          subtitle="Search actors, entities, results and correlation identifiers"
        >
          <div className="filter-toolbar">
            <SearchInput
              label="Search audit"
              value={search}
              onChange={(v) => {
                setSearch(v)
                setPage(1)
              }}
              placeholder="Search actor, action, entity or correlation ID…"
            />
            <Select
              label="Audit action"
              value={action}
              onChange={(v) => {
                setAction(v)
                setPage(1)
              }}
              options={[
                { value: '', label: 'All actions' },
                ...actions.map((v) => ({ value: v, label: v.replaceAll('_', ' ') })),
              ]}
            />
          </div>
          {query.error && <ErrorState error={query.error} retry={() => void query.refetch()} />}
          {query.isPending ? (
            <CyberSkeleton rows={8} />
          ) : (
            <>
              <div className="audit-records">
                {entries.slice((page - 1) * 12, page * 12).map((entry) => (
                  <article key={entry.id} className="audit-record">
                    <span className="audit-record-icon">
                      <ShieldCheck size={16} />
                    </span>
                    <div>
                      <div className="audit-record-top">
                        <h3>{entry.action.replaceAll('_', ' ')}</h3>
                        <time className="mono muted">
                          {formatDate(entry.timestamp)} · {formatTime(entry.timestamp)} UTC
                        </time>
                      </div>
                      <p>{entry.result}</p>
                      <div className="audit-record-meta">
                        <span>
                          Actor{' '}
                          <code title={entry.actorId}>
                            {entry.actorId.includes('demo-')
                              ? entry.actorId
                              : shortId(entry.actorId)}
                          </code>
                        </span>
                        <span>
                          Entity{' '}
                          <code title={entry.entityId}>
                            {entry.entityId.length > 10 ? shortId(entry.entityId) : entry.entityId}
                          </code>
                        </span>
                        <span>
                          Correlation{' '}
                          <code title={entry.correlationId}>{shortId(entry.correlationId)}</code>
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              {!entries.length && !query.error && (
                <EmptyState
                  title="No matching audit entries"
                  description="Try another action or search term. Only recorded operations are shown."
                />
              )}
              <Pagination page={page} pageSize={12} total={entries.length} setPage={setPage} />
            </>
          )}
        </Panel>
        <aside>
          <Panel title="Incident report" subtitle="Export the incident dataset using these filters">
            <div className="panel-body export-panel">
              <span className="report-icon">
                <ArrowDownToLine size={27} />
              </span>
              <h3>A report you can trace.</h3>
              <p>
                CSV includes incident identity, rule, score, severity, status, ownership and
                creation time.
              </p>
              <label className="form-field">
                <span>Severity</span>
                <Select
                  label="Export severity"
                  value={severity}
                  onChange={setSeverity}
                  options={[
                    { value: '', label: 'All severities' },
                    ...severities.map((v) => ({ value: v, label: v })),
                  ]}
                />
              </label>
              <label className="form-field">
                <span>Incident status</span>
                <Select
                  label="Export status"
                  value={status}
                  onChange={setStatus}
                  options={[
                    { value: '', label: 'All statuses' },
                    ...incidentStatuses.map((v) => ({ value: v, label: v.replaceAll('_', ' ') })),
                  ]}
                />
              </label>
              <Button
                variant="primary"
                disabled={exporter.isPending}
                onClick={() => exporter.mutate({ severity, status })}
              >
                <ArrowDownToLine size={15} />
                {exporter.isPending ? 'Preparing report…' : 'Export incident CSV'}
              </Button>
              <p className="fine-print">
                Demo exports escape formula-prefixed cells. Live exports must enforce permissions
                and neutralize formulas on the backend.
              </p>
            </div>
          </Panel>
          <div className="audit-principle">
            <Fingerprint size={21} />
            <strong>Decisions leave a record.</strong>
            <p>
              Audit entries carry the actor, action, entity, result, timestamp and correlation ID.
              Credentials are never included.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
