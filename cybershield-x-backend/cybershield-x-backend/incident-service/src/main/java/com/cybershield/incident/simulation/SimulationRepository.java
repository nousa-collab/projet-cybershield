package com.cybershield.incident.simulation;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SimulationRepository extends JpaRepository<SimulationRun, UUID> {
    boolean existsByStatusIn(Collection<String> statuses);

    List<SimulationRun> findByStatusIn(Collection<String> statuses);

    List<SimulationRun> findAllByOrderByStartedAtDesc();
}
