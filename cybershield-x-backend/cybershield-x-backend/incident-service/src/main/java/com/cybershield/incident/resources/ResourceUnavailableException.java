package com.cybershield.incident.resources;

/** Transport failure or timeout: the outcome of a mutation may be unknown (response goes to A_VERIFIER). */
public class ResourceUnavailableException extends RuntimeException {
    public ResourceUnavailableException(String message) {
        super(message);
    }
}
