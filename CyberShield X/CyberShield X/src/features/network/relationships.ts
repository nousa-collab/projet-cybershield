import type { Incident, Inventory, SecurityEvent, Severity } from '../../types/domain'
import { isActive } from '../incidents/business'

export function eventSeverityMap(incidents: Incident[]) {
  const map = new Map<string, { severity: Severity; score: number }>()
  for (const incident of incidents)
    for (const event of incident.evidence) {
      if ((map.get(event.eventId)?.score ?? -1) < incident.score)
        map.set(event.eventId, { severity: incident.severity, score: incident.score })
    }
  return map
}

export function buildSeverityTimeline(events: SecurityEvent[], incidents: Incident[]) {
  if (!events.length) return []
  const severity = eventSeverityMap(incidents)
  const newest = Math.max(...events.map((e) => Date.parse(e.receivedAt)))
  const step = 5 * 60 * 1000
  const end = Math.ceil(newest / step) * step
  return Array.from({ length: 12 }, (_, index) => {
    const at = end - (11 - index) * step
    const bucket = {
      time: new Date(at).toISOString().slice(11, 16),
      UNCLASSIFIED: 0,
      LOW: 0,
      MEDIUM: 0,
      HIGH: 0,
      CRITICAL: 0,
    }
    for (const event of events)
      if (Date.parse(event.receivedAt) > at - step && Date.parse(event.receivedAt) <= at)
        bucket[severity.get(event.eventId)?.severity ?? 'UNCLASSIFIED']++
    return bucket
  })
}

export function summarizeSources(
  events: SecurityEvent[],
  incidents: Incident[],
  inventory?: Inventory,
) {
  const sources = new Map<
    string,
    {
      ip: string
      total: number
      requests: number
      auth: number
      denied: number
      accounts: Set<string>
      assets: Set<string>
      latest: string
    }
  >()
  for (const event of events) {
    const source = sources.get(event.sourceIp) ?? {
      ip: event.sourceIp,
      total: 0,
      requests: 0,
      auth: 0,
      denied: 0,
      accounts: new Set<string>(),
      assets: new Set<string>(),
      latest: event.receivedAt,
    }
    source.total++
    if (event.type === 'REQUEST') source.requests++
    if (event.type === 'AUTH_FAILURE') source.auth++
    if (event.type === 'ACCESS_DENIED') source.denied++
    if (event.accountId) source.accounts.add(event.accountId)
    source.assets.add(event.assetId)
    if (event.receivedAt > source.latest) source.latest = event.receivedAt
    sources.set(event.sourceIp, source)
  }
  return [...sources.values()].map((source) => ({
    ...source,
    incidents: incidents.filter(
      (i) => isActive(i) && i.evidence.some((e) => e.sourceIp === source.ip),
    ),
    blocked: inventory?.blockedIps.includes(source.ip) ?? false,
  }))
}
