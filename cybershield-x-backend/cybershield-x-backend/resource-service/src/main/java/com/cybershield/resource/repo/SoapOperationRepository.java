package com.cybershield.resource.repo;

import com.cybershield.resource.domain.SoapOperation;
import java.util.UUID;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SoapOperationRepository extends JpaRepository<SoapOperation, UUID> {
    boolean existsByOriginalOperationIdAndStatus(UUID originalOperationId, String status);
}
