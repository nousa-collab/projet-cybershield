package com.cybershield.resource.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Stored operation: idempotency record for ExecuteResponse and RevertResponse. */
@Entity
@Table(name = "soap_operation")
@Getter
@NoArgsConstructor
public class SoapOperation {
    @Id
    @Column(name = "operation_id")
    private UUID operationId;
    @Column(nullable = false)
    private String kind;
    @Column(name = "response_type", nullable = false)
    private String responseType;
    @Column(name = "target_id", nullable = false)
    private String targetId;
    @Column(name = "original_operation_id")
    private UUID originalOperationId;
    @Column(name = "expected_version")
    private Long expectedVersion;
    @Column(name = "previous_state", nullable = false)
    private boolean previousState;
    @Column(nullable = false)
    private String status;
    @Column(name = "result_version", nullable = false)
    private long resultVersion;
    @Column(nullable = false)
    private String message;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public SoapOperation(UUID operationId, String kind, String responseType, String targetId,
                         UUID originalOperationId, Long expectedVersion, boolean previousState,
                         String status, long resultVersion, String message) {
        this.operationId = operationId;
        this.kind = kind;
        this.responseType = responseType;
        this.targetId = targetId;
        this.originalOperationId = originalOperationId;
        this.expectedVersion = expectedVersion;
        this.previousState = previousState;
        this.status = status;
        this.resultVersion = resultVersion;
        this.message = message;
        this.createdAt = Instant.now();
    }
}
