package com.cybershield.incident.simulation;

import com.cybershield.simulator.v1.GetSimulationRequest;
import com.cybershield.simulator.v1.Scenario;
import com.cybershield.simulator.v1.SecurityEventMsg;
import com.cybershield.simulator.v1.SimulationStatus;
import com.cybershield.simulator.v1.SimulatorServiceGrpc;
import com.cybershield.simulator.v1.StartSimulationRequest;
import com.cybershield.simulator.v1.StopSimulationRequest;
import com.cybershield.simulator.v1.StreamEventsRequest;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import io.grpc.stub.StreamObserver;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import net.devh.boot.grpc.client.inject.GrpcClient;
import org.springframework.stereotype.Component;

/** A1: core -> simulator (unary calls with a 2 s deadline; server-streaming for events). */
@Component
public class SimulatorClient {

    @GrpcClient("simulator")
    private SimulatorServiceGrpc.SimulatorServiceBlockingStub blocking;

    @GrpcClient("simulator")
    private SimulatorServiceGrpc.SimulatorServiceStub async;

    public void start(UUID id, String scenario, long seed, int durationSeconds) {
        StartSimulationRequest request = StartSimulationRequest.newBuilder()
                .setSimulationId(id.toString())
                .setScenario(toProto(scenario))
                .setSeed(seed)
                .setDurationSeconds(durationSeconds)
                .build();
        call(() -> blocking.withDeadlineAfter(2, TimeUnit.SECONDS).startSimulation(request));
    }

    public void stop(UUID id) {
        StopSimulationRequest request = StopSimulationRequest.newBuilder().setSimulationId(id.toString()).build();
        call(() -> blocking.withDeadlineAfter(2, TimeUnit.SECONDS).stopSimulation(request));
    }

    public SimulationStatus status(UUID id) {
        GetSimulationRequest request = GetSimulationRequest.newBuilder().setSimulationId(id.toString()).build();
        return call(() -> blocking.withDeadlineAfter(2, TimeUnit.SECONDS).getSimulation(request));
    }

    public void stream(UUID id, long afterSequence, StreamObserver<SecurityEventMsg> observer) {
        StreamEventsRequest request = StreamEventsRequest.newBuilder()
                .setSimulationId(id.toString())
                .setAfterSequence(afterSequence)
                .build();
        async.streamEvents(request, observer);
    }

    private static Scenario toProto(String scenario) {
        return switch (scenario) {
            case "BASELINE" -> Scenario.SCENARIO_NORMAL;
            case "R1" -> Scenario.SCENARIO_BRUTE_FORCE;
            case "R2" -> Scenario.SCENARIO_REQUEST_SPIKE;
            case "R3" -> Scenario.SCENARIO_ACCESS_DENIED;
            default -> throw new IllegalArgumentException("Unknown scenario " + scenario);
        };
    }

    private static <T> T call(java.util.function.Supplier<T> rpc) {
        try {
            return rpc.get();
        } catch (StatusRuntimeException e) {
            Status s = e.getStatus();
            throw new SimulatorException(s.getCode(), s.getDescription() == null ? s.getCode().name() : s.getDescription());
        }
    }
}
