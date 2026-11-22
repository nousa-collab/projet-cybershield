package com.cybershield.incident.audit;

import com.cybershield.incident.api.Dtos.AuditView;
import com.cybershield.incident.api.Dtos.PageView;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/audit-entries")
public class AuditController {

    private final AuditRepository repository;

    public AuditController(AuditRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public PageView<AuditView> list(@RequestParam(defaultValue = "1") int page,
                                    @RequestParam(defaultValue = "25") int pageSize) {
        int size = Math.min(Math.max(pageSize, 1), 200);
        Page<AuditEntry> result = repository.findAll(PageRequest.of(Math.max(page, 1) - 1, size,
                Sort.by(Sort.Direction.DESC, "recordedAt")));
        List<AuditView> items = result.getContent().stream().map(a -> new AuditView(a.getId().toString(),
                a.getActorId(), a.getAction(), a.getEntityId(), a.getCorrelationId(), a.getRecordedAt(),
                a.getResult())).toList();
        return new PageView<>(items, result.getTotalElements(), Math.max(page, 1), size);
    }
}
