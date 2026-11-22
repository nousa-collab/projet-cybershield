package com.cybershield.resource.service;

/** Business fault returned to the caller as a SOAP Fault. type: UnknownTarget, InvalidRequest or StateConflict. */
public class ResourceFaultException extends RuntimeException {
    private final String type;

    public ResourceFaultException(String type, String message) {
        super(message);
        this.type = type;
    }

    public String getType() {
        return type;
    }
}
