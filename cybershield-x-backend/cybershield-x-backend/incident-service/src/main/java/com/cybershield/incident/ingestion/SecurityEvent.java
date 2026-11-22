package com.cybershield.incident.ingestion;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Received and validated event; evidence for incidents. Deduplicated on eventId. */
@Entity
@Table(name = "security_event")
@Getter
@NoArgsConstructor
public class SecurityEvent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "event_id", nullable = false, unique = true)
    private UUID eventId;
    @Column(name = "simulation_id", nullable = false)
    private UUID simulationId;
    @Column(nullable = false)
    private long sequence;
    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;
    @Column(name = "received_at", nullable = false)
    private Instant receivedAt;
    @Column(nullable = false)
    private String type;
    @Column(name = "source_ip", nullable = false)
    private String sourceIp;
    @Column(name = "account_id")
    private UUID accountId;
    @Column(name = "asset_id", nullable = false)
    private UUID assetId;
    @Column(nullable = false)
    private String outcome;

    public SecurityEvent(UUID eventId, UUID simulationId, long sequence, Instant occurredAt, String type,
                         String sourceIp, UUID accountId, UUID assetId, String outcome) {
        this.eventId = eventId;
        this.simulationId = simulationId;
        this.sequence = sequence;
        this.occurredAt = occurredAt;
        this.receivedAt = Instant.now();
        this.type = type;
        this.sourceIp = sourceIp;
        this.accountId = accountId;
        this.assetId = assetId;
        this.outcome = outcome;
    }
}
