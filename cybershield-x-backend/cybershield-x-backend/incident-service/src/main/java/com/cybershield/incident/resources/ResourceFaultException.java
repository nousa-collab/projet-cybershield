package com.cybershield.incident.resources;

/** Business fault from resource-service (UnknownTarget, InvalidRequest, StateConflict). The action did not happen. */
public class ResourceFaultException extends RuntimeException {
    private final String type;

    public ResourceFaultException(String type, String message) {
        super(message);
        this.type = type;
    }

    public String getType() {
        return type;
    }

    public boolean isConflict() {
        return "StateConflict".equals(type);
    }
}
