package com.cybershield.simulator.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "simulation")
@Getter
@Setter
@NoArgsConstructor
public class SimulationEntity {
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
    @Column(name = "started_at", nullable = false)
    private Instant startedAt;
    @Column(name = "ended_at")
    private Instant endedAt;
    @Column(name = "interval_ms", nullable = false)
    private int intervalMs;

    public SimulationEntity(UUID id, String scenario, long seed, int durationSeconds, int intervalMs) {
        this.id = id;
        this.scenario = scenario;
        this.seed = seed;
        this.durationSeconds = durationSeconds;
        this.intervalMs = intervalMs;
        this.status = "RUNNING";
        this.startedAt = Instant.now();
    }
}
