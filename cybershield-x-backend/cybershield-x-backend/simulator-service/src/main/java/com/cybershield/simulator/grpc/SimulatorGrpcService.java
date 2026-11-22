package com.cybershield.simulator.grpc;

import com.cybershield.simulator.domain.SimulationEntity;
import com.cybershield.simulator.engine.ScenarioKind;
import com.cybershield.simulator.engine.SimulationException;
import com.cybershield.simulator.engine.SimulationRunner;
import com.cybershield.simulator.v1.GetSimulationRequest;
import com.cybershield.simulator.v1.SecurityEventMsg;
import com.cybershield.simulator.v1.SimState;
import com.cybershield.simulator.v1.SimulationStatus;
import com.cybershield.simulator.v1.SimulatorServiceGrpc;
import com.cybershield.simulator.v1.StartSimulationRequest;
import com.cybershield.simulator.v1.StopSimulationRequest;
import com.cybershield.simulator.v1.StreamEventsRequest;
import io.grpc.Status;
import io.grpc.stub.StreamObserver;
import java.util.UUID;
import net.devh.boot.grpc.server.service.GrpcService;

@GrpcService
public class SimulatorGrpcService extends SimulatorServiceGrpc.SimulatorServiceImplBase {

    private final SimulationRunner runner;

    public SimulatorGrpcService(SimulationRunner runner) {
        this.runner = runner;
    }

    @Override
    public void startSimulation(StartSimulationRequest req, StreamObserver<SimulationStatus> resp) {
        run(resp, () -> {
            UUID id = uuid(req.getSimulationId());
            ScenarioKind kind = kind(req.getScenario());
            if (req.getDurationSeconds() < 10 || req.getDurationSeconds() > 600) {
                throw new SimulationException(Status.Code.INVALID_ARGUMENT, "duration must be 10..600 seconds");
            }
            return status(runner.start(id, kind, req.getSeed(), req.getDurationSeconds()));
        }, resp);
    }

    @Override
    public void stopSimulation(StopSimulationRequest req, StreamObserver<SimulationStatus> resp) {
        run(resp, () -> status(runner.stop(uuid(req.getSimulationId()))), resp);
    }

    @Override
    public void getSimulation(GetSimulationRequest req, StreamObserver<SimulationStatus> resp) {
        run(resp, () -> status(runner.get(uuid(req.getSimulationId()))), resp);
    }

    @Override
    public void streamEvents(StreamEventsRequest req, StreamObserver<SecurityEventMsg> observer) {
        try {
            runner.stream(uuid(req.getSimulationId()), req.getAfterSequence(), observer);
        } catch (SimulationException e) {
            observer.onError(Status.fromCode(e.code()).withDescription(e.getMessage()).asRuntimeException());
        }
    }

    private interface Call {
        SimulationStatus run();
    }

    private static <T> void run(StreamObserver<SimulationStatus> resp, Call call, Object unused) {
        try {
            resp.onNext(call.run());
            resp.onCompleted();
        } catch (SimulationException e) {
            resp.onError(Status.fromCode(e.code()).withDescription(e.getMessage()).asRuntimeException());
        }
    }

    private static UUID uuid(String value) {
        try {
            return UUID.fromString(value);
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new SimulationException(Status.Code.INVALID_ARGUMENT, "simulation_id must be a UUID");
        }
    }

    private static ScenarioKind kind(com.cybershield.simulator.v1.Scenario scenario) {
        return switch (scenario) {
            case SCENARIO_NORMAL -> ScenarioKind.NORMAL;
            case SCENARIO_BRUTE_FORCE -> ScenarioKind.BRUTE_FORCE;
            case SCENARIO_REQUEST_SPIKE -> ScenarioKind.REQUEST_SPIKE;
            case SCENARIO_ACCESS_DENIED -> ScenarioKind.ACCESS_DENIED;
            default -> throw new SimulationException(Status.Code.INVALID_ARGUMENT, "unknown scenario");
        };
    }

    private SimulationStatus status(SimulationEntity e) {
        return SimulationStatus.newBuilder()
                .setSimulationId(e.getId().toString())
                .setState(switch (e.getStatus()) {
                    case "RUNNING" -> SimState.SIM_RUNNING;
                    case "STOPPED" -> SimState.SIM_STOPPED;
                    case "COMPLETED" -> SimState.SIM_COMPLETED;
                    default -> SimState.SIM_STATE_UNSPECIFIED;
                })
                .setGeneratedCount(runner.generatedCount(e.getId()))
                .build();
    }
}
