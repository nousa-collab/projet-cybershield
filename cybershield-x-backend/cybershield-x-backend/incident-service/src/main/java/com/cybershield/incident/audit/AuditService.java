package com.cybershield.incident.audit;

import com.cybershield.incident.common.CorrelationIdFilter;
import org.slf4j.MDC;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditService {

    private final AuditRepository repository;

    public AuditService(AuditRepository repository) {
        this.repository = repository;
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public AuditEntry record(String actorId, String action, String entityId, String result) {
        return repository.save(new AuditEntry(actorId, action, entityId, MDC.get("correlationId"), result));
    }
}
