package com.cybershield.simulator.engine;

import com.cybershield.simulator.domain.GeneratedEvent;
import com.cybershield.simulator.domain.SimulationEntity;
import com.cybershield.simulator.repo.GeneratedEventRepository;
import com.cybershield.simulator.repo.SimulationRepository;
import com.cybershield.simulator.soap.ResourceSnapshotClient;
import com.cybershield.simulator.soap.ResourceSnapshotClient.Snapshot;
import com.cybershield.simulator.soap.ResourceUnavailableException;
import io.grpc.Status;
import io.grpc.stub.ServerCallStreamObserver;
import io.grpc.stub.StreamObserver;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Generates batches into simulator-db and streams them in sequence order. The generator pauses when
 * it is more than 1000 sequence numbers ahead of the last streamed event (flow control).
 */
@Component
public class SimulationRunner {

    private static final Logger log = LoggerFactory.getLogger(SimulationRunner.class);
    private static final int BATCH = 50;
    private static final int MAX_AHEAD = 1000;

    private final SimulationRepository simulations;
    private final GeneratedEventRepository events;
    private final ResourceSnapshotClient snapshots;
    private final ExecutorService pool = Executors.newCachedThreadPool();
    private final Map<UUID, AtomicLong> streamed = new ConcurrentHashMap<>();
    private final Map<UUID, Boolean> stopRequested = new ConcurrentHashMap<>();

    public SimulationRunner(SimulationRepository simulations, GeneratedEventRepository events,
                            ResourceSnapshotClient snapshots) {
        this.simulations = simulations;
        this.events = events;
        this.snapshots = snapshots;
    }

    /** Idempotent on simulationId: the same parameters return the existing run. */
    public SimulationEntity start(UUID id, ScenarioKind kind, long seed, int durationSeconds) {
        var existing = simulations.findById(id);
        if (existing.isPresent()) {
            SimulationEntity e = existing.get();
            if (!e.getScenario().equals(kind.name()) || e.getSeed() != seed || e.getDurationSeconds() != durationSeconds) {
                throw new SimulationException(Status.Code.ALREADY_EXISTS, "Simulation exists with other parameters");
            }
            return e;
        }
        if (!simulations.findByStatus("RUNNING").isEmpty()) {
            throw new SimulationException(Status.Code.RESOURCE_EXHAUSTED, "Another simulation is already running");
        }
        Snapshot snap;
        try {
            snap = snapshots.current();
        } catch (ResourceUnavailableException e) {
            throw new SimulationException(Status.Code.UNAVAILABLE, e.getMessage());
        }
        SimulationEntity e = simulations.save(new SimulationEntity(id, kind.name(), seed, durationSeconds, kind.intervalMs()));
        launch(e, kind, snap);
        return e;
    }

    public SimulationEntity get(UUID id) {
        return simulations.findById(id)
                .orElseThrow(() -> new SimulationException(Status.Code.NOT_FOUND, "Unknown simulation " + id));
    }

    @Transactional
    public SimulationEntity stop(UUID id) {
        SimulationEntity e = get(id);
        if (!"RUNNING".equals(e.getStatus())) {
            throw new SimulationException(Status.Code.FAILED_PRECONDITION, "Simulation already ended");
        }
        stopRequested.put(id, true);
        e.setStatus("STOPPED");
        e.setEndedAt(Instant.now());
        events.deleteFuture(id, Instant.now());
        return simulations.save(e);
    }

    /** Resume generation of runs that were in progress when the service stopped. */
    @EventListener(ApplicationReadyEvent.class)
    public void resumeRunning() {
        for (SimulationEntity e : simulations.findByStatus("RUNNING")) {
            try {
                ScenarioKind kind = ScenarioKind.valueOf(e.getScenario());
                launch(e, kind, snapshots.current());
                log.info("Resumed simulation {}", e.getId());
            } catch (RuntimeException ex) {
                log.warn("Could not resume simulation {}: {}", e.getId(), ex.getMessage());
            }
        }
    }

    private void launch(SimulationEntity e, ScenarioKind kind, Snapshot initial) {
        streamed.computeIfAbsent(e.getId(), k -> new AtomicLong(0));
        pool.submit(() -> generate(e, kind, initial));
    }

    private void generate(SimulationEntity sim, ScenarioKind kind, Snapshot initial) {
        UUID id = sim.getId();
        long total = (long) sim.getDurationSeconds() * 1000L / kind.intervalMs();
        Snapshot snap = initial;
        try {
            long next = events.maxSequence(id) + 1;
            while (next <= total && !stopRequested.containsKey(id)) {
                if (next - streamed.get(id).get() > MAX_AHEAD) {
                    Thread.sleep(200);
                    continue;
                }
                snap = refresh(snap);
                Set<String> blocked = Set.copyOf(snap.blockedIps());
                List<GeneratedEvent> batch = new ArrayList<>(BATCH);
                for (int i = 0; i < BATCH && next <= total; i++, next++) {
                    batch.add(ScenarioGenerator.generate(sim, kind, next, snap, blocked));
                }
                saveBatch(batch);
            }
            if (!stopRequested.containsKey(id)) {
                markCompleted(id);
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        } catch (RuntimeException ex) {
            log.error("Generation failed for {}", id, ex);
        }
    }

    /** A3: refresh blocked IPs and context before each batch; fall back to the last snapshot. */
    private Snapshot refresh(Snapshot previous) {
        try {
            return snapshots.current();
        } catch (ResourceUnavailableException e) {
            return previous;
        }
    }

    void saveBatch(List<GeneratedEvent> batch) {
        events.saveAll(batch);
    }

    void markCompleted(UUID id) {
        simulations.findById(id).ifPresent(e -> {
            if ("RUNNING".equals(e.getStatus())) {
                e.setStatus("COMPLETED");
                e.setEndedAt(Instant.now());
                simulations.save(e);
            }
        });
    }

    /** Server-streaming RPC: replays from afterSequence and follows new events until the run ends. */
    public void stream(UUID id, long afterSequence, StreamObserver<com.cybershield.simulator.v1.SecurityEventMsg> observer) {
        get(id);
        ServerCallStreamObserver<com.cybershield.simulator.v1.SecurityEventMsg> out =
                (ServerCallStreamObserver<com.cybershield.simulator.v1.SecurityEventMsg>) observer;
        AtomicLong position = streamed.computeIfAbsent(id, k -> new AtomicLong(0));
        position.set(afterSequence);
        long cursor = afterSequence;
        try {
            while (!out.isCancelled()) {
                List<GeneratedEvent> ready = events.findReady(id, cursor, Instant.now(), PageRequest.of(0, 200));
                for (GeneratedEvent g : ready) {
                    out.onNext(ProtoMapper.toMessage(g));
                    cursor = g.getSequence();
                    position.set(cursor);
                }
                if (ready.isEmpty()) {
                    if (finished(id, cursor)) {
                        out.onCompleted();
                        return;
                    }
                    Thread.sleep(100);
                }
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        }
    }

    public long generatedCount(UUID id) {
        return events.maxSequence(id);
    }

    private boolean finished(UUID id, long cursor) {
        SimulationEntity e = get(id);
        return !"RUNNING".equals(e.getStatus()) && !events.existsAfter(id, cursor);
    }
}
