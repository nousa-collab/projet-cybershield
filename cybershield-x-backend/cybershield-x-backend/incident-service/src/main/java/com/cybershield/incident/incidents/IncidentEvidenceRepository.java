package com.cybershield.incident.incidents;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface IncidentEvidenceRepository extends JpaRepository<IncidentEvidence, Long> {
    boolean existsByIncidentIdAndEventId(UUID incidentId, UUID eventId);

    List<IncidentEvidence> findByIncidentIdOrderByIdAsc(UUID incidentId);
}
