package com.cybershield.incident.rules;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "detection_rule")
@Getter
@Setter
@NoArgsConstructor
public class DetectionRule {
    @Id
    private String id;
    @Column(nullable = false)
    private String name;
    @Column(nullable = false)
    private int version;
    @Column(nullable = false)
    private boolean enabled;
    @Column(name = "event_type", nullable = false)
    private String eventType;
    @Column(nullable = false)
    private int threshold;
    @Column(name = "window_seconds", nullable = false)
    private int windowSeconds;
    @Column(name = "base_score", nullable = false)
    private int baseScore;
}
