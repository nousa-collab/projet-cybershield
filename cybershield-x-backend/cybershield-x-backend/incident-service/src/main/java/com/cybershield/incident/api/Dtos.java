package com.cybershield.incident.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.time.Instant;
import java.util.List;

/** Wire DTOs. Field names match the frontend contract in src/types/domain.ts. */
public final class Dtos {

    private Dtos() {}

    public record LoginRequest(@NotBlank String login, @NotBlank String password) {}

    public record UserView(String id, String login, String role) {}

    public record LoginResponse(UserView user, String token, long expiresAt) {}

    public record RuleView(String id, String name, int version, boolean enabled, String eventType,
                           int threshold, int windowSeconds, int baseScore) {}

    public record RuleUpdate(@NotNull Boolean enabled,
                             @NotNull @Min(1) Integer threshold,
                             @NotNull @Min(1) Integer windowSeconds,
                             @NotNull @Min(0) @Max(100) Integer baseScore) {}

    public record SimulationRequest(
            @NotBlank @Pattern(regexp = "BASELINE|R1|R2|R3") String scenario,
            @Min(10) @Max(600) int duration,
            long seed) {}

    public record SimulationView(String id, String scenario, long seed, String status, Instant startedAt,
                                 Instant endedAt, int duration, long eventCount, long elapsedSeconds) {}

    public record EventView(String eventId, String simulationId, Instant occurredAt, Instant receivedAt,
                            String type, String sourceIp, String accountId, String assetId, String outcome) {}

    public record BonusView(String label, int points, boolean evaluated) {}

    public record ResponseRequest(@NotBlank String type, @NotBlank String targetId) {}

    public record ResponseView(String id, String incidentId, String operationId, String type, String targetId,
                               String status, String approvedBy, Boolean previousState, String result,
                               Instant createdAt, Instant updatedAt,
                               @JsonInclude(JsonInclude.Include.NON_NULL) String revertOperationId,
                               @JsonInclude(JsonInclude.Include.NON_NULL) String revertStatus,
                               @JsonInclude(JsonInclude.Include.NON_NULL) String lastError) {}

    public record AuditView(String id, String actorId, String action, String entityId, String correlationId,
                            Instant timestamp, String result) {}

    public record IncidentView(String id, String simulationId, String ruleId, int ruleVersion, String groupingKey,
                               int score, String severity, String status, String contextStatus, String assignedTo,
                               Instant createdAt, Instant updatedAt, int baseScore, List<BonusView> bonuses,
                               RuleView ruleSnapshot, List<EventView> evidence, List<ResponseView> responses,
                               List<AuditView> timeline) {}

    public record PageView<T>(List<T> items, long total, int page, int pageSize) {}

    public record AccountView(String id, String name, String email, boolean privileged, boolean enabled, long version) {}

    public record AssetView(String id, String name, String resource, String criticality, boolean sensitive) {}
}
