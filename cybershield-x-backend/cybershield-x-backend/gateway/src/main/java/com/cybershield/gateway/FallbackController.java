package com.cybershield.gateway;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ServerWebExchange;

/** Explicit 503 when the core is unavailable or its circuit is open. Never reports a protection as done. */
@RestController
public class FallbackController {

    @RequestMapping("/fallback/core")
    public ResponseEntity<Map<String, String>> core(ServerWebExchange exchange) {
        String correlation = exchange.getResponse().getHeaders().getFirst(CorrelationFilter.HEADER);
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of(
                "code", "SERVICE_UNAVAILABLE",
                "message", "Le noyau CyberShield est indisponible. Réessayez plus tard.",
                "correlationId", correlation == null ? "none" : correlation));
    }
}
