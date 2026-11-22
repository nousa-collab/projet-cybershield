package com.cybershield.incident.incidents;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface IncidentRepository extends JpaRepository<Incident, UUID>, JpaSpecificationExecutor<Incident> {

    @Query("select i from Incident i where i.simulationId = :sim and i.ruleId = :rule and i.groupingKey = :key "
            + "and i.status in ('NOUVEAU', 'EN_ANALYSE')")
    Optional<Incident> findActive(@Param("sim") UUID simulationId, @Param("rule") String ruleId,
                                  @Param("key") String groupingKey);

    @Query("select i.id from Incident i where i.contextStatus = 'INCOMPLETE'")
    List<UUID> findIncompleteIds();
}
