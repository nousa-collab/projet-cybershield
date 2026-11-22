import { useState } from 'react'
import { Cable, FlaskConical, RefreshCw, ServerCog, ShieldCheck } from 'lucide-react'
import { useCollection, useData } from '../../hooks/useData'
import { demoEngine } from '../../mocks/engine'
import { useUI } from '../../stores/ui'
import { Badge, Button, ErrorState, PageHeader, Panel } from '../../components/ui/Primitives'
import {
  ConnectionStatus,
  CyberSkeleton,
  ServiceHealthIndicator,
} from '../../components/animations/Motion'

export default function HealthPage() {
  const query = useCollection('health'),
    { mode } = useData(),
    connection = useUI((s) => s.connection),
    [context, setContext] = useState(demoEngine.contextAvailable)
  return (
    <div>
      <PageHeader
        title="System health"
        description="Service state, uncertainty and recovery — visible in one place."
        actions={
          <Button disabled={query.isFetching} onClick={() => void query.refetch()}>
            <RefreshCw size={14} />
            {query.isFetching ? 'Refreshing…' : 'Refresh availability'}
          </Button>
        }
      />
      <div className="notice">
        <ServerCog size={17} />
        <span>
          Browser connectivity establishes only the browser connection. Backend REST, SOAP, gRPC and
          database health require explicit backend health results.
        </span>
      </div>
      {query.error && <ErrorState error={query.error} retry={() => void query.refetch()} />}
      {query.isPending ? (
        <CyberSkeleton />
      ) : (
        <div className="health-grid">
          {query.data?.map((service) => (
            <Panel key={service.id}>
              <div className="panel-body">
                <div className="health-card-top">
                  <span className="health-icon">
                    <ServerCog size={22} />
                  </span>
                  <ServiceHealthIndicator service={service} />
                </div>
                <h2>{service.name}</h2>
                <Badge tone="muted">{service.protocol}</Badge>
                <p>{service.detail}</p>
                <div className="health-card-bottom">
                  <span>Last confirmed measurement</span>
                  <strong>Not supplied</strong>
                </div>
              </div>
            </Panel>
          ))}
          <Panel>
            <div className="panel-body">
              <div className="health-card-top">
                <span className="health-icon">
                  <Cable size={22} />
                </span>
                <Badge tone={connection === 'connected' ? 'green' : 'muted'}>
                  {connection === 'connected'
                    ? 'Connected'
                    : connection === 'demo'
                      ? 'Demo adapter'
                      : connection}
                </Badge>
              </div>
              <h2>Browser notification channel</h2>
              <ConnectionStatus />
              <p>
                {mode === 'demo'
                  ? 'Local demo updates invalidate REST-shaped queries. No WebSocket connection is made.'
                  : 'The WebSocket handshake and notification envelope need a verified contract before connection is enabled.'}
              </p>
              <div className="health-card-bottom">
                <span>Recovery behavior</span>
                <strong>Reconnect → refetch REST</strong>
              </div>
            </div>
          </Panel>
        </div>
      )}
      {mode === 'demo' && (
        <Panel
          className="section-margin"
          title={
            <>
              <FlaskConical size={17} />
              Controlled context recovery
            </>
          }
          subtitle="A local demonstration control, not a command to any actual service"
        >
          <div className="panel-body context-control">
            <div>
              <h3>
                {context ? 'Demo resource context available' : 'Demo resource context unavailable'}
              </h3>
              <p>
                Restore context to recalculate incomplete incident scores. An unavailable initial
                context keeps new simulations in preparation; a later outage does not stop a running
                replay.
              </p>
              <Badge tone="amber">LIVE SERVICE HEALTH REMAINS UNKNOWN</Badge>
            </div>
            <Button
              onClick={() => {
                demoEngine.setContext(!context)
                setContext(!context)
                void query.refetch()
                useUI
                  .getState()
                  .toast(
                    context
                      ? 'Demo context outage enabled.'
                      : 'Demo context restored; incomplete scores recalculated.',
                  )
              }}
            >
              <RefreshCw size={14} />
              {context ? 'Simulate context outage' : 'Restore demo context'}
            </Button>
          </div>
        </Panel>
      )}
      <Panel
        className="section-margin"
        title={
          <>
            <ShieldCheck size={17} />
            Recovery semantics
          </>
        }
      >
        <div className="principles-grid">
          <div>
            <h3>Notifications reconnect</h3>
            <p>
              Exponential backoff is capped at 30 seconds. Reconnection triggers an authoritative
              REST refresh.
            </p>
          </div>
          <div>
            <h3>Unknown response result</h3>
            <p>
              A_VERIFIER requires operation verification using the original operationId. It blocks
              incident closure.
            </p>
          </div>
          <div>
            <h3>Retry with context</h3>
            <p>
              Errors remain visible and include correlation IDs when supplied. Mutations are never
              automatically retried.
            </p>
          </div>
        </div>
      </Panel>
    </div>
  )
}
