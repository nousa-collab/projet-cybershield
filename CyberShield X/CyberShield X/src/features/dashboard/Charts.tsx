import { useMotionPreference } from '../../hooks/useMotionPreference'
import { useMemo } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { Incident, SecurityEvent } from '../../types/domain'
import { Link } from 'react-router'
import { severities } from '../../types/domain'
import { buildSeverityTimeline } from '../network/relationships'

const colors = {
  LOW: 'var(--green)',
  MEDIUM: 'var(--purple)',
  HIGH: 'var(--amber)',
  CRITICAL: 'var(--red)',
}
export function ActivityChart({
  events,
  incidents = [],
}: {
  events: SecurityEvent[]
  incidents?: Incident[]
}) {
  const reduce = useMotionPreference()
  const data = useMemo(() => buildSeverityTimeline(events, incidents), [events, incidents])
  const series = {
    UNCLASSIFIED: 'var(--primary)',
    LOW: 'var(--chart-low)',
    MEDIUM: 'var(--chart-medium)',
    HIGH: 'var(--amber)',
    CRITICAL: 'var(--red)',
  }
  return (
    <>
      <div className="timeline-key">
        {Object.entries(series).map(([name, color]) => (
          <span key={name}>
            <i style={{ background: color }} />
            {name.toLowerCase()}
          </span>
        ))}
      </div>
      <div
        className="activity-chart severity-timeline"
        role="img"
        aria-label={`Security event timeline with ${data.reduce((sum, b) => sum + b.UNCLASSIFIED + b.LOW + b.MEDIUM + b.HIGH + b.CRITICAL, 0)} records in the last loaded hour. Severity is associated incident severity; unmatched events are unclassified.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 15, right: 6, left: -30, bottom: 0 }}>
            <defs>
              {Object.entries(series).map(([name, color]) => (
                <linearGradient key={name} id={`timeline-${name}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 6" />
            <XAxis
              dataKey="time"
              tick={{ fill: 'var(--muted)', fontSize: 10, fontFamily: 'monospace' }}
              axisLine={false}
              tickLine={false}
              minTickGap={20}
            />
            <YAxis
              tick={{ fill: 'var(--muted)', fontSize: 10, fontFamily: 'monospace' }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                background: 'var(--surface)',
                border: '1px solid var(--line-strong)',
                borderRadius: 8,
                fontSize: 12,
              }}
              labelStyle={{ color: 'var(--text)' }}
              itemStyle={{ color: 'var(--text)' }}
              cursor={{ stroke: 'var(--line-strong)', strokeDasharray: '3 3' }}
            />
            {Object.entries(series).map(([name, color]) => (
              <Area
                key={name}
                name={name.charAt(0) + name.slice(1).toLowerCase()}
                type="monotone"
                dataKey={name}
                stroke={color}
                strokeWidth={2}
                fill={`url(#timeline-${name})`}
                isAnimationActive={!reduce}
                animationDuration={650}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {!events.length && <p className="chart-empty-note">No recorded events in this scope.</p>}
    </>
  )
}
export function SeverityChart({ incidents }: { incidents: Incident[] }) {
  const data = severities
    .map((name) => ({ name, value: incidents.filter((i) => i.severity === name).length }))
    .reverse()
  const reduce = useMotionPreference()
  return (
    <div className="severity-chart-wrap">
      <div
        className="severity-donut"
        role="img"
        aria-label={data.map((d) => `${d.value} ${d.name}`).join(', ')}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data.filter((d) => d.value)}
              dataKey="value"
              innerRadius={53}
              outerRadius={67}
              paddingAngle={5}
              stroke="none"
              startAngle={90}
              endAngle={-270}
              isAnimationActive={!reduce}
            >
              {data
                .filter((d) => d.value)
                .map((d) => (
                  <Cell key={d.name} fill={colors[d.name as keyof typeof colors]} />
                ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-value">
          <strong>{incidents.length}</strong>
          <span>INCIDENTS</span>
        </div>
      </div>
      <div className="severity-legend">
        {data.map((d) => (
          <Link
            key={d.name}
            to={`/incidents?severity=${d.name}`}
            aria-label={`Inspect ${d.value} ${d.name.toLowerCase()} incidents`}
          >
            <span>
              <i style={{ background: colors[d.name as keyof typeof colors] }} />
              {d.name.charAt(0) + d.name.slice(1).toLowerCase()}
            </span>
            <strong>{d.value}</strong>
            <small>{incidents.length ? Math.round((d.value / incidents.length) * 100) : 0}%</small>
          </Link>
        ))}
      </div>
    </div>
  )
}
