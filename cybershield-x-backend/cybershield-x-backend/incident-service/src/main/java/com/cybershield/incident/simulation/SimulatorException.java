package com.cybershield.incident.simulation;

import io.grpc.Status;

/** Failure reported by simulator-service, carrying the gRPC code. */
public class SimulatorException extends RuntimeException {
    private final Status.Code code;

    public SimulatorException(Status.Code code, String message) {
        super(message);
        this.code = code;
    }

    public Status.Code getCode() {
        return code;
    }

    public boolean isUnavailable() {
        return code == Status.Code.UNAVAILABLE || code == Status.Code.DEADLINE_EXCEEDED;
    }
}
