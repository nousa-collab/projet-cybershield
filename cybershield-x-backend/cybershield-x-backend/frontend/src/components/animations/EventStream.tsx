import { useMotionPreference } from '../../hooks/useMotionPreference'
import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight, Pause, Play } from 'lucide-react'
import { Link } from 'react-router'
import type { Incident, Inventory, SecurityEvent } from '../../types/domain'
import { Badge, Button } from '../ui/Primitives'
import { formatTime } from '../../utils/format'
import { eventSeverityMap } from '../../features/network/relationships'

export function EventStream({
  events,
  onInspect,
  incidents = [],
  inventory,
}: {
  events: SecurityEvent[]
  onInspect?: (event: SecurityEvent) => void
  incidents?: Incident[]
  inventory?: Inventory
}) {
  const reduce = useMotionPreference()
  const [paused, setPaused] = useState(false),
    [frozen, setFrozen] = useState<SecurityEvent[]>([]),
    [filter, setFilter] = useState('ALL')
  const displayed = (paused ? frozen : events)
    .filter((e) => filter === 'ALL' || e.type === filter)
    .slice(0, 40)
  const severity = eventSeverityMap(incidents)
  return (
    <div className="event-stream terminal-stream">
      <div className="stream-controls">
        <div className="stream-tabs">
          {['ALL', 'AUTH_FAILURE', 'REQUEST', 'ACCESS_DENIED'].map((type) => (
            <button
              key={type}
              className={filter === type ? 'active' : ''}
              onClick={() => setFilter(type)}
            >
              {type === 'ALL'
                ? 'All events'
                : type === 'AUTH_FAILURE'
                  ? 'Auth'
                  : type === 'REQUEST'
                    ? 'Requests'
                    : 'Access'}
            </button>
          ))}
        </div>
        <Button
          variant="ghost"
          onClick={() => {
            setFrozen(events)
            setPaused(!paused)
          }}
          aria-label={paused ? 'Resume event stream' : 'Pause event stream'}
        >
          {paused ? <Play size={13} /> : <Pause size={13} />}
          {paused ? 'Resume' : 'Pause'}
        </Button>
      </div>
      <div className="terminal-caption mono">
        <span className="terminal-lights">
          <i />
          <i />
          <i />
        </span>
        security-events.log<span>{paused ? 'SNAPSHOT PAUSED' : 'RECORDED FEED'} · UTC</span>
      </div>
      <div
        className="stream-list"
        aria-live="off"
        tabIndex={0}
        aria-label="Scrollable security terminal"
      >
        <AnimatePresence initial={false}>
          {displayed.map((event) => (
            <motion.div
              layout={reduce ? false : 'position'}
              key={event.eventId}
              initial={reduce ? false : { opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.2 }}
              className="stream-row"
              role={onInspect ? 'button' : undefined}
              tabIndex={onInspect ? 0 : undefined}
              onClick={() => onInspect?.(event)}
              onKeyDown={(e) => {
                if (onInspect && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault()
                  onInspect(event)
                }
              }}
              aria-label={
                onInspect
                  ? `Inspect ${event.type} event ${event.eventId} from ${event.sourceIp}`
                  : undefined
              }
            >
              <time className="terminal-time mono">{formatTime(event.receivedAt)}</time>
              <span className={`event-type-dot type-${event.type}`} />
              <div className="terminal-record">
                <strong className="mono">{event.type}</strong>
                <span className="mono muted">
                  {event.sourceIp} <span className="stream-arrow">→</span>{' '}
                  {inventory?.assets.find((a) => a.id === event.assetId)?.name ??
                    event.assetId.slice(-6)}
                </span>
                <span className="stream-identifiers mono">
                  ACCOUNT{' '}
                  {inventory?.accounts.find((a) => a.id === event.accountId)?.name ??
                    event.accountId?.slice(-6) ??
                    'NONE'}{' '}
                  · SIM {event.simulationId.slice(-8)}
                </span>
              </div>
              <div className="stream-right">
                <Badge tone={severity.get(event.eventId)?.severity.toLowerCase() ?? 'accent'}>
                  {severity.get(event.eventId)?.severity ?? 'UNCLASSIFIED'}
                </Badge>
                <Badge tone={event.outcome === 'BLOCKED' ? 'green' : 'muted'}>
                  {event.outcome}
                </Badge>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {!displayed.length && (
          <div className="stream-empty">No matching events in the loaded records.</div>
        )}
      </div>
      <p className="terminal-note">
        Severity comes from associated incident evidence. A blocked event alone does not confirm a
        response.
      </p>
      <Link className="panel-footer-link" to="/events">
        Open event explorer <ArrowUpRight size={14} />
      </Link>
    </div>
  )
}
