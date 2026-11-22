package com.cybershield.simulator.repo;

import com.cybershield.simulator.domain.SimulationEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SimulationRepository extends JpaRepository<SimulationEntity, UUID> {
    List<SimulationEntity> findByStatus(String status);
}
