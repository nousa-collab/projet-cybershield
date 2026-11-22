package com.cybershield.incident.ingestion;

import com.cybershield.incident.api.Dtos.EventView;
import com.cybershield.incident.api.Dtos.PageView;
import com.cybershield.incident.incidents.IncidentService;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.data.jpa.domain.Specification;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events")
public class EventController {

    private final SecurityEventRepository events;

    public EventController(SecurityEventRepository events) {
        this.events = events;
    }

    @GetMapping
    public PageView<EventView> list(@RequestParam Map<String, String> f) {
        int page = Math.max(1, IncidentServiceAccess.intOf(f.get("page"), 1));
        int size = Math.min(200, Math.max(1, IncidentServiceAccess.intOf(f.get("pageSize"), 25)));
        Specification<SecurityEvent> spec = (root, q, cb) -> {
            List<Predicate> p = new ArrayList<>();
            if (present(f, "simulationId")) p.add(cb.equal(root.get("simulationId"), UUID.fromString(f.get("simulationId"))));
            if (present(f, "type")) p.add(cb.equal(root.get("type"), f.get("type")));
            if (present(f, "from")) p.add(cb.greaterThanOrEqualTo(root.<Instant>get("receivedAt"), Instant.parse(f.get("from"))));
            if (present(f, "to")) p.add(cb.lessThanOrEqualTo(root.<Instant>get("receivedAt"), Instant.parse(f.get("to"))));
            return cb.and(p.toArray(Predicate[]::new));
        };
        var result = events.findAll(spec, PageRequest.of(page - 1, size, Sort.by(Sort.Direction.DESC, "receivedAt")));
        return new PageView<>(result.getContent().stream().map(IncidentService::eventView).toList(),
                result.getTotalElements(), page, size);
    }

    private static boolean present(Map<String, String> f, String key) {
        return f.get(key) != null && !f.get(key).isBlank();
    }

    /** Small helper so the paging parse stays identical to the incident endpoints. */
    static final class IncidentServiceAccess {
        static int intOf(String v, int fallback) {
            try {
                return v == null ? fallback : Integer.parseInt(v);
            } catch (NumberFormatException e) {
                return fallback;
            }
        }
    }
}
