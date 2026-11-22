package com.cybershield.incident.responses;

import com.cybershield.incident.api.Dtos.ResponseRequest;
import com.cybershield.incident.api.Dtos.ResponseView;
import com.cybershield.incident.audit.AuditService;
import com.cybershield.incident.common.ApiException;
import com.cybershield.incident.incidents.Incident;
import com.cybershield.incident.incidents.IncidentRepository;
import com.cybershield.incident.incidents.IncidentService;
import com.cybershield.incident.notify.NotificationHub;
import com.cybershield.incident.resources.ResourceClient;
import com.cybershield.incident.resources.ResourceFaultException;
import com.cybershield.incident.resources.ResourceResult;
import com.cybershield.incident.resources.ResourceUnavailableException;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * Response orchestration. Every state change is saved before and after the SOAP call, so a crash never loses
 * the operationId. An unknown outcome becomes A_VERIFIER and is reconciled with GetOperationStatus, never blindly
 * re-executed under a new operationId.
 */
@Service
public class ResponseService {

    private static final Logger log = LoggerFactory.getLogger(ResponseService.class);

    private final ResponseRepository responses;
    private final IncidentRepository incidents;
    private final ResourceClient resources;
    private final AuditService audit;
    private final NotificationHub hub;

    public ResponseService(ResponseRepository responses, IncidentRepository incidents, ResourceClient resources,
                           AuditService audit, NotificationHub hub) {
        this.responses = responses;
        this.incidents = incidents;
        this.resources = resources;
        this.audit = audit;
        this.hub = hub;
    }

    public ResponseView propose(UUID incidentId, ResponseRequest request, UUID actor) {
        Incident incident = incidents.findById(incidentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Incident inconnu."));
        if (IncidentService.CLOSED.contains(incident.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "INCIDENT_CLOSED", "Incident clôturé.");
        }
        String expected = switch (request.type()) {
            case "ACCOUNT_SUSPEND" -> incident.getAccountId() == null ? null : incident.getAccountId().toString();
            case "IP_BLOCK" -> incident.getSourceIp();
            default -> throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "UNSUPPORTED_TYPE",
                    "Type de réponse non pris en charge.");
        };
        if (expected == null || !expected.equals(request.targetId())) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "INVALID_TARGET",
                    "La cible doit être celle de l'incident.");
        }
        if (responses.existsByIncidentIdAndTypeAndTargetIdAndStatusIn(incidentId, request.type(), request.targetId(),
                List.of("PROPOSEE", "VALIDEE", "EN_COURS", "REUSSIE", "A_VERIFIER"))) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_RESPONSE", "Une réponse équivalente existe déjà.");
        }
        ResponseAction action = responses.save(new ResponseAction(incidentId, request.type(), request.targetId()));
        audit.record(actor.toString(), "RESPONSE_PROPOSED", action.getId().toString(),
                request.type() + " -> " + request.targetId());
        hub.publishAfterCommit("response.updated", action.getId().toString());
        return toView(action);
    }

    /** Returns 201 when executed, 202 when the outcome must be verified (see ResponseController). */
    public ResponseView approve(UUID responseId, UUID actor) {
        ResponseAction action = find(responseId);
        switch (action.getStatus()) {
            case "PROPOSEE" -> {
                ensureOpenIncident(action);
                action.setStatus("EN_COURS");
                action.setApprovedBy(actor);
                action.setUpdatedAt(Instant.now());
                responses.save(action);
                audit.record(actor.toString(), "RESPONSE_APPROVED", responseId.toString(),
                        action.getType() + " -> " + action.getTargetId());
                execute(action);
            }
            case "EN_COURS", "A_VERIFIER" -> reconcile(action);
            case "REUSSIE" -> {
                // idempotent replay: the outcome is already recorded
            }
            default -> throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE",
                    "Réponse en état " + action.getStatus() + " : validation impossible.");
        }
        hub.publishAfterCommit("response.updated", responseId.toString());
        return toView(action);
    }

    public ResponseView revert(UUID responseId, UUID actor) {
        ResponseAction action = find(responseId);
        if ("ANNULEE".equals(action.getStatus())) {
            return toView(action);
        }
        if (!"REUSSIE".equals(action.getStatus()) || action.getTargetVersion() == null) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE", "Seule une réponse réussie peut être annulée.");
        }
        UUID reversal = UUID.randomUUID();
        action.setRevertOperationId(reversal);
        action.setRevertStatus("EN_COURS");
        action.setLastError(null);
        action.setUpdatedAt(Instant.now());
        responses.save(action);
        audit.record(actor.toString(), "RESPONSE_REVERT_REQUESTED", responseId.toString(), reversal.toString());
        try {
            ResourceResult result = resources.revert(reversal, action.getOperationId(), action.getTargetVersion());
            action.setRevertStatus("REUSSIE");
            action.setStatus("ANNULEE");
            action.setResult(result.message());
            responses.save(action);
            audit.record(actor.toString(), "RESPONSE_REVERTED", responseId.toString(), "restored");
        } catch (ResourceFaultException e) {
            action.setRevertStatus("ECHEC");
            action.setLastError(e.getMessage());
            responses.save(action);
            audit.record(actor.toString(), "RESPONSE_REVERT_FAILED", responseId.toString(), e.getMessage());
            throw new ApiException(HttpStatus.CONFLICT, "STATE_CONFLICT", e.getMessage());
        } catch (ResourceUnavailableException e) {
            action.setRevertStatus("A_VERIFIER");
            action.setLastError(e.getMessage());
            responses.save(action);
            hub.publishAfterCommit("response.updated", responseId.toString());
            return toView(action);
        }
        hub.publishAfterCommit("response.updated", responseId.toString());
        return toView(action);
    }

    /** Reconciles unknown outcomes every 15 s without executing anything twice. */
    @Scheduled(fixedDelay = 15000)
    public void reconcilePending() {
        for (ResponseAction action : responses.findByStatusIn(List.of("EN_COURS", "A_VERIFIER"))) {
            try {
                reconcile(action);
            } catch (RuntimeException e) {
                log.debug("Reconciliation of {} deferred: {}", action.getId(), e.getMessage());
            }
        }
    }

    private void execute(ResponseAction action) {
        try {
            ResourceResult result = resources.execute(action.getOperationId(), action.getType(), action.getTargetId());
            applyOutcome(action, result);
        } catch (ResourceFaultException e) {
            action.setStatus("ECHEC");
            action.setLastError(e.getMessage());
        } catch (ResourceUnavailableException e) {
            action.setStatus("A_VERIFIER");
            action.setLastError("Résultat inconnu : " + e.getMessage());
        }
        action.setUpdatedAt(Instant.now());
        responses.save(action);
        audit.record(action.getApprovedBy() == null ? "SYSTEM" : action.getApprovedBy().toString(),
                "RESPONSE_" + action.getStatus(), action.getId().toString(), String.valueOf(action.getLastError()));
    }

    private void reconcile(ResponseAction action) {
        try {
            applyOutcome(action, resources.status(action.getOperationId()));
            action.setUpdatedAt(Instant.now());
            responses.save(action);
        } catch (ResourceFaultException e) {
            // UnknownTarget: the SOAP operation never reached resource-service, so the same request is safe to replay
            execute(action);
        } catch (ResourceUnavailableException e) {
            log.debug("Outcome of {} still unknown", action.getId());
        }
    }

    private void applyOutcome(ResponseAction action, ResourceResult result) {
        action.setStatus("SUCCESS".equals(result.status()) ? "REUSSIE" : "ECHEC");
        action.setPreviousState(result.previousState());
        action.setTargetVersion(result.targetVersion());
        action.setResult(result.message());
        action.setLastError(null);
    }

    private void ensureOpenIncident(ResponseAction action) {
        Incident incident = incidents.findById(action.getIncidentId()).orElseThrow();
        if (IncidentService.CLOSED.contains(incident.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "INCIDENT_CLOSED", "Incident clôturé.");
        }
    }

    private ResponseAction find(UUID id) {
        return responses.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Réponse inconnue."));
    }

    public ResponseView toView(ResponseAction r) {
        return IncidentService.responseView(r);
    }
}
