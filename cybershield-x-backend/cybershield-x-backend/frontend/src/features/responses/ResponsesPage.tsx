import { Link } from 'react-router'
import { ArrowUpRight, FlaskConical, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useCollection, useData } from '../../hooks/useData'
import { demoEngine } from '../../mocks/engine'
import type { DemoOutcome } from '../../types/domain'
import {
  Badge,
  EmptyState,
  ErrorState,
  PageHeader,
  Panel,
  Select,
} from '../../components/ui/Primitives'
import { CyberSkeleton } from '../../components/animations/Motion'
import { ResponseCard } from './ResponseWorkspace'

export default function ResponsesPage() {
  const query = useCollection('responses'),
    { mode } = useData(),
    [filter, setFilter] = useState(''),
    [outcome, setOutcome] = useState(demoEngine.outcome)
  const responses = query.data?.filter((r) => !filter || r.status === filter) ?? []
  return (
    <div>
      <PageHeader
        title="Response center"
        description="Every action is proposed, reviewed and confirmed. Nothing executes silently."
        actions={
          <Badge tone="accent">
            <ShieldCheck size={13} />
            ANALYST APPROVAL REQUIRED
          </Badge>
        }
      />
      {mode === 'demo' && (
        <div className="demo-control-bar">
          <FlaskConical size={19} />
          <div>
            <strong>Controlled demo outcomes</strong>
            <p>
              Applies to the next approval or reversal. Existing recorded results stay unchanged.
            </p>
          </div>
          <Select
            label="Demo response outcome"
            value={outcome}
            onChange={(value) => {
              const next = value as DemoOutcome
              demoEngine.outcome = next
              setOutcome(next)
            }}
            options={[
              { value: 'success', label: 'Confirmed success' },
              { value: 'failure', label: 'SOAP service failure' },
              { value: 'unknown', label: 'Lost result · A_VERIFIER' },
              { value: 'conflict', label: 'Target version conflict' },
            ]}
          />
        </div>
      )}
      <Panel
        title="Response actions"
        subtitle="Operation identifiers link each action to its incident and audit trail"
        action={
          <Select
            label="Response status filter"
            value={filter}
            onChange={setFilter}
            options={[
              { value: '', label: 'All response states' },
              ...[
                'PROPOSEE',
                'VALIDEE',
                'EN_COURS',
                'REUSSIE',
                'ECHEC',
                'A_VERIFIER',
                'ANNULEE',
              ].map((v) => ({ value: v, label: v })),
            ]}
          />
        }
      >
        {query.error && <ErrorState error={query.error} retry={() => void query.refetch()} />}
        {query.isPending ? (
          <CyberSkeleton />
        ) : responses.length ? (
          <div className="response-card-grid">
            {responses.map((r) => (
              <ResponseCard key={r.id} response={r} showIncident />
            ))}
          </div>
        ) : (
          !query.error && (
            <EmptyState
              title="No response actions yet"
              description="Open an incident, inspect its evidence and propose a targeted response. A separate approval is required to execute."
              action={
                <Link to="/incidents" className="button button-primary">
                  Investigate incidents
                  <ArrowUpRight size={15} />
                </Link>
              }
            />
          )
        )}
      </Panel>
      <p className="page-footnote">
        A_VERIFIER blocks incident closure. In live mode, the backend must verify the existing
        operationId before any retry.
      </p>
    </div>
  )
}
