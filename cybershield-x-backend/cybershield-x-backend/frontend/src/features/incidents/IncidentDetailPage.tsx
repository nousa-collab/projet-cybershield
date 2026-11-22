import { useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  FileSearch,
  Fingerprint,
  LockKeyhole,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { useAction, useCollection, useData, useIncident } from '../../hooks/useData'
import type { IncidentPatch, IncidentStatus, SecurityEvent } from '../../types/domain'
import {
  Badge,
  Button,
  DetailItem,
  EmptyState,
  ErrorState,
  Modal,
  PageHeader,
  Pagination,
  Panel,
  Select,
  SeverityBadge,
  StatusBadge,
} from '../../components/ui/Primitives'
import { formatDate, formatTime, shortId } from '../../utils/format'
import {
  CyberSkeleton,
  IncidentAlert,
  RiskGauge,
  TimelineReveal,
} from '../../components/animations/Motion'
import { EventDetails } from '../events/EventDetails'
import { ResponseWorkspace } from '../responses/ResponseWorkspace'
import { isActive } from './business'

export default function IncidentDetailPage() {
  const { id = '' } = useParams(),
    query = useIncident(id),
    inventory = useCollection('inventory'),
    { adapter, user, mode } = useData()
  const [selected, setSelected] = useState<SecurityEvent | null>(null),
    [page, setPage] = useState(1),
    [closeOpen, setCloseOpen] = useState(false),
    [closingStatus, setClosingStatus] = useState<IncidentStatus>('RESOLU'),
    [comment, setComment] = useState(''),
    [commentError, setCommentError] = useState('')
  const patch = useAction(
    (data: IncidentPatch) => adapter.patchIncident(id, data, user!),
    'Incident updated and recorded in the audit trail.',
  )
  if (query.isPending)
    return (
      <>
        <PageHeader
          title="Opening investigation"
          description="Loading authoritative evidence and recorded actions."
        />
        <CyberSkeleton rows={8} />
      </>
    )
  if (query.error) return <ErrorState error={query.error} retry={() => void query.refetch()} />
  const incident = query.data
  if (!incident)
    return <EmptyState title="Incident unavailable" description="This record could not be found." />
  const rule = incident.ruleSnapshot,
    event = incident.evidence[0]
  const account = inventory.data?.accounts.find((a) => a.id === event?.accountId),
    asset = inventory.data?.assets.find((a) => a.id === event?.assetId)
  const blocking = incident.responses.some((r) => ['EN_COURS', 'A_VERIFIER'].includes(r.status))
  const evidence = incident.evidence.slice((page - 1) * 10, page * 10)
  const close = async () => {
    if (!comment.trim()) {
      setCommentError('A closing comment is required.')
      return
    }
    try {
      await patch.mutateAsync({ status: closingStatus, comment: comment.trim() })
      setCloseOpen(false)
    } catch {
      /* Keep the decision dialog open for correction. */
    }
  }
  return (
    <div className="investigation-page">
      <Link className="back-link" to="/incidents">
        <ArrowLeft size={14} />
        Incident workspace<span>/</span>
        <span className="mono">INC-{shortId(id)}</span>
      </Link>
      <PageHeader
        eyebrow={`FORENSIC INVESTIGATION / ${incident.ruleId} · RULE V${incident.ruleVersion}`}
        title={rule.name}
        description={`Detected ${formatDate(incident.createdAt)} at ${formatTime(incident.createdAt)} UTC · Simulation ${shortId(incident.simulationId)}`}
        actions={
          <>
            <StatusBadge status={incident.status} />
            <SeverityBadge severity={incident.severity} />
          </>
        }
      />
      <IncidentAlert title="Rule-based suspicion — review the evidence">
        This incident was created by {rule.id}. A matched threshold is a signal for investigation;
        it does not prove an attack.
      </IncidentAlert>
      <div className="investigation-grid">
        <div className="investigation-main">
          <Panel
            title={
              <>
                <Fingerprint size={17} />
                Detection & affected entities
              </>
            }
            action={
              <Badge tone="accent">
                {rule.id} · v{incident.ruleVersion}
              </Badge>
            }
          >
            <div className="panel-body">
              <div className="rule-explanation">
                <span className={`incident-rule-mark rule-${rule.id}`}>{rule.id}</span>
                <div>
                  <h3>
                    {rule.threshold} {rule.eventType} events within {rule.windowSeconds} seconds
                  </h3>
                  <p>
                    {rule.id === 'R1'
                      ? 'Grouped by the same account and source IP.'
                      : rule.id === 'R2'
                        ? 'Grouped by the same source IP and resource.'
                        : 'Grouped by the same account and sensitive resource.'}{' '}
                    The window uses t − duration &lt; receivedAt ≤ t.
                  </p>
                </div>
              </div>
              <div className="entity-grid">
                <DetailItem label="Source address">
                  <span className="entity-value mono">{event?.sourceIp ?? 'Unavailable'}</span>
                  <Badge tone="muted">FICTIONAL IP</Badge>
                </DetailItem>
                <DetailItem label="Monitored account">
                  <span className="entity-value">
                    {account?.name ?? event?.accountId ?? 'Not associated'}
                  </span>
                  {account && (
                    <Badge tone={account.enabled ? 'muted' : 'green'}>
                      {account.enabled
                        ? account.privileged
                          ? 'Privileged account'
                          : 'Standard account'
                        : 'Confirmed suspended'}
                    </Badge>
                  )}
                </DetailItem>
                <DetailItem label="Protected resource">
                  <span className="entity-value">
                    {asset?.name ?? event?.assetId ?? 'Unavailable'}
                  </span>
                  <code className="muted">{asset?.resource ?? 'No inventory contract'}</code>
                </DetailItem>
                <DetailItem label="Recorded evidence">
                  <span className="entity-value">{incident.evidence.length} events</span>
                  <span className="muted small">Unique event identifiers</span>
                </DetailItem>
              </div>
            </div>
          </Panel>
          <Panel
            className="section-margin"
            title={
              <>
                <FileSearch size={17} />
                Event evidence
              </>
            }
            subtitle="Inspect the original payload behind every signal"
            action={<Badge tone="muted">{incident.evidence.length} RECORDS</Badge>}
          >
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>EVENT ID</th>
                    <th>TYPE</th>
                    <th>SOURCE IP</th>
                    <th>RECEIVED (UTC)</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {evidence.map((e) => (
                    <tr key={e.eventId}>
                      <td className="mono">EVT-{shortId(e.eventId)}</td>
                      <td>
                        <span className="event-type-label">
                          <i className={`event-type-dot type-${e.type}`} />
                          {e.type}
                        </span>
                      </td>
                      <td className="mono">{e.sourceIp}</td>
                      <td className="mono muted">{formatTime(e.receivedAt)}</td>
                      <td>
                        <Button
                          variant="ghost"
                          aria-label={`Inspect evidence ${shortId(e.eventId)}`}
                          onClick={() => setSelected(e)}
                        >
                          <ArrowUpRight size={15} />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              pageSize={10}
              total={incident.evidence.length}
              setPage={setPage}
            />
          </Panel>
          <Panel
            className="section-margin"
            title={
              <>
                <ShieldCheck size={17} />
                Coordinated response
              </>
            }
            subtitle="Propose first. Approve explicitly. Confirm the recorded result."
            action={
              <Badge tone={mode === 'demo' ? 'amber' : 'accent'}>{mode.toUpperCase()} MODE</Badge>
            }
          >
            <div className="panel-body">
              <ResponseWorkspace incident={incident} />
            </div>
          </Panel>
          <Panel
            className="section-margin"
            title={
              <>
                <MessageSquare size={17} />
                Investigation timeline
              </>
            }
            subtitle="Only steps supported by recorded audit entries are displayed"
          >
            <div className="panel-body">
              <TimelineReveal entries={incident.timeline} />
            </div>
          </Panel>
        </div>
        <aside className="investigation-aside">
          <Panel title="Risk assessment" action={<LockKeyhole size={15} className="muted" />}>
            <div className="risk-assessment">
              <RiskGauge score={incident.score} />
              <SeverityBadge severity={incident.severity} />
              <span className="muted small">Analyst priority · not attack probability</span>
              <div className="risk-breakdown">
                <div>
                  <span>{rule.id} base score</span>
                  <strong className="mono">{incident.baseScore}</strong>
                </div>
                {incident.bonuses.map((b) => (
                  <div key={b.label}>
                    <span>{b.label}</span>
                    <strong className="mono">
                      {b.evaluated ? `+${b.points}` : 'Not evaluated'}
                    </strong>
                  </div>
                ))}
                <div className="risk-total">
                  <span>Final score (capped at 100)</span>
                  <strong className="mono">{incident.score}</strong>
                </div>
              </div>
              <Badge tone={incident.contextStatus === 'COMPLETE' ? 'green' : 'high'}>
                {incident.contextStatus === 'COMPLETE'
                  ? 'SOAP CONTEXT COMPLETE'
                  : 'CONTEXTE INCOMPLET'}
              </Badge>
              {incident.contextStatus === 'INCOMPLETE' && (
                <p className="fine-print">
                  Only the rule base score is confirmed. Context bonuses remain unevaluated until
                  recovery.
                </p>
              )}
              <p className="fine-print">
                Rule v{incident.ruleVersion} · score and evidence retained with this simulation.
              </p>
            </div>
          </Panel>
          <Panel className="section-margin" title="Analyst ownership">
            <div className="panel-body">
              <div className="ownership-row">
                <span className="ownership-avatar">
                  <UserRound size={23} />
                </span>
                <div>
                  <strong>
                    {incident.assignedTo === user?.id
                      ? user.login
                      : incident.assignedTo
                        ? `Analyst ${shortId(incident.assignedTo)}`
                        : 'Unassigned'}
                  </strong>
                  <span className="muted small">Accountable incident review</span>
                </div>
              </div>
              {isActive(incident) && (
                <div className="ownership-actions">
                  {incident.assignedTo !== user?.id && (
                    <Button
                      disabled={patch.isPending}
                      onClick={() => patch.mutate({ assignedTo: user!.id })}
                    >
                      Assign to me
                      <UserRound size={13} />
                    </Button>
                  )}
                  {incident.status === 'NOUVEAU' && (
                    <Button
                      variant="primary"
                      disabled={patch.isPending}
                      onClick={() =>
                        patch.mutate({
                          status: 'EN_ANALYSE',
                          assignedTo: incident.assignedTo ?? user!.id,
                        })
                      }
                    >
                      Start analysis
                      <ArrowUpRight size={14} />
                    </Button>
                  )}
                  {incident.status === 'EN_ANALYSE' && (
                    <>
                      <Button
                        variant="primary"
                        disabled={blocking || patch.isPending}
                        onClick={() => {
                          setComment('')
                          setCommentError('')
                          setCloseOpen(true)
                        }}
                      >
                        <CheckCircle2 size={14} />
                        Close investigation
                      </Button>
                      {blocking && (
                        <p className="closure-blocked">
                          <ShieldAlert size={13} />
                          Closure is blocked by an executing or A_VERIFIER response.
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </Panel>
          <Panel className="section-margin" title="Case identifiers">
            <div className="panel-body case-identifiers">
              <DetailItem label="Incident">
                <code>{incident.id}</code>
              </DetailItem>
              <DetailItem label="Simulation">
                <Link
                  to={`/events?simulationId=${incident.simulationId}`}
                  className="text-link mono"
                >
                  {shortId(incident.simulationId)}
                  <ArrowUpRight size={12} />
                </Link>
              </DetailItem>
              <DetailItem label="Grouping key">
                <code>{incident.groupingKey}</code>
              </DetailItem>
              <DetailItem label="Last recorded update">
                <span className="mono">{formatTime(incident.updatedAt)} UTC</span>
              </DetailItem>
            </div>
          </Panel>
        </aside>
      </div>
      <EventDetails event={selected} inventory={inventory.data} onClose={() => setSelected(null)} />
      <Modal
        open={closeOpen}
        onClose={() => {
          if (!patch.isPending) setCloseOpen(false)
        }}
        title="Close investigation"
      >
        <div className="dialog-body">
          <p>
            Record your decision and explain the outcome. Resolving an incident does not
            independently confirm a protection action.
          </p>
          <label className="form-field">
            <span>Decision</span>
            <Select
              label="Closing decision"
              value={closingStatus}
              onChange={(v) => setClosingStatus(v as IncidentStatus)}
              options={[
                { value: 'RESOLU', label: 'Resolved — investigation complete' },
                { value: 'FAUX_POSITIF', label: 'False positive' },
              ]}
            />
          </label>
          <label className="form-field">
            <span>Required closing comment</span>
            <textarea
              aria-label="Closing comment"
              rows={4}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value)
                setCommentError('')
              }}
              placeholder="Explain the evidence reviewed, action outcome and final decision…"
              aria-invalid={!!commentError}
            />
            {commentError && (
              <small role="alert" className="field-error">
                {commentError}
              </small>
            )}
          </label>
          <div className="dialog-actions">
            <Button disabled={patch.isPending} onClick={() => setCloseOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={blocking || patch.isPending}
              onClick={() => void close()}
            >
              {patch.isPending ? 'Saving decision…' : 'Confirm closure'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
