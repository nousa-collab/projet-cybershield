package com.cybershield.simulator.repo;

import com.cybershield.simulator.domain.ContextSnapshot;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContextSnapshotRepository extends JpaRepository<ContextSnapshot, Integer> {}
