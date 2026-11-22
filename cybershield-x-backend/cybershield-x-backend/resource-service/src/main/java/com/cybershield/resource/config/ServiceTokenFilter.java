package com.cybershield.resource.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Internal SOAP calls must carry the shared service token in the X-Service-Token header. */
@Component
public class ServiceTokenFilter extends OncePerRequestFilter {

    private final String token;

    public ServiceTokenFilter(@Value("${cybershield.service-token}") String token) {
        this.token = token;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        if (!req.getRequestURI().startsWith("/ws/") || token.equals(req.getHeader("X-Service-Token"))) {
            chain.doFilter(req, res);
            return;
        }
        res.sendError(HttpServletResponse.SC_UNAUTHORIZED, "Invalid service token");
    }
}
