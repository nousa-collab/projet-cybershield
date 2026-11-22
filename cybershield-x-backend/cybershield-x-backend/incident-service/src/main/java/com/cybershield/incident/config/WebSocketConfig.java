package com.cybershield.incident.config;

import com.cybershield.incident.notify.NotificationHub;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    private final NotificationHub hub;
    private final String[] origins;

    public WebSocketConfig(NotificationHub hub, @Value("${cybershield.cors.allowed-origins:http://localhost:3000}") String[] origins) {
        this.hub = hub;
        this.origins = origins;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(hub, "/ws/v1").setAllowedOrigins(origins);
    }
}
