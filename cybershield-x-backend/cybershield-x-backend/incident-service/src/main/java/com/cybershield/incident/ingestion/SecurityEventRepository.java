package com.cybershield.incident.ingestion;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SecurityEventRepository extends JpaRepository<SecurityEvent, Long>,
        JpaSpecificationExecutor<SecurityEvent> {

    boolean existsByEventId(UUID eventId);

    long countBySimulationId(UUID simulationId);

    List<SecurityEvent> findByEventIdIn(Collection<UUID> eventIds);

    /** Sliding window: t - duration < receivedAt <= t, isolated by simulation and event type. */
    @Query("select e from SecurityEvent e where e.simulationId = :sim and e.type = :type "
            + "and e.receivedAt > :from and e.receivedAt <= :to")
    List<SecurityEvent> findWindow(@Param("sim") UUID simulationId, @Param("type") String type,
                                   @Param("from") Instant from, @Param("to") Instant to);
}
