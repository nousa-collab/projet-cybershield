package com.cybershield.incident.responses;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResponseRepository extends JpaRepository<ResponseAction, UUID> {
    List<ResponseAction> findByIncidentIdOrderByCreatedAtAsc(UUID incidentId);

    boolean existsByIncidentIdAndStatusIn(UUID incidentId, Collection<String> statuses);

    boolean existsByIncidentIdAndTypeAndTargetIdAndStatusIn(UUID incidentId, String type, String targetId,
                                                            Collection<String> statuses);

    List<ResponseAction> findByStatusIn(Collection<String> statuses);
}
