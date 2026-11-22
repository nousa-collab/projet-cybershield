package com.cybershield.incident.detection;

import com.cybershield.incident.api.Dtos.RuleView;
import com.cybershield.incident.audit.AuditService;
import com.cybershield.incident.incidents.Incident;
import com.cybershield.incident.incidents.IncidentEvidence;
import com.cybershield.incident.incidents.IncidentEvidenceRepository;
import com.cybershield.incident.incidents.IncidentRepository;
import com.cybershield.incident.ingestion.SecurityEvent;
import com.cybershield.incident.ingestion.SecurityEventRepository;
import com.cybershield.incident.notify.NotificationHub;
import com.cybershield.incident.resources.ResourceClient;
import com.cybershield.incident.simulation.SimulationRun;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Rules R1 to R3. Thresholds are reached when the count inside (t - window, t] by receivedAt is >= threshold.
 * One active incident per simulation, rule and grouping key; new matches enrich its evidence.
 */
@Service
public class DetectionEngine {

    private static final Logger log = LoggerFactory.getLogger(DetectionEngine.class);
    private static final TypeReference<List<RuleView>> RULES = new TypeReference<>() {};
    private static final TypeReference<Map<String, Boolean>> SENSITIVITY = new TypeReference<>() {};

    private final SecurityEventRepository events;
    private final IncidentRepository incidents;
    private final IncidentEvidenceRepository evidence;
    private final ResourceClient resources;
    private final AuditService audit;
    private final NotificationHub hub;
    private final TransactionTemplate tx;
    private final ObjectMapper json;

    public DetectionEngine(SecurityEventRepository events, IncidentRepository incidents,
                           IncidentEvidenceRepository evidence, ResourceClient resources, AuditService audit,
                           NotificationHub hub, TransactionTemplate tx, ObjectMapper json) {
        this.events = events;
        this.incidents = incidents;
        this.evidence = evidence;
        this.resources = resources;
        this.audit = audit;
        this.hub = hub;
        this.tx = tx;
        this.json = json;
    }

    /** Called inside the ingestion transaction, after the event has been stored. */
    public void evaluate(SecurityEvent event, SimulationRun run) {
        List<RuleView> rules = read(run.getRulesSnapshot(), RULES);
        Map<String, Boolean> sensitive = read(run.getAssetSnapshot(), SENSITIVITY);
        for (RuleView rule : rules) {
            if (!rule.enabled() || !rule.eventType().equals(event.getType())) {
                continue;
            }
            Optional<String> key = groupingKey(rule.id(), event, sensitive);
            if (key.isEmpty()) {
                continue;
            }
            Instant to = event.getReceivedAt();
            List<SecurityEvent> matched = events.findWindow(run.getId(), event.getType(),
                            to.minusSeconds(rule.windowSeconds()), to).stream()
                    .filter(w -> sameGroup(rule.id(), w, event))
                    .toList();
            if (matched.size() < rule.threshold()) {
                continue;
            }
            Optional<Incident> active = incidents.findActive(run.getId(), rule.id(), key.get());
            if (active.isPresent()) {
                attach(active.get(), event);
            } else {
                create(run, rule, key.get(), event, matched);
            }
        }
    }

    private void create(SimulationRun run, RuleView rule, String key, SecurityEvent trigger,
                        List<SecurityEvent> matched) {
        Context ctx = context(trigger.getAccountId(), trigger.getAssetId());
        int score = ScoreCalculator.score(rule.baseScore(), ctx.critical(), ctx.privileged());
        Instant now = Instant.now();
        Incident incident = new Incident(UUID.randomUUID(), run.getId(), rule.id(), rule.version(),
                write(rule), key, rule.baseScore(), score, ScoreCalculator.severity(score),
                ctx.critical(), ctx.privileged(), ctx.status(), trigger.getAccountId(), trigger.getAssetId(),
                trigger.getSourceIp(), now);
        incidents.save(incident);
        for (SecurityEvent m : matched) {
            evidence.save(new IncidentEvidence(incident.getId(), m.getEventId()));
        }
        audit.record(SYSTEM, "INCIDENT_CREATED", incident.getId().toString(),
                rule.id() + " score " + score + " contexte " + ctx.status());
        hub.publishAfterCommit("incident.created", incident.getId().toString());
    }

    private void attach(Incident incident, SecurityEvent event) {
        if (evidence.existsByIncidentIdAndEventId(incident.getId(), event.getEventId())) {
            return;
        }
        evidence.save(new IncidentEvidence(incident.getId(), event.getEventId()));
        incident.setUpdatedAt(Instant.now());
        incidents.save(incident);
        hub.publishAfterCommit("incident.updated", incident.getId().toString());
    }

    /** Recomputes the score for incidents whose SOAP context was incomplete. Runs every 10 s. */
    @Scheduled(fixedDelay = 10000)
    public void refreshIncompleteContexts() {
        for (UUID id : incidents.findIncompleteIds()) {
            try {
                tx.executeWithoutResult(s -> refreshOne(id));
            } catch (RuntimeException e) {
                log.debug("Context refresh deferred for {}: {}", id, e.getMessage());
            }
        }
    }

    private void refreshOne(UUID id) {
        Incident incident = incidents.findById(id).orElseThrow();
        Context ctx = context(incident.getAccountId(), incident.getAssetId());
        if ("INCOMPLETE".equals(ctx.status()) && Objects.equals(ctx.critical(), incident.getCriticalResource())
                && Objects.equals(ctx.privileged(), incident.getPrivilegedAccount())) {
            return;
        }
        int score = ScoreCalculator.score(incident.getBaseScore(), ctx.critical(), ctx.privileged());
        incident.setCriticalResource(ctx.critical());
        incident.setPrivilegedAccount(ctx.privileged());
        incident.setContextStatus(ctx.status());
        incident.setScore(score);
        incident.setSeverity(ScoreCalculator.severity(score));
        incident.setUpdatedAt(Instant.now());
        incidents.save(incident);
        audit.record(SYSTEM, "CONTEXT_UPDATED", id.toString(), "score " + score + " contexte " + ctx.status());
        hub.publishAfterCommit("incident.updated", id.toString());
    }

    /** Bonus values come from SOAP; null means not evaluated (unknown), never silently false. */
    private Context context(UUID accountId, UUID assetId) {
        Boolean critical = resources.isCritical(assetId).orElse(null);
        Boolean privileged = accountId == null ? Boolean.FALSE : resources.isPrivileged(accountId).orElse(null);
        boolean complete = critical != null && privileged != null;
        return new Context(critical, privileged, complete ? "COMPLETE" : "INCOMPLETE");
    }

    private static Optional<String> groupingKey(String ruleId, SecurityEvent e, Map<String, Boolean> sensitive) {
        return switch (ruleId) {
            case "R1" -> e.getAccountId() == null ? Optional.empty()
                    : Optional.of(e.getAccountId() + "|" + e.getSourceIp());
            case "R2" -> Optional.of(e.getSourceIp() + "|" + e.getAssetId());
            case "R3" -> e.getAccountId() == null || !sensitive.getOrDefault(e.getAssetId().toString(), false)
                    ? Optional.empty() : Optional.of(e.getAccountId() + "|" + e.getAssetId());
            default -> Optional.empty();
        };
    }

    private static boolean sameGroup(String ruleId, SecurityEvent a, SecurityEvent b) {
        return switch (ruleId) {
            case "R1" -> Objects.equals(a.getAccountId(), b.getAccountId()) && a.getSourceIp().equals(b.getSourceIp());
            case "R2" -> a.getSourceIp().equals(b.getSourceIp()) && a.getAssetId().equals(b.getAssetId());
            case "R3" -> Objects.equals(a.getAccountId(), b.getAccountId()) && a.getAssetId().equals(b.getAssetId());
            default -> false;
        };
    }

    private record Context(Boolean critical, Boolean privileged, String status) {}

    private static final String SYSTEM = "SYSTEM";

    private <T> T read(String payload, TypeReference<T> type) {
        try {
            return json.readValue(payload, type);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Corrupt simulation snapshot", e);
        }
    }

    private String write(Object value) {
        try {
            return json.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }
}
