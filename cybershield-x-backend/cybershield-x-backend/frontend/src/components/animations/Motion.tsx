import { useMotionPreference } from '../../hooks/useMotionPreference'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { animate, motion, useInView } from 'motion/react'
import { Activity, CheckCircle2, CircleDashed, Radio } from 'lucide-react'
import { useUI } from '../../stores/ui'
import { Badge, StatusBadge } from '../ui/Primitives'
import { formatTime } from '../../utils/format'
import type { AuditEntry, ResponseAction, ServiceHealth } from '../../types/domain'

export function Reveal({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode
  delay?: number
  className?: string
}) {
  const reduce = useMotionPreference()
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.35, delay: reduce ? 0 : delay }}
    >
      {children}
    </motion.div>
  )
}
export function AnimatedNumber({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null),
    previous = useRef(0),
    reduce = useMotionPreference(),
    inView = useInView(ref, { once: true })
  useEffect(() => {
    if (!ref.current || !inView) return
    if (reduce || document.hidden) {
      ref.current.textContent = value.toLocaleString('en-US')
      previous.current = value
      return
    }
    const controls = animate(previous.current, value, {
      duration: 0.65,
      onUpdate: (n) => {
        previous.current = n
        if (ref.current) ref.current.textContent = Math.round(n).toLocaleString('en-US')
      },
    })
    return () => controls.stop()
  }, [value, reduce, inView])
  return (
    <span ref={ref} aria-label={value.toLocaleString('en-US')}>
      {value.toLocaleString('en-US')}
    </span>
  )
}
export function RiskGauge({ score, size = 180 }: { score: number; size?: number }) {
  const tone =
    score >= 80
      ? 'var(--red)'
      : score >= 50
        ? 'var(--amber)'
        : score >= 25
          ? 'var(--purple)'
          : 'var(--green)'
  const radius = 70,
    length = 2 * Math.PI * radius,
    reduce = useMotionPreference()
  return (
    <div
      className="risk-gauge"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Priority risk score ${score} out of 100`}
    >
      <svg viewBox="0 0 180 180">
        <circle
          cx="90"
          cy="90"
          r={radius}
          fill="none"
          stroke="var(--line)"
          strokeWidth="9"
          strokeDasharray={`${length * 0.75} ${length}`}
          transform="rotate(135 90 90)"
          strokeLinecap="round"
        />
        <motion.circle
          cx="90"
          cy="90"
          r={radius}
          fill="none"
          stroke={tone}
          strokeWidth="9"
          strokeDasharray={length}
          initial={{ strokeDashoffset: length }}
          animate={{ strokeDashoffset: length - (length * 0.75 * score) / 100 }}
          transition={{ duration: reduce ? 0 : 1 }}
          transform="rotate(135 90 90)"
          strokeLinecap="round"
        />
      </svg>
      <div className="risk-gauge-value">
        <strong style={{ color: tone }}>
          <AnimatedNumber value={score} />
        </strong>
        <span>PRIORITY SCORE</span>
        <small>
          0 <span>100</span>
        </small>
      </div>
    </div>
  )
}
export function ThreatPulse({ tone = 'accent' }: { tone?: string }) {
  return (
    <span className={`threat-pulse pulse-${tone}`}>
      <span />
      <span />
    </span>
  )
}
export function CyberSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="skeleton-wrap" aria-label="Loading data" role="status">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="cyber-skeleton" style={{ width: `${100 - (i % 3) * 10}%` }} />
      ))}
    </div>
  )
}
export function ConnectionStatus() {
  const state = useUI((s) => s.connection)
  return (
    <span className={`connection-state connection-${state}`}>
      <Radio size={13} />
      {state === 'demo'
        ? 'Demo environment'
        : state === 'connected'
          ? 'WebSocket connected'
          : state === 'reconnecting'
            ? 'Reconnecting…'
            : state === 'connecting'
              ? 'Connecting…'
              : 'WebSocket offline'}
    </span>
  )
}
export function ServiceHealthIndicator({ service }: { service: ServiceHealth }) {
  return (
    <span className={`service-state service-${service.status}`}>
      <span className="status-dot" />
      {service.status}
    </span>
  )
}
export function StatusTransition({ status }: { status: string }) {
  const reduce = useMotionPreference()
  return (
    <motion.span
      key={status}
      initial={reduce ? false : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.25 }}
    >
      <StatusBadge status={status} />
    </motion.span>
  )
}
export function IncidentAlert({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Reveal className="incident-alert">
      <ThreatPulse tone="critical" />
      <div>
        <strong>{title}</strong>
        <p>{children}</p>
      </div>
    </Reveal>
  )
}
export function TimelineReveal({ entries }: { entries: AuditEntry[] }) {
  const reduce = useMotionPreference()
  return (
    <ol className="audit-timeline">
      {entries.map((entry, i) => (
        <motion.li
          key={entry.id}
          initial={reduce ? false : { opacity: 0, x: -5 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: reduce ? 0 : 0.3, delay: reduce ? 0 : Math.min(i * 0.05, 0.4) }}
        >
          <span className="timeline-node">
            <CheckCircle2 size={14} />
          </span>
          <div>
            <strong>{entry.action.replaceAll('_', ' ')}</strong>
            <p>{entry.result}</p>
            <span className="mono muted">
              {formatTime(entry.timestamp)} UTC ·{' '}
              {entry.actorId.startsWith('demo-')
                ? entry.actorId.replace('demo-', 'Demo ')
                : entry.actorId.slice(-8)}
            </span>
          </div>
        </motion.li>
      ))}
    </ol>
  )
}
export function ResponseExecutionFlow({ response }: { response: ResponseAction }) {
  const index =
    response.status === 'PROPOSEE'
      ? 0
      : response.status === 'VALIDEE'
        ? 1
        : response.status === 'EN_COURS'
          ? 2
          : 3
  return (
    <div className="response-flow" aria-label={`Response state: ${response.status}`}>
      {[
        'Proposed',
        'Approved',
        'Executing',
        response.status === 'A_VERIFIER'
          ? 'Verify result'
          : response.status === 'ECHEC'
            ? 'Failed'
            : response.status === 'ANNULEE'
              ? 'Reverted'
              : 'Confirmed',
      ].map((step, i) => (
        <div
          key={i}
          className={`response-flow-step ${i <= index ? 'is-reached' : ''} ${i === 3 ? response.status.toLowerCase() : ''}`}
        >
          {i < index ? (
            <CheckCircle2 size={16} />
          ) : i === index && response.status === 'EN_COURS' ? (
            <Activity size={16} />
          ) : (
            <CircleDashed size={16} />
          )}
          <span>{step}</span>
        </div>
      ))}
    </div>
  )
}
export function Intro() {
  const [visible, setVisible] = useState(() => !sessionStorage.getItem('cybershield-intro'))
  const reduce = useMotionPreference()
  useEffect(() => {
    if (!visible) return
    const timer = setTimeout(
      () => {
        sessionStorage.setItem('cybershield-intro', 'seen')
        setVisible(false)
      },
      reduce ? 100 : 1200,
    )
    return () => clearTimeout(timer)
  }, [visible, reduce])
  if (!visible) return null
  return (
    <motion.div
      className="intro"
      initial={{ opacity: 1 }}
      animate={{ opacity: [1, 1, 0] }}
      transition={{ duration: reduce ? 0 : 1.2, times: [0, 0.65, 1] }}
    >
      <motion.div initial={reduce ? false : { scale: 0.85 }} animate={{ scale: 1 }}>
        <motion.svg
          width="58"
          height="58"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          aria-hidden="true"
        >
          <motion.path
            d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: reduce ? 0 : 0.7 }}
          />
          <motion.path
            d="m8 12 3 3 5-6"
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ delay: reduce ? 0 : 0.3, duration: reduce ? 0 : 0.4 }}
          />
        </motion.svg>
        <strong>
          CYBERSHIELD <span>X</span>
        </strong>
        <Badge tone="accent">CYBER DEFENSE COMMAND CENTER</Badge>
      </motion.div>
      <button
        onClick={() => {
          sessionStorage.setItem('cybershield-intro', 'seen')
          setVisible(false)
        }}
      >
        Skip introduction
      </button>
    </motion.div>
  )
}
