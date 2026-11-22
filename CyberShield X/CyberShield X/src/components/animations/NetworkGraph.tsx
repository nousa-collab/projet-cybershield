import { useId, useMemo, useState } from 'react'
import {
  ArrowUpRight,
  Crosshair,
  Database,
  Network,
  Server,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { Link } from 'react-router'
import type { Incident, Inventory, SecurityEvent } from '../../types/domain'
import { Badge, DetailItem, Modal } from '../ui/Primitives'
import { shortId } from '../../utils/format'
import { useSession } from '../../stores/session'
import { isActive } from '../../features/incidents/business'

type Node = {
  id: string
  label: string
  sub: string
  x: number
  y: number
  kind: 'source' | 'account' | 'asset'
  count: number
  tone: string
}
export function NetworkGraph({
  events,
  incidents,
  inventory,
}: {
  events: SecurityEvent[]
  incidents: Incident[]
  inventory?: Inventory
}) {
  const [selected, setSelected] = useState<Node | null>(null),
    patternId = useId(),
    mode = useSession((s) => s.mode)
  const nodes = useMemo(() => {
    const result: Node[] = []
    const evidence = new Set(
      incidents.filter(isActive).flatMap((i) => i.evidence.map((e) => e.eventId)),
    )
    for (const [key, kind] of [
      ['sourceIp', 'source'],
      ['accountId', 'account'],
      ['assetId', 'asset'],
    ] as const) {
      const counts = new Map<string, number>()
      for (const e of events) if (e[key]) counts.set(e[key]!, (counts.get(e[key]!) ?? 0) + 1)
      const detectedAt = new Map<string, string>()
      for (const incident of incidents.filter(isActive))
        for (const event of incident.evidence) {
          const id = event[key]
          if (id && (detectedAt.get(id) ?? '') < incident.createdAt)
            detectedAt.set(id, incident.createdAt)
        }
      const sorted = [...counts]
        .sort(
          (a, b) =>
            (detectedAt.get(b[0]) ?? '').localeCompare(detectedAt.get(a[0]) ?? '') || b[1] - a[1],
        )
        .slice(0, 3)
      sorted.forEach(([id, count], index) => {
        const account = inventory?.accounts.find((a) => a.id === id),
          asset = inventory?.assets.find((a) => a.id === id)
        const blocked =
          kind === 'source'
            ? inventory?.blockedIps.includes(id)
            : kind === 'account'
              ? account?.enabled === false
              : false
        const detected = events.some((e) => e[key] === id && evidence.has(e.eventId)),
          signal = events.some((e) => e[key] === id && e.type !== 'REQUEST')
        const position =
          kind === 'source'
            ? { x: 130, y: 90 + index * 140 }
            : kind === 'asset'
              ? { x: 790, y: 90 + index * 140 }
              : [
                  { x: 460, y: 65 },
                  { x: 330, y: 390 },
                  { x: 590, y: 390 },
                ][index]!
        result.push({
          id: `${kind}:${id}`,
          label: account?.name ?? asset?.name ?? (kind === 'source' ? id : shortId(id)),
          sub:
            kind === 'source'
              ? 'SOURCE IP'
              : kind === 'account'
                ? account?.privileged
                  ? 'PRIVILEGED ACCOUNT'
                  : 'MONITORED ACCOUNT'
                : asset?.sensitive
                  ? 'SENSITIVE RESOURCE'
                  : 'PROTECTED RESOURCE',
          ...position,
          kind,
          count,
          tone: blocked ? 'green' : detected ? 'red' : signal ? 'amber' : 'accent',
        })
      })
    }
    return result
  }, [events, incidents, inventory])
  const related = selected
    ? events.filter(
        (e) =>
          selected.id === `source:${e.sourceIp}` ||
          selected.id === `account:${e.accountId}` ||
          selected.id === `asset:${e.assetId}`,
      )
    : []
  const evidenceIds = new Set(related.map((e) => e.eventId)),
    relatedIncidents = incidents.filter((i) => i.evidence.some((e) => evidenceIds.has(e.eventId)))
  return (
    <div className="network-visualization">
      <div className="network-toolbar">
        <span>
          <span className="status-dot" />
          SOC OBSERVATION GRAPH
        </span>
        <Badge tone="muted">
          {mode === 'demo' ? 'FICTIONAL ENVIRONMENT' : 'RECORDED RELATIONSHIPS'}
        </Badge>
      </div>
      {nodes.length ? (
        <svg
          viewBox="0 0 920 460"
          className="network-svg"
          role="group"
          aria-label="Interactive graph of recorded event sources, accounts and resources around the SOC"
        >
          <defs>
            <pattern id={patternId} width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r=".7" fill="var(--muted)" opacity=".16" />
            </pattern>
            <radialGradient id={`${patternId}-glow`}>
              <stop stopColor="var(--primary)" stopOpacity=".14" />
              <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="920" height="460" fill={`url(#${patternId})`} />
          <circle cx="460" cy="230" r="185" fill={`url(#${patternId}-glow)`} />
          <circle className="soc-orbit" cx="460" cy="230" r="105" />
          <circle className="soc-orbit" cx="460" cy="230" r="165" />
          {nodes.map((node, index) => {
            const d = `M ${node.x} ${node.y} Q ${(node.x + 460) / 2 + (index % 2 ? 25 : -25)} ${(node.y + 230) / 2} 460 230`
            return (
              <g key={node.id}>
                <path d={d} fill="none" className={`graph-edge edge-${node.tone}`} />
                <path
                  d={d}
                  fill="none"
                  className={`graph-edge-tracer edge-${node.tone}`}
                  style={{ animationDelay: `${index * -1.3}s` }}
                />
              </g>
            )
          })}
          <g className="soc-central" transform="translate(460,230)">
            <circle r="52" className="soc-halo" />
            <circle r="41" />
            <ShieldCheck x={-17} y={-24} width={34} height={34} />
            <text y="27" textAnchor="middle">
              SOC CORE
            </text>
            <text y="68" textAnchor="middle" className="graph-central-caption">
              {events.length} RECORDED EVENTS
            </text>
          </g>
          {nodes.map((node) => (
            <g
              key={node.id}
              transform={`translate(${node.x},${node.y})`}
              role="button"
              tabIndex={0}
              aria-label={`Inspect ${node.label}, ${node.count} events`}
              onClick={() => setSelected(node)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  setSelected(node)
                }
              }}
              className={`graph-node node-${node.tone}`}
            >
              <title>
                {node.label} · {node.count} recorded events ·{' '}
                {node.tone === 'red'
                  ? 'Active incident evidence'
                  : node.tone === 'green'
                    ? 'Confirmed protection state'
                    : 'Recorded activity'}
              </title>
              <circle r="29" className="graph-halo" />
              <rect x="-21" y="-21" width="42" height="42" rx="12" className="graph-node-box" />
              {node.kind === 'source' ? (
                <Network x={-9} y={-9} width={18} height={18} />
              ) : node.kind === 'account' ? (
                <UserRound x={-9} y={-9} width={18} height={18} />
              ) : (
                <Server x={-9} y={-9} width={18} height={18} />
              )}
              <rect x="-90" y="30" width="180" height="36" rx="5" fill="var(--panel)" />
              <text y="44" textAnchor="middle" className="graph-node-label">
                {node.label}
              </text>
              <text y="58" textAnchor="middle" className="graph-node-sub">
                {node.sub} · {node.count}
              </text>
            </g>
          ))}
        </svg>
      ) : (
        <div className="network-empty">
          <Database size={30} />
          <span>Recorded event relationships will appear here.</span>
        </div>
      )}
      <div className="network-legend">
        <span>
          <i className="legend-accent" />
          Recorded activity
        </span>
        <span>
          <i className="legend-red" />
          Active incident
        </span>
        <span>
          <i className="legend-amber" />
          Auth / access signal
        </span>
        <span>
          <i className="legend-green" />
          Confirmed protection
        </span>
        <span className="network-hint">
          <Crosshair size={12} />
          Inspect a node
        </span>
      </div>
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.label ?? 'Network node'}
      >
        <div className="dialog-body">
          <Badge tone="accent">RECORDED RELATIONSHIPS</Badge>
          <div className="detail-grid">
            <DetailItem label="Node type">{selected?.kind}</DetailItem>
            <DetailItem label="Recorded events">{related.length}</DetailItem>
          </div>
          <h3>Related incidents</h3>
          {relatedIncidents.length ? (
            relatedIncidents.map((i) => (
              <Link
                key={i.id}
                className="node-incident-link"
                to={`/incidents/${i.id}`}
                onClick={() => setSelected(null)}
              >
                {i.ruleId} · {i.severity} · #{shortId(i.id)}
                <ArrowUpRight size={16} />
              </Link>
            ))
          ) : (
            <p className="muted">No rule-based incident is associated with these events.</p>
          )}
          <p className="fine-print">
            The SOC observes these application records. Links show an association with the SOC, not
            packet routes, physical connections or geography. At most three nodes per type are
            shown.
          </p>
        </div>
      </Modal>
    </div>
  )
}
