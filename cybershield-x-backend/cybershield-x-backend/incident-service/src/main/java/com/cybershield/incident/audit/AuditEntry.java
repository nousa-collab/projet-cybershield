package com.cybershield.incident.audit;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Append-only action journal. Never stores passwords or tokens. */
@Entity
@Table(name = "audit_entry")
@Getter
@NoArgsConstructor
public class AuditEntry {
    @Id
    private UUID id;
    @Column(name = "actor_id", nullable = false)
    private String actorId;
    @Column(nullable = false)
    private String action;
    @Column(name = "entity_id", nullable = false)
    private String entityId;
    @Column(name = "correlation_id", nullable = false)
    private String correlationId;
    @Column(name = "recorded_at", nullable = false)
    private Instant recordedAt;
    @Column(nullable = false, length = 500)
    private String result;

    public AuditEntry(String actorId, String action, String entityId, String correlationId, String result) {
        this.id = UUID.randomUUID();
        this.actorId = actorId;
        this.action = action;
        this.entityId = entityId;
        this.correlationId = correlationId == null ? "none" : correlationId;
        this.recordedAt = Instant.now();
        this.result = result.length() > 500 ? result.substring(0, 500) : result;
    }
}
