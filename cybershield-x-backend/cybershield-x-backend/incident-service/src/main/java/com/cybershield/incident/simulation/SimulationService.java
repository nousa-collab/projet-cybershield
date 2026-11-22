package com.cybershield.incident.simulation;

import com.cybershield.incident.api.Dtos.RuleView;
import com.cybershield.incident.api.Dtos.SimulationRequest;
import com.cybershield.incident.api.Dtos.SimulationView;
import com.cybershield.incident.audit.AuditService;
import com.cybershield.incident.common.ApiException;
import com.cybershield.incident.ingestion.SecurityEventRepository;
import com.cybershield.incident.resources.ResourceClient;
import com.cybershield.incident.resources.ResourceUnavailableException;
import com.cybershield.incident.rules.RuleRepository;
import com.cybershield.incident.rules.RuleService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.core.type.TypeReference;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * Simulation lifecycle. A simulation whose start cannot reach simulator-service stays PREPARING and is
 * retried by the scheduler; a failed SOAP context lookup refuses the launch before anything is created.
 */
@Service
public class SimulationService {

    private static final Logger log = LoggerFactory.getLogger(SimulationService.class);
    private static final List<String> ACTIVE = List.of("PREPARING", "RUNNING", "STOPPING");

    private final SimulationRepository simulations;
    private final SimulatorClient simulator;
    private final ResourceClient resources;
    private final RuleRepository rules;
    private final SecurityEventRepository events;
    private final AuditService audit;
    private final ObjectMapper json;

    public SimulationService(SimulationRepository simulations, SimulatorClient simulator, ResourceClient resources,
                             RuleRepository rules, SecurityEventRepository events, AuditService audit,
                             ObjectMapper json) {
        this.simulations = simulations;
        this.simulator = simulator;
        this.resources = resources;
        this.rules = rules;
        this.events = events;
        this.audit = audit;
        this.json = json;
    }

    public SimulationView start(SimulationRequest request, UUID actor) {
        if (simulations.existsByStatusIn(ACTIVE)) {
            throw new ApiException(HttpStatus.CONFLICT, "SIMULATION_ACTIVE", "Une simulation est déjà active.");
        }
        Map<String, Boolean> sensitivity;
        try {
            sensitivity = resources.sensitivityByAsset();
        } catch (ResourceUnavailableException e) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "RESOURCE_UNAVAILABLE",
                    "Contexte des ressources indisponible : la simulation n'a pas été lancée.");
        }
        List<RuleView> ruleSnapshot = rules.findAll().stream().map(RuleService::toView).toList();
        SimulationRun run = new SimulationRun(UUID.randomUUID(), request.scenario(), request.seed(),
                request.duration(), "PREPARING", write(ruleSnapshot), write(sensitivity), actor);
        simulations.save(run);
        audit.record(actor.toString(), "SIMULATION_STARTED", run.getId().toString(),
                request.scenario() + " seed=" + request.seed() + " duration=" + request.duration());
        try {
            simulator.start(run.getId(), run.getScenario(), run.getSeed(), run.getDurationSeconds());
            run.setStatus("RUNNING");
            simulations.save(run);
        } catch (SimulatorException e) {
            if (e.isUnavailable()) {
                throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "SIMULATOR_UNAVAILABLE",
                        "Simulateur indisponible : la simulation reste en attente et sera relancée automatiquement.");
            }
            run.setStatus("FAILED");
            run.setEndedAt(Instant.now());
            simulations.save(run);
            throw new ApiException(HttpStatus.BAD_REQUEST, "SIMULATOR_REJECTED", e.getMessage());
        }
        return view(run);
    }

    @Scheduled(fixedDelay = 10000)
    public void retryPending() {
        for (SimulationRun run : simulations.findAll()) {
            if (!"PREPARING".equals(run.getStatus())) {
                continue;
            }
            try {
                simulator.start(run.getId(), run.getScenario(), run.getSeed(), run.getDurationSeconds());
                run.setStatus("RUNNING");
                simulations.save(run);
                log.info("Pending simulation {} started", run.getId());
            } catch (SimulatorException e) {
                log.debug("Simulation {} still pending: {}", run.getId(), e.getMessage());
            }
        }
    }

    public SimulationView get(UUID id) {
        return view(find(id));
    }

    public List<SimulationView> list() {
        return simulations.findAllByOrderByStartedAtDesc().stream().map(this::view).toList();
    }

    public SimulationView stop(UUID id, UUID actor) {
        SimulationRun run = find(id);
        if (!"RUNNING".equals(run.getStatus()) && !"PREPARING".equals(run.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "SIMULATION_ENDED", "Simulation déjà terminée.");
        }
        if ("RUNNING".equals(run.getStatus())) {
            try {
                simulator.stop(id);
            } catch (SimulatorException e) {
                throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "SIMULATOR_UNAVAILABLE",
                        "Simulateur indisponible : arrêt non confirmé.");
            }
        }
        run.setStatus("STOPPED");
        run.setEndedAt(Instant.now());
        simulations.save(run);
        audit.record(actor.toString(), "SIMULATION_STOPPED", id.toString(), "stopped by analyst");
        return view(run);
    }

    private SimulationRun find(UUID id) {
        return simulations.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Simulation inconnue."));
    }

    private SimulationView view(SimulationRun r) {
        Instant end = r.getEndedAt() != null ? r.getEndedAt() : Instant.now();
        return new SimulationView(r.getId().toString(), r.getScenario(), r.getSeed(), r.getStatus(),
                r.getStartedAt(), r.getEndedAt(), r.getDurationSeconds(),
                events.countBySimulationId(r.getId()), Math.max(0, end.getEpochSecond() - r.getStartedAt().getEpochSecond()));
    }

    private String write(Object value) {
        try {
            return json.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    static final TypeReference<Map<String, Boolean>> SENSITIVITY = new TypeReference<>() {};
}
