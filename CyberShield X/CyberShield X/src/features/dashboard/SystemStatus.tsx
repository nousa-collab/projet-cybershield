import { Link } from 'react-router'
import { ArrowUpRight, Braces, Cable, Database, Radio, Server } from 'lucide-react'
import { useCollection, useData } from '../../hooks/useData'
import { useUI } from '../../stores/ui'
import { Panel, ErrorState } from '../../components/ui/Primitives'
import { CyberSkeleton, ServiceHealthIndicator } from '../../components/animations/Motion'
import type { ServiceHealth } from '../../types/domain'

export function SystemStatus() {
  const health = useCollection('health'),
    { mode } = useData(),
    connection = useUI((s) => s.connection)
  const ws: ServiceHealth = {
    id: 'websocket',
    name: 'WebSocket',
    protocol: '/ws · browser session',
    status:
      mode === 'demo'
        ? 'unknown'
        : connection === 'connected'
          ? 'healthy'
          : ['connecting', 'reconnecting'].includes(connection)
            ? 'degraded'
            : 'unknown',
    detail:
      mode === 'demo'
        ? 'Demo uses in-memory notifications, not a WebSocket connection.'
        : connection === 'connected'
          ? 'Browser WebSocket connection is open.'
          : 'No confirmed WebSocket availability.',
  }
  const names: Record<string, string> = {
    rest: 'REST Core',
    soap: 'SOAP Resource Service',
    grpc: 'gRPC Event Ingestion',
    database: 'Database',
  }
  const icons: Record<string, typeof Server> = {
    rest: Braces,
    soap: Server,
    grpc: Cable,
    database: Database,
    websocket: Radio,
  }
  return (
    <Panel
      className="system-status-panel"
      title="System Status"
      subtitle="Availability requires an explicit measurement"
      action={
        <Link to="/health" aria-label="View system health" className="text-link">
          <ArrowUpRight size={16} />
        </Link>
      }
    >
      {health.error && <ErrorState error={health.error} retry={() => void health.refetch()} />}
      {health.isPending ? (
        <CyberSkeleton rows={5} />
      ) : (
        <div className="service-list">
          {[...(health.data ?? []), ws].map((service) => {
            const Icon = icons[service.id] ?? Server
            return (
              <div key={service.id} title={service.detail}>
                <span className="service-mini-icon">
                  <Icon size={15} />
                </span>
                <span>
                  {names[service.id] ?? service.name}
                  <small>{service.protocol}</small>
                </span>
                <ServiceHealthIndicator service={service} />
              </div>
            )
          })}
        </div>
      )}
      <div className="service-note">
        {mode === 'demo'
          ? 'Demo adapters are active. Live service health is unknown.'
          : 'Only the browser socket connection is observed locally. Other service health requires backend contracts.'}
      </div>
    </Panel>
  )
}
