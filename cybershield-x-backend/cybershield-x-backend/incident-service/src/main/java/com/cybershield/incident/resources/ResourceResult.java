package com.cybershield.incident.resources;

public record ResourceResult(String operationId, String status, boolean previousState, long targetVersion,
                             String message) {}
