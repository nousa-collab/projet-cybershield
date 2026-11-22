package com.cybershield.simulator.engine;

import io.grpc.Status;

/** Carries the gRPC status code the caller should receive. */
public class SimulationException extends RuntimeException {
    private final Status.Code code;

    public SimulationException(Status.Code code, String message) {
        super(message);
        this.code = code;
    }

    public Status.Code code() {
        return code;
    }
}
