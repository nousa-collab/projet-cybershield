package com.cybershield.incident.simulation;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Simulation run. Rules and asset sensitivity are frozen at start (rulesSnapshot, assetSnapshot). */
@Entity
@Table(name = "simulation_run")
@Getter
@Setter
@NoArgsConstructor
public class SimulationRun {
    @Id
    private UUID id;
    @Column(nullable = false)
    private String scenario;
    @Column(nullable = false)
    private long seed;
    @Column(name = "duration_seconds", nullable = false)
    private int durationSeconds;
    @Column(nullable = false)
    private String status;
    @Column(name = "rules_snapshot", nullable = false)
    private String rulesSnapshot;
    @Column(name = "asset_snapshot", nullable = false)
    private String assetSnapshot;
    @Column(name = "requested_by", nullable = false)
    private UUID requestedBy;
    @Column(name = "started_at", nullable = false)
    private Instant startedAt;
    @Column(name = "ended_at")
    private Instant endedAt;
    @Column(name = "stream_cursor", nullable = false)
    private long streamCursor;

    public SimulationRun(UUID id, String scenario, long seed, int durationSeconds, String status,
                         String rulesSnapshot, String assetSnapshot, UUID requestedBy) {
        this.id = id;
        this.scenario = scenario;
        this.seed = seed;
        this.durationSeconds = durationSeconds;
        this.status = status;
        this.rulesSnapshot = rulesSnapshot;
        this.assetSnapshot = assetSnapshot;
        this.requestedBy = requestedBy;
        this.startedAt = Instant.now();
        this.streamCursor = 0;
    }
}
