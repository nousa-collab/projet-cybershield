package com.cybershield.incident.common;

public record ErrorBody(String code, String message, String correlationId) {}
