package com.cybershield.simulator.domain;

import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "context_snapshot")
@Getter
@NoArgsConstructor
public class ContextSnapshot {
    @Id
    private Integer id;
    @Column(nullable = false, columnDefinition = "text")
    private String payload;
    @Column(name = "fetched_at", nullable = false)
    private Instant fetchedAt;

    public ContextSnapshot(Integer id, String payload, Instant fetchedAt) {
        this.id = id;
        this.payload = payload;
        this.fetchedAt = fetchedAt;
    }
}
