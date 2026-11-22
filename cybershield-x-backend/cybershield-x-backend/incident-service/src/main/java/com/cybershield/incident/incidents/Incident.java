package com.cybershield.incident.incidents;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Alert with its score history basis. ruleSnapshot keeps the rule values used at detection time. */
@Entity
@Table(name = "incident")
@Getter
@Setter
@NoArgsConstructor
public class Incident {
    @Id
    private UUID id;
    @Column(name = "simulation_id", nullable = false)
    private UUID simulationId;
    @Column(name = "rule_id", nullable = false)
    private String ruleId;
    @Column(name = "rule_version", nullable = false)
    private int ruleVersion;
    @Column(name = "rule_snapshot", nullable = false)
    private String ruleSnapshot;
    @Column(name = "grouping_key", nullable = false)
    private String groupingKey;
    @Column(name = "base_score", nullable = false)
    private int baseScore;
    @Column(nullable = false)
    private int score;
    @Column(nullable = false)
    private String severity;
    @Column(nullable = false)
    private String status;
    @Column(name = "context_status", nullable = false)
    private String contextStatus;
    @Column(name = "critical_resource")
    private Boolean criticalResource;
    @Column(name = "privileged_account")
    private Boolean privilegedAccount;
    @Column(name = "account_id")
    private UUID accountId;
    @Column(name = "asset_id", nullable = false)
    private UUID assetId;
    @Column(name = "source_ip", nullable = false)
    private String sourceIp;
    @Column(name = "assigned_to")
    private UUID assignedTo;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
    @Version
    private Long version;

    public Incident(UUID id, UUID simulationId, String ruleId, int ruleVersion, String ruleSnapshot,
                    String groupingKey, int baseScore, int score, String severity, Boolean criticalResource,
                    Boolean privilegedAccount, String contextStatus, UUID accountId, UUID assetId,
                    String sourceIp, Instant now) {
        this.id = id;
        this.simulationId = simulationId;
        this.ruleId = ruleId;
        this.ruleVersion = ruleVersion;
        this.ruleSnapshot = ruleSnapshot;
        this.groupingKey = groupingKey;
        this.baseScore = baseScore;
        this.score = score;
        this.severity = severity;
        this.status = "NOUVEAU";
        this.contextStatus = contextStatus;
        this.criticalResource = criticalResource;
        this.privilegedAccount = privilegedAccount;
        this.accountId = accountId;
        this.assetId = assetId;
        this.sourceIp = sourceIp;
        this.createdAt = now;
        this.updatedAt = now;
    }
}
