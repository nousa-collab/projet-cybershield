import type { Inventory, SecurityEvent } from '../../types/domain'
import { Badge, DetailItem, Modal } from '../../components/ui/Primitives'
import { formatDate, formatTime } from '../../utils/format'
export function EventDetails({
  event,
  onClose,
  inventory,
}: {
  event: SecurityEvent | null
  onClose: () => void
  inventory?: Inventory
}) {
  return (
    <Modal open={!!event} onClose={onClose} title="Security event evidence" wide>
      {event && (
        <div className="dialog-body">
          <div className="event-details-heading">
            <Badge
              tone={
                event.type === 'AUTH_FAILURE'
                  ? 'critical'
                  : event.type === 'ACCESS_DENIED'
                    ? 'high'
                    : 'accent'
              }
            >
              {event.type}
            </Badge>
            <Badge tone={event.outcome === 'BLOCKED' ? 'green' : 'muted'}>{event.outcome}</Badge>
          </div>
          <div className="detail-grid">
            <DetailItem label="Event ID">
              <code>{event.eventId}</code>
            </DetailItem>
            <DetailItem label="Simulation ID">
              <code>{event.simulationId}</code>
            </DetailItem>
            <DetailItem label="Source IP">
              <code>{event.sourceIp}</code>
            </DetailItem>
            <DetailItem label="Monitored account">
              {inventory?.accounts.find((a) => a.id === event.accountId)?.name ??
                event.accountId ??
                'Not associated'}
            </DetailItem>
            <DetailItem label="Protected resource">
              {inventory?.assets.find((a) => a.id === event.assetId)?.name ?? event.assetId}
            </DetailItem>
            <DetailItem label="Resource identifier">
              <code>
                {inventory?.assets.find((a) => a.id === event.assetId)?.resource ?? event.assetId}
              </code>
            </DetailItem>
            <DetailItem label="Received at (window clock)">
              {formatDate(event.receivedAt)} · <code>{formatTime(event.receivedAt)} UTC</code>
            </DetailItem>
            <DetailItem label="Occurred at (declared)">
              {formatDate(event.occurredAt)} · <code>{formatTime(event.occurredAt)} UTC</code>
            </DetailItem>
          </div>
          <h3>Recorded event payload</h3>
          <pre className="code-block">{JSON.stringify(event, null, 2)}</pre>
          <p className="fine-print">
            Detection windows use receivedAt. This is a fictional security log, not a captured
            network packet.
          </p>
        </div>
      )}
    </Modal>
  )
}
