package com.cybershield.incident.incidents;

import jakarta.persistence.*;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "incident_evidence")
@Getter
@NoArgsConstructor
public class IncidentEvidence {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "incident_id", nullable = false)
    private UUID incidentId;
    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    public IncidentEvidence(UUID incidentId, UUID eventId) {
        this.incidentId = incidentId;
        this.eventId = eventId;
    }
}
