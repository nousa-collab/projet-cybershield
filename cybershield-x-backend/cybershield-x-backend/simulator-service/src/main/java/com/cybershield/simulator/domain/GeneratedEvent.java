package com.cybershield.simulator.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Event written to simulator-db before it is streamed; the stream replays from this table. */
@Entity
@Table(name = "generated_event")
@Getter
@NoArgsConstructor
public class GeneratedEvent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "simulation_id", nullable = false)
    private UUID simulationId;
    @Column(nullable = false)
    private long sequence;
    @Column(name = "event_id", nullable = false, unique = true)
    private UUID eventId;
    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;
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
    @Column(name = "generated_at", nullable = false)
    private Instant generatedAt;

    public GeneratedEvent(UUID simulationId, long sequence, UUID eventId, Instant occurredAt, String type,
                          String sourceIp, UUID accountId, UUID assetId, String outcome) {
        this.simulationId = simulationId;
        this.sequence = sequence;
        this.eventId = eventId;
        this.occurredAt = occurredAt;
        this.type = type;
        this.sourceIp = sourceIp;
        this.accountId = accountId;
        this.assetId = assetId;
        this.outcome = outcome;
        this.generatedAt = Instant.now();
    }
}
