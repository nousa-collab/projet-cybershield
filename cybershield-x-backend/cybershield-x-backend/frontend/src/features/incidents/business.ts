import type {
  Incident,
  IncidentPatch,
  ResponseAction,
  Rule,
  SecurityEvent,
  Severity,
} from '../../types/domain'

export function severityFor(score: number): Severity {
  if (score >= 80) return 'CRITICAL'
  if (score >= 50) return 'HIGH'
  if (score >= 25) return 'MEDIUM'
  return 'LOW'
}
export const isActive = (incident: Incident) => ['NOUVEAU', 'EN_ANALYSE'].includes(incident.status)
export function calculateRisk(
  base: number,
  critical: boolean,
  privileged: boolean,
  complete: boolean,
) {
  return Math.min(100, base + (complete && critical ? 20 : 0) + (complete && privileged ? 20 : 0))
}
export function validateIncidentPatch(incident: Incident, patch: IncidentPatch) {
  if (!patch.status || patch.status === incident.status) return
  const transitions: Record<Incident['status'], Incident['status'][]> = {
    NOUVEAU: ['EN_ANALYSE'],
    EN_ANALYSE: ['RESOLU', 'FAUX_POSITIF'],
    RESOLU: [],
    FAUX_POSITIF: [],
  }
  if (!transitions[incident.status].includes(patch.status))
    throw new Error('This incident status transition is not allowed.')
  if (patch.status === 'RESOLU' || patch.status === 'FAUX_POSITIF') {
    if (!patch.comment?.trim()) throw new Error('A closing comment is required.')
    if (incident.responses.some((r) => ['EN_COURS', 'A_VERIFIER'].includes(r.status)))
      throw new Error('Resolve or verify the pending response before closing this incident.')
  }
}
export function groupKey(rule: Rule, event: SecurityEvent): string {
  if (rule.id === 'R1') return `${event.accountId}|${event.sourceIp}`
  if (rule.id === 'R2') return `${event.sourceIp}|${event.assetId}`
  return `${event.accountId}|${event.assetId}`
}
export function matchingWindow(
  rule: Rule,
  event: SecurityEvent,
  events: SecurityEvent[],
  sensitive: boolean,
) {
  if (
    !rule.enabled ||
    event.type !== rule.eventType ||
    (rule.id !== 'R2' && !event.accountId) ||
    (rule.id === 'R3' && !sensitive)
  )
    return []
  const time = Date.parse(event.receivedAt)
  return events.filter(
    (e) =>
      e.simulationId === event.simulationId &&
      e.type === rule.eventType &&
      groupKey(rule, e) === groupKey(rule, event) &&
      Date.parse(e.receivedAt) > time - rule.windowSeconds * 1000 &&
      Date.parse(e.receivedAt) <= time,
  )
}
export function canRevert(response: ResponseAction) {
  return response.status === 'REUSSIE'
}
