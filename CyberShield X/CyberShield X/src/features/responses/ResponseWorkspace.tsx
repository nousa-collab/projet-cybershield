import { useState } from 'react'
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router'
import type { Incident, ResponseAction, ResponseInput } from '../../types/domain'
import { useAction, useCollection, useData } from '../../hooks/useData'
import { demoEngine } from '../../mocks/engine'
import {
  Badge,
  Button,
  DetailItem,
  Modal,
  Select,
  StatusBadge,
} from '../../components/ui/Primitives'
import { shortId } from '../../utils/format'
import { ResponseExecutionFlow } from '../../components/animations/Motion'
import { isActive } from '../incidents/business'

export function ResponseCard({
  response,
  showIncident = false,
}: {
  response: ResponseAction
  showIncident?: boolean
}) {
  const { adapter, user, mode } = useData(),
    [confirmation, setConfirmation] = useState<'approve' | 'revert' | null>(null),
    [checked, setChecked] = useState(false)
  const inventory = useCollection('inventory')
  const account = inventory.data?.accounts.find((a) => a.id === response.targetId)
  const approve = useAction(
    () => adapter.approveResponse(response.id, user!),
    'Approval request recorded. Waiting for the authoritative execution result.',
  )
  const revert = useAction(
    () => adapter.revertResponse(response.id, user!),
    'Reversal request recorded. Waiting for confirmation of the previous state.',
  )
  const verify = useAction(async () => {
    if (mode !== 'demo') throw new Error('Operation verification endpoint is not defined.')
    demoEngine.verify(response.id, user!)
  }, 'Demo operation status recovered.')
  const pending = approve.isPending || revert.isPending
  const target = account?.name ?? response.targetId
  const isRevert = confirmation === 'revert'
  const submit = async () => {
    try {
      if (isRevert) await revert.mutateAsync(undefined)
      else await approve.mutateAsync(undefined)
      setConfirmation(null)
      setChecked(false)
    } catch {
      /* Error toast and authoritative refresh are handled by useAction. */
    }
  }
  return (
    <div className={`response-card response-${response.status.toLowerCase()}`}>
      <div className="response-card-heading">
        <span className="response-kind-icon">
          <ShieldCheck size={19} />
        </span>
        <div>
          <h3>
            {response.type === 'IP_BLOCK' ? 'Block fictional IP' : 'Suspend fictional account'}
          </h3>
          <span className="mono muted">ACT-{shortId(response.id)}</span>
        </div>
        <StatusBadge status={response.status} />
      </div>
      <ResponseExecutionFlow response={response} />
      <div className="response-target">
        <span>EXACT TARGET</span>
        <strong className="mono">{target}</strong>
        {account && <code>{response.targetId}</code>}
      </div>
      {response.result && (
        <p
          className={`response-result ${response.lastError && response.status !== 'ECHEC' ? 'result-warning' : `result-${response.status.toLowerCase()}`}`}
        >
          {response.lastError ? (
            <AlertTriangle size={15} />
          ) : ['REUSSIE', 'ANNULEE'].includes(response.status) ? (
            <CheckCircle2 size={15} />
          ) : (
            <Clock3 size={15} />
          )}
          {response.result}
        </p>
      )}
      {response.lastError && response.revertStatus === 'ECHEC' && (
        <p className="response-error" role="alert">
          <AlertTriangle size={14} />
          {response.lastError}
        </p>
      )}
      {['VALIDEE', 'EN_COURS'].includes(response.status) && (
        <p className="response-pending">
          <Clock3 size={14} />
          Execution is pending. No new successful protection is confirmed yet.
        </p>
      )}
      <div className="response-meta">
        <span>
          Operation <code>{shortId(response.operationId)}</code>
        </span>
        <span>{mode === 'demo' ? 'DEMO RESOURCE ADAPTER' : 'BACKEND → SOAP'}</span>
      </div>
      {response.revertOperationId && (
        <div className="response-revert-meta">
          <span>
            Reversal operation <code>{shortId(response.revertOperationId)}</code>
          </span>
          <StatusBadge status={response.revertStatus ?? 'EN_COURS'} />
        </div>
      )}
      <div className="response-actions">
        {showIncident && (
          <Link className="text-link" to={`/incidents/${response.incidentId}`}>
            Open incident
            <ArrowUpRight size={13} />
          </Link>
        )}
        {response.status === 'PROPOSEE' && (
          <Button
            variant="primary"
            disabled={pending}
            onClick={() => {
              setChecked(false)
              setConfirmation('approve')
            }}
          >
            Approve response
            <ShieldCheck size={14} />
          </Button>
        )}
        {response.status === 'REUSSIE' && (
          <Button
            disabled={pending}
            onClick={() => {
              setChecked(false)
              setConfirmation('revert')
            }}
          >
            <RotateCcw size={14} />
            Revert action
          </Button>
        )}
        {response.status === 'A_VERIFIER' && (
          <Button
            disabled={verify.isPending || mode !== 'demo'}
            onClick={() => verify.mutate(undefined)}
          >
            {mode === 'demo' ? 'Recover demo operation' : 'Verification contract required'}
          </Button>
        )}
      </div>
      <Modal
        open={!!confirmation}
        onClose={() => {
          if (!pending) setConfirmation(null)
        }}
        title={isRevert ? 'Confirm response reversal' : 'Confirm response approval'}
      >
        <div className="dialog-body">
          <Badge tone={mode === 'demo' ? 'amber' : 'accent'}>{mode.toUpperCase()} MODE</Badge>
          <p className="confirmation-intro">
            {isRevert
              ? 'Restore the fictional target to its state before this operation.'
              : 'Approve and request execution against the exact target below.'}
          </p>
          <div className="confirmation-details">
            <DetailItem label="Incident">
              <code>INC-{shortId(response.incidentId)}</code>
            </DetailItem>
            <DetailItem label="Response type">
              <code>{response.type}</code>
            </DetailItem>
            <DetailItem label="Target">
              <strong>{target}</strong>
              <code className="target-id">{response.targetId}</code>
            </DetailItem>
            <DetailItem label="Intended effect">
              {isRevert
                ? 'Restore the previous recorded state after version-conflict checks.'
                : response.type === 'IP_BLOCK'
                  ? 'Add this address to the fictional blocked-IP list.'
                  : 'Disable this monitored account in the fictional resource service.'}
            </DetailItem>
          </div>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            I reviewed this target and approve the intended effect.
          </label>
          <p className="fine-print">
            {mode === 'demo'
              ? 'This uses a fictional in-memory resource adapter. No SOAP call is made.'
              : 'The core backend executes through SOAP. Success requires an authoritative result.'}{' '}
            An unknown result must remain A_VERIFIER.
          </p>
          <div className="dialog-actions">
            <Button disabled={pending} onClick={() => setConfirmation(null)}>
              Cancel
            </Button>
            <Button
              variant={isRevert ? 'default' : 'primary'}
              disabled={!checked || pending}
              onClick={() => void submit()}
            >
              {pending ? 'Submitting…' : isRevert ? 'Request reversal' : 'Approve & execute'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
export function ResponseWorkspace({ incident }: { incident: Incident }) {
  const { adapter, user } = useData(),
    [type, setType] = useState<ResponseInput['type']>(
      incident.ruleId === 'R2' ? 'IP_BLOCK' : 'ACCOUNT_SUSPEND',
    )
  const propose = useAction(
    (input: ResponseInput) => adapter.proposeResponse(incident.id, input, user!),
    'Response proposed. Analyst approval is required before execution.',
  )
  const evidence = incident.evidence[0],
    targetId = type === 'IP_BLOCK' ? evidence?.sourceIp : evidence?.accountId
  const outstanding = incident.responses.some((r) => !['ECHEC', 'ANNULEE'].includes(r.status))
  return (
    <div className="response-workspace">
      {incident.responses.map((response) => (
        <ResponseCard key={response.id} response={response} />
      ))}
      {isActive(incident) && !outstanding && (
        <div className="response-proposal">
          <div>
            <h3>
              {incident.responses.length ? 'Propose another response' : 'Recommended response'}
            </h3>
            <p>
              {incident.ruleId === 'R2'
                ? 'Review blocking the source IP in the fictional resource service.'
                : 'Review suspending the affected fictional account.'}
            </p>
          </div>
          <Select
            label="Response type"
            value={type}
            onChange={(value) => setType(value as ResponseInput['type'])}
            options={[
              ...(evidence?.accountId
                ? [{ value: 'ACCOUNT_SUSPEND', label: 'ACCOUNT_SUSPEND' }]
                : []),
              { value: 'IP_BLOCK', label: 'IP_BLOCK' },
            ]}
          />
          <div className="response-target-preview">
            <span>Target</span>
            <code>{targetId ?? 'Unavailable'}</code>
          </div>
          <Button
            variant="primary"
            disabled={!targetId || propose.isPending}
            onClick={() => {
              if (targetId) propose.mutate({ type, targetId })
            }}
          >
            <ShieldCheck size={15} />
            {propose.isPending ? 'Proposing…' : 'Propose response'}
          </Button>
          <p className="fine-print">
            A proposal does not execute an action. Inspect the target and approve separately.
          </p>
        </div>
      )}
    </div>
  )
}
