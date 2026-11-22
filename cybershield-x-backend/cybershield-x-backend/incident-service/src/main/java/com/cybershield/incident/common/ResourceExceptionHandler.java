package com.cybershield.incident.common;

import com.cybershield.incident.resources.ResourceUnavailableException;
import org.slf4j.MDC;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Unavailable downstream services are reported explicitly as 503, with the correlationId. */
@RestControllerAdvice
public class ResourceExceptionHandler {

    @ExceptionHandler(ResourceUnavailableException.class)
    public ResponseEntity<ErrorBody> unavailable(ResourceUnavailableException e) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(new ErrorBody("SERVICE_UNAVAILABLE", "Service de ressources indisponible. Réessayez plus tard.",
                        MDC.get("correlationId")));
    }
}
