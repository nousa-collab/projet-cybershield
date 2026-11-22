package com.cybershield.incident.incidents;

import com.cybershield.incident.api.Dtos.AuditView;
import com.cybershield.incident.api.Dtos.BonusView;
import com.cybershield.incident.api.Dtos.EventView;
import com.cybershield.incident.api.Dtos.IncidentView;
import com.cybershield.incident.api.Dtos.PageView;
import com.cybershield.incident.api.Dtos.ResponseView;
import com.cybershield.incident.api.Dtos.RuleView;
import com.cybershield.incident.audit.AuditRepository;
import com.cybershield.incident.audit.AuditService;
import com.cybershield.incident.auth.PlatformUserRepository;
import com.cybershield.incident.common.ApiException;
import com.cybershield.incident.detection.ScoreCalculator;
import com.cybershield.incident.ingestion.SecurityEvent;
import com.cybershield.incident.ingestion.SecurityEventRepository;
import com.cybershield.incident.notify.NotificationHub;
import com.cybershield.incident.responses.ResponseAction;
import com.cybershield.incident.responses.ResponseRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class IncidentService {

    public static final List<String> CLOSED = List.of("RESOLU", "FAUX_POSITIF");
    public static final List<String> IN_FLIGHT = List.of("EN_COURS", "A_VERIFIER");
    public static final Map<String, List<String>> TRANSITIONS = Map.of(
            "NOUVEAU", List.of("EN_ANALYSE", "FAUX_POSITIF"),
            "EN_ANALYSE", List.of("RESOLU", "FAUX_POSITIF"));
    private static final Map<String, String> RULE_BY_TYPE = Map.of(
            "AUTH_FAILURE", "R1", "REQUEST", "R2", "ACCESS_DENIED", "R3");

    private final IncidentRepository incidents;
    private final IncidentEvidenceRepository evidence;
    private final SecurityEventRepository events;
    private final ResponseRepository responses;
    private final AuditRepository audit;
    private final AuditService auditService;
    private final PlatformUserRepository users;
    private final NotificationHub hub;
    private final ObjectMapper json;

    public IncidentService(IncidentRepository incidents, IncidentEvidenceRepository evidence,
                           SecurityEventRepository events, ResponseRepository responses, AuditRepository audit,
                           AuditService auditService, PlatformUserRepository users, NotificationHub hub,
                           ObjectMapper json) {
        this.incidents = incidents;
        this.evidence = evidence;
        this.events = events;
        this.responses = responses;
        this.audit = audit;
        this.auditService = auditService;
        this.users = users;
        this.hub = hub;
        this.json = json;
    }

    @Transactional(readOnly = true)
    public PageView<IncidentView> list(Map<String, String> filters, int page, int pageSize) {
        int size = Math.min(Math.max(pageSize, 1), 200);
        var result = incidents.findAll(spec(filters), PageRequest.of(Math.max(page, 1) - 1, size, sort(filters)));
        List<IncidentView> items = result.getContent().stream().map(this::view).toList();
        return new PageView<>(items, result.getTotalElements(), Math.max(page, 1), size);
    }

    /** CSV export honours the same filters and is not paginated (capped for safety). */
    @Transactional(readOnly = true)
    public String exportCsv(Map<String, String> filters) {
        List<Incident> rows = incidents.findAll(spec(filters), sort(filters));
        StringBuilder out = new StringBuilder("id,createdAt,ruleId,severity,score,status,contextStatus,simulationId,assignedTo\n");
        for (Incident i : rows.subList(0, Math.min(rows.size(), 5000))) {
            out.append(String.join(",",
                    csv(i.getId().toString()), csv(i.getCreatedAt().toString()), csv(i.getRuleId()),
                    csv(i.getSeverity()), csv(String.valueOf(i.getScore())), csv(i.getStatus()),
                    csv(i.getContextStatus()), csv(i.getSimulationId().toString()),
                    csv(i.getAssignedTo() == null ? "" : i.getAssignedTo().toString()))).append('\n');
        }
        return out.toString();
    }

    @Transactional(readOnly = true)
    public IncidentView get(UUID id) {
        return view(find(id));
    }

    @Transactional
    public IncidentView patch(UUID id, Map<String, Object> body, UUID actor) {
        Incident incident = find(id);
        boolean hasStatus = body.containsKey("status");
        boolean hasAssign = body.containsKey("assignedTo");
        if (!hasStatus && !hasAssign) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Aucun champ modifiable fourni.");
        }
        String comment = body.get("comment") instanceof String c ? c.trim() : "";
        if (hasStatus) {
            String target = String.valueOf(body.get("status"));
            if (CLOSED.contains(target) && comment.isEmpty()) {
                throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "COMMENT_REQUIRED",
                        "Une clôture exige un commentaire.");
            }
            if (!TRANSITIONS.getOrDefault(incident.getStatus(), List.of()).contains(target)) {
                throw new ApiException(HttpStatus.CONFLICT, "INVALID_TRANSITION",
                        incident.getStatus() + " -> " + target + " n'est pas autorisé.");
            }
            if (CLOSED.contains(target) && responses.existsByIncidentIdAndStatusIn(id, IN_FLIGHT)) {
                throw new ApiException(HttpStatus.CONFLICT, "RESPONSE_IN_FLIGHT",
                        "Une réponse est en cours ou à vérifier : clôture impossible.");
            }
            String previous = incident.getStatus();
            incident.setStatus(target);
            auditService.record(actor.toString(), "INCIDENT_STATUS_CHANGED", id.toString(),
                    previous + " -> " + target + (comment.isEmpty() ? "" : " : " + comment));
        }
        if (hasAssign) {
            Object value = body.get("assignedTo");
            if (value == null) {
                incident.setAssignedTo(null);
            } else {
                UUID user = parseUser(String.valueOf(value));
                incident.setAssignedTo(user);
            }
            auditService.record(actor.toString(), "INCIDENT_ASSIGNED", id.toString(),
                    "assignedTo=" + incident.getAssignedTo());
        }
        incident.setUpdatedAt(Instant.now());
        incidents.save(incident);
        hub.publishAfterCommit("incident.updated", id.toString());
        return view(incident);
    }

    private UUID parseUser(String value) {
        try {
            UUID id = UUID.fromString(value);
            if (users.findById(id).isEmpty()) {
                throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "UNKNOWN_USER", "Utilisateur inconnu.");
            }
            return id;
        } catch (IllegalArgumentException e) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "UNKNOWN_USER", "Utilisateur inconnu.");
        }
    }

    Incident find(UUID id) {
        return incidents.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Incident inconnu."));
    }

    IncidentView view(Incident i) {
        List<UUID> eventIds = evidence.findByIncidentIdOrderByIdAsc(i.getId()).stream()
                .map(IncidentEvidence::getEventId).toList();
        List<EventView> evidenceViews = eventIds.isEmpty() ? List.of()
                : events.findByEventIdIn(eventIds).stream().map(IncidentService::eventView).toList();
        List<ResponseView> responseViews = responses.findByIncidentIdOrderByCreatedAtAsc(i.getId()).stream()
                .map(IncidentService::responseView).toList();
        List<AuditView> timeline = audit.findByEntityIdOrderByRecordedAtAsc(i.getId().toString()).stream()
                .map(a -> new AuditView(a.getId().toString(), a.getActorId(), a.getAction(), a.getEntityId(),
                        a.getCorrelationId(), a.getRecordedAt(), a.getResult())).toList();
        List<BonusView> bonuses = List.of(
                new BonusView("Ressource critique", ScoreCalculator.CRITICAL_RESOURCE_BONUS, i.getCriticalResource() != null),
                new BonusView("Compte privilégié", ScoreCalculator.PRIVILEGED_ACCOUNT_BONUS, i.getPrivilegedAccount() != null));
        return new IncidentView(i.getId().toString(), i.getSimulationId().toString(), i.getRuleId(), i.getRuleVersion(),
                i.getGroupingKey(), i.getScore(), i.getSeverity(), i.getStatus(), i.getContextStatus(),
                i.getAssignedTo() == null ? null : i.getAssignedTo().toString(), i.getCreatedAt(), i.getUpdatedAt(),
                i.getBaseScore(), bonuses, readRule(i.getRuleSnapshot()), evidenceViews, responseViews, timeline);
    }

    public static EventView eventView(SecurityEvent e) {
        return new EventView(e.getEventId().toString(), e.getSimulationId().toString(), e.getOccurredAt(),
                e.getReceivedAt(), e.getType(), e.getSourceIp(),
                e.getAccountId() == null ? null : e.getAccountId().toString(), e.getAssetId().toString(), e.getOutcome());
    }

    public static ResponseView responseView(ResponseAction r) {
        return new ResponseView(r.getId().toString(), r.getIncidentId().toString(), r.getOperationId().toString(),
                r.getType(), r.getTargetId(), r.getStatus(),
                r.getApprovedBy() == null ? null : r.getApprovedBy().toString(), r.getPreviousState(), r.getResult(),
                r.getCreatedAt(), r.getUpdatedAt(),
                r.getRevertOperationId() == null ? null : r.getRevertOperationId().toString(),
                r.getRevertStatus(), r.getLastError());
    }

    private RuleView readRule(String payload) {
        try {
            return json.readValue(payload, RuleView.class);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    private static Sort sort(Map<String, String> filters) {
        String raw = filters.getOrDefault("sort", "createdAt,desc");
        String[] parts = raw.split(",");
        String field = List.of("createdAt", "score", "updatedAt").contains(parts[0]) ? parts[0] : "createdAt";
        return Sort.by(parts.length > 1 && "asc".equalsIgnoreCase(parts[1]) ? Sort.Direction.ASC : Sort.Direction.DESC, field);
    }

    static Specification<Incident> spec(Map<String, String> f) {
        return (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            String search = f.get("search");
            if (search != null && !search.isBlank()) {
                String s = search.trim();
                List<Predicate> any = new ArrayList<>();
                any.add(cb.like(cb.lower(root.<String>get("groupingKey")), "%" + s.toLowerCase() + "%"));
                any.add(cb.equal(root.get("ruleId"), s.toUpperCase()));
                try {
                    any.add(cb.equal(root.get("id"), UUID.fromString(s)));
                } catch (IllegalArgumentException ignored) {
                    // not a UUID
                }
                p.add(cb.or(any.toArray(Predicate[]::new)));
            }
            if (has(f, "status")) p.add(cb.equal(root.get("status"), f.get("status")));
            if (has(f, "ruleId")) p.add(cb.equal(root.get("ruleId"), f.get("ruleId")));
            if (has(f, "type") && RULE_BY_TYPE.containsKey(f.get("type"))) {
                p.add(cb.equal(root.get("ruleId"), RULE_BY_TYPE.get(f.get("type"))));
            }
            if (has(f, "simulationId")) p.add(cb.equal(root.get("simulationId"), UUID.fromString(f.get("simulationId"))));
            if (has(f, "from")) p.add(cb.greaterThanOrEqualTo(root.<Instant>get("createdAt"), Instant.parse(f.get("from"))));
            if (has(f, "to")) p.add(cb.lessThanOrEqualTo(root.<Instant>get("createdAt"), Instant.parse(f.get("to"))));
            if (has(f, "severity")) {
                int[] range = switch (f.get("severity")) {
                    case "LOW" -> new int[] {0, 24};
                    case "MEDIUM" -> new int[] {25, 49};
                    case "HIGH" -> new int[] {50, 79};
                    case "CRITICAL" -> new int[] {80, 100};
                    default -> new int[] {0, 100};
                };
                p.add(cb.between(root.<Integer>get("score"), range[0], range[1]));
            }
            return cb.and(p.toArray(Predicate[]::new));
        };
    }

    private static boolean has(Map<String, String> f, String key) {
        return f.get(key) != null && !f.get(key).isBlank();
    }

    /** Spreadsheet-safe CSV: quoted, and formula triggers (= + - @) are neutralised. */
    static String csv(String value) {
        String v = value == null ? "" : value;
        if (!v.isEmpty() && "=+-@\t\r".indexOf(v.charAt(0)) >= 0) {
            v = "'" + v;
        }
        return "\"" + v.replace("\"", "\"\"") + "\"";
    }
}
