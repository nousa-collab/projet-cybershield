package com.cybershield.incident.ingestion;

import com.cybershield.incident.audit.AuditService;
import com.cybershield.incident.detection.DetectionEngine;
import com.cybershield.incident.simulation.SimulationRepository;
import com.cybershield.incident.simulation.SimulationRun;
import com.cybershield.incident.simulation.SimulatorClient;
import com.cybershield.simulator.v1.SecurityEventMsg;
import io.grpc.stub.StreamObserver;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Consumes the gRPC event stream of each running simulation. Each event is stored and evaluated in its own
 * transaction together with the cursor, so an interruption resumes exactly after the last validated sequence.
 */
@Component
public class StreamIngestor {

    private static final Logger log = LoggerFactory.getLogger(StreamIngestor.class);
    private static final String SYSTEM = "SYSTEM";
    private static final String IP_V4 = "^(\\d{1,3})(\\.\\d{1,3}){3}$";

    private final SimulationRepository simulations;
    private final SimulatorClient simulator;
    private final SecurityEventRepository events;
    private final DetectionEngine engine;
    private final AuditService audit;
    private final TransactionTemplate tx;
    private final Map<UUID, Boolean> active = new ConcurrentHashMap<>();
    private final Map<UUID, Instant> retryAt = new ConcurrentHashMap<>();
    private final Map<UUID, Integer> failures = new ConcurrentHashMap<>();

    public StreamIngestor(SimulationRepository simulations, SimulatorClient simulator, SecurityEventRepository events,
                          DetectionEngine engine, AuditService audit, TransactionTemplate tx) {
        this.simulations = simulations;
        this.simulator = simulator;
        this.events = events;
        this.engine = engine;
        this.audit = audit;
        this.tx = tx;
    }

    /** Opens or re-opens the stream of every running simulation; reconnects back off from 1 s to 30 s. */
    @Scheduled(fixedDelay = 1000)
    public void reconcile() {
        for (SimulationRun run : simulations.findByStatusIn(List.of("RUNNING"))) {
            UUID id = run.getId();
            if (active.containsKey(id) || Instant.now().isBefore(retryAt.getOrDefault(id, Instant.EPOCH))) {
                continue;
            }
            open(id, run.getStreamCursor());
        }
    }

    private void open(UUID id, long cursor) {
        active.put(id, Boolean.TRUE);
        simulator.stream(id, cursor, new StreamObserver<SecurityEventMsg>() {
            @Override
            public void onNext(SecurityEventMsg msg) {
                failures.remove(id);
                try {
                    ingest(id, msg);
                } catch (RuntimeException e) {
                    log.error("Ingestion of sequence {} failed for {}", msg.getSequence(), id, e);
                }
            }

            @Override
            public void onError(Throwable t) {
                active.remove(id);
                int attempts = failures.merge(id, 1, Integer::sum);
                long delay = Math.min(30L, 1L << Math.min(attempts, 5));
                retryAt.put(id, Instant.now().plusSeconds(delay));
                log.warn("Stream for {} interrupted ({}); reconnect in {}s", id, t.getMessage(), delay);
            }

            @Override
            public void onCompleted() {
                active.remove(id);
                tx.executeWithoutResult(s -> simulations.findById(id).ifPresent(run -> {
                    if ("RUNNING".equals(run.getStatus())) {
                        run.setStatus("COMPLETED");
                        run.setEndedAt(Instant.now());
                        simulations.save(run);
                    }
                }));
            }
        });
    }

    void ingest(UUID simulationId, SecurityEventMsg msg) {
        tx.executeWithoutResult(status -> {
            SimulationRun run = simulations.findById(simulationId).orElseThrow();
            long sequence = msg.getSequence();
            if (sequence <= run.getStreamCursor()) {
                return;
            }
            Optional<String> problem = validate(msg);
            if (problem.isPresent()) {
                audit.record(SYSTEM, "EVENT_REJECTED", simulationId.toString(),
                        "sequence " + sequence + ": " + problem.get());
                run.setStreamCursor(sequence);
                return;
            }
            UUID eventId = UUID.fromString(msg.getEventId());
            if (events.existsByEventId(eventId)) {
                run.setStreamCursor(sequence);
                return;
            }
            SecurityEvent event = new SecurityEvent(eventId, simulationId, sequence,
                    Instant.ofEpochSecond(msg.getOccurredAt().getSeconds(), msg.getOccurredAt().getNanos()),
                    type(msg), msg.getSourceIp(),
                    msg.hasAccountId() ? UUID.fromString(msg.getAccountId()) : null,
                    UUID.fromString(msg.getAssetId()), msg.getOutcome().name().replace("OUTCOME_", ""));
            events.save(event);
            run.setStreamCursor(sequence);
            engine.evaluate(event, run);
        });
    }

    private static Optional<String> validate(SecurityEventMsg msg) {
        try {
            UUID.fromString(msg.getEventId());
            UUID.fromString(msg.getAssetId());
            if (msg.hasAccountId()) {
                UUID.fromString(msg.getAccountId());
            }
        } catch (IllegalArgumentException e) {
            return Optional.of("identifiant malformé");
        }
        String ip = msg.getSourceIp();
        if (!(ip.matches(IP_V4) || ip.contains(":"))) {
            return Optional.of("adresse IP invalide");
        }
        if (msg.getType().getNumber() == 0) {
            return Optional.of("type d'événement inconnu");
        }
        return Optional.empty();
    }

    private static String type(SecurityEventMsg msg) {
        return switch (msg.getType()) {
            case EVENT_AUTH_FAILURE -> "AUTH_FAILURE";
            case EVENT_REQUEST -> "REQUEST";
            case EVENT_ACCESS_DENIED -> "ACCESS_DENIED";
            default -> throw new IllegalArgumentException("unknown type");
        };
    }
}
