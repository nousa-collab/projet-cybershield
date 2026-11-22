package com.cybershield.gateway;

import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

/**
 * First line of defence: verifies the JWT signature and expiry on /api/v1 (except /auth). The core
 * re-verifies it and enforces roles.
 */
@Component
public class JwtAuthFilter implements GlobalFilter, Ordered {

    private final SecretKey key;

    public JwtAuthFilter(@Value("${cybershield.jwt.secret}") String secret) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String path = exchange.getRequest().getPath().value();
        if (!path.startsWith("/api/v1/") || path.startsWith("/api/v1/auth/")
                || HttpMethod.OPTIONS.equals(exchange.getRequest().getMethod())) {
            return chain.filter(exchange);
        }
        String header = exchange.getRequest().getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.startsWith("Bearer ")) {
            return reject(exchange, "UNAUTHENTICATED", "Authentification requise.");
        }
        try {
            Jwts.parser().verifyWith(key).build().parseSignedClaims(header.substring(7));
            return chain.filter(exchange);
        } catch (ExpiredJwtException e) {
            return reject(exchange, "TOKEN_EXPIRED", "Votre session a expiré. Reconnectez-vous.");
        } catch (JwtException | IllegalArgumentException e) {
            return reject(exchange, "INVALID_TOKEN", "Jeton invalide.");
        }
    }

    private static Mono<Void> reject(ServerWebExchange exchange, String code, String message) {
        var response = exchange.getResponse();
        response.setStatusCode(HttpStatus.UNAUTHORIZED);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        String correlation = exchange.getResponse().getHeaders().getFirst(CorrelationFilter.HEADER);
        String body = "{\"code\":\"" + code + "\",\"message\":\"" + message + "\",\"correlationId\":\""
                + correlation + "\"}";
        return response.writeWith(Mono.just(response.bufferFactory().wrap(body.getBytes(StandardCharsets.UTF_8))));
    }

    @Override
    public int getOrder() {
        return -1;
    }
}
