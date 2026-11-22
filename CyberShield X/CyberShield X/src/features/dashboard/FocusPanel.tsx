import { ArrowUpRight, Fingerprint, FlaskConical, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import type { Incident, Inventory, ReplayInfo, Simulation } from '../../types/domain'
import { Badge, StatusBadge } from '../../components/ui/Primitives'
import { shortId } from '../../utils/format'
import { RiskGauge } from '../../components/animations/Motion'

export function FocusPanel({
  incidents,
  simulation,
  inventory,
  replay,
}: {
  incidents: Incident[]
  simulation?: Simulation
  inventory?: Inventory
  replay?: ReplayInfo | null
}) {
  const incident = [...incidents].sort((a, b) => b.score - a.score)[0]
  const account = inventory?.accounts.find((a) => a.id === incident?.evidence[0]?.accountId)
  return (
    <div className="focus-grid">
      <section
        className={`priority-focus ${incident?.severity === 'CRITICAL' ? 'priority-critical' : ''}`}
        aria-label="Highest priority incident"
      >
        <div className="focus-gauge">
          {incident ? (
            <RiskGauge score={incident.score} size={125} />
          ) : (
            <ShieldCheck size={42} strokeWidth={1.2} />
          )}
        </div>
        <div className="focus-content">
          <span className="eyebrow">
            <Fingerprint size={12} />
            PRIORITY FOCUS
          </span>
          <h2>{incident?.ruleSnapshot.name ?? 'No active incidents in this scope'}</h2>
          <p>
            {incident
              ? `${incident.evidence[0]?.sourceIp ?? ''}${account ? ` → ${account.name}` : ''}`
              : 'Recorded signals will appear here when a detection rule is matched.'}
          </p>
          <div className="focus-meta">
            {incident && (
              <>
                <Badge tone={incident.severity.toLowerCase()}>{incident.severity}</Badge>
                <span>{incident.evidence.length} evidence records</span>
                <span>
                  {incident.ruleId} v{incident.ruleVersion}
                </span>
              </>
            )}
          </div>
          {incident && (
            <Link className="text-link" to={`/incidents/${incident.id}`}>
              Open investigation
              <ArrowUpRight size={13} />
            </Link>
          )}
        </div>
      </section>
      <section className="simulation-focus" aria-label="Simulation command monitor">
        <div className="simulation-focus-top">
          <span className="eyebrow">
            <FlaskConical size={12} />
            SIMULATION MONITOR
          </span>
          {simulation &&
            (replay?.paused ? (
              <Badge tone="amber">REPLAY PAUSED</Badge>
            ) : (
              <StatusBadge status={simulation.status} />
            ))}
        </div>
        <h2>
          {simulation
            ? `${simulation.scenario} · Seed ${simulation.seed}`
            : 'Ready for your next scenario'}
        </h2>
        <p>
          {simulation
            ? `SIM-${shortId(simulation.id)} · ${simulation.eventCount} received events`
            : 'Launch a reproducible scenario and watch its recorded signals.'}
        </p>
        {simulation && (
          <div className="progress-track">
            <div
              style={{
                width: `${Math.min(100, ((simulation.elapsedSeconds ?? 0) / simulation.duration) * 100)}%`,
              }}
            />
          </div>
        )}
        <Link to="/simulations" className="text-link">
          {simulation ? 'Open execution controls' : 'Open simulation lab'}
          <ArrowUpRight size={13} />
        </Link>
      </section>
    </div>
  )
}
