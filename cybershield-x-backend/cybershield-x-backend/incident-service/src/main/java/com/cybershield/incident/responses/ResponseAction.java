package com.cybershield.incident.responses;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Proposed, approved and executed response. operationId is the idempotency key sent to SOAP. */
@Entity
@Table(name = "response_action")
@Getter
@Setter
@NoArgsConstructor
public class ResponseAction {
    @Id
    private UUID id;
    @Column(name = "incident_id", nullable = false)
    private UUID incidentId;
    @Column(name = "operation_id", nullable = false, unique = true)
    private UUID operationId;
    @Column(nullable = false)
    private String type;
    @Column(name = "target_id", nullable = false)
    private String targetId;
    @Column(nullable = false)
    private String status;
    @Column(name = "approved_by")
    private UUID approvedBy;
    @Column(name = "previous_state")
    private Boolean previousState;
    @Column(name = "target_version")
    private Long targetVersion;
    private String result;
    @Column(name = "last_error")
    private String lastError;
    @Column(name = "revert_operation_id")
    private UUID revertOperationId;
    @Column(name = "revert_status")
    private String revertStatus;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public ResponseAction(UUID incidentId, String type, String targetId) {
        this.id = UUID.randomUUID();
        this.incidentId = incidentId;
        this.operationId = UUID.randomUUID();
        this.type = type;
        this.targetId = targetId;
        this.status = "PROPOSEE";
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }
}
