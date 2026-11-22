package com.cybershield.incident.notify;

import java.io.IOException;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

/**
 * WebSocket notifications {id, type, entityId, timestamp}. Sent only after commit. They are hints: the browser
 * refetches REST data, and they carry no domain payload. Connections are local to this instance (documented limit).
 */
@Component
public class NotificationHub extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(NotificationHub.class);
    private final Set<WebSocketSession> sessions = ConcurrentHashMap.newKeySet();

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        sessions.add(session);
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, org.springframework.web.socket.CloseStatus status) {
        sessions.remove(session);
    }

    public void publishAfterCommit(String type, String entityId) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    send(type, entityId);
                }
            });
        } else {
            send(type, entityId);
        }
    }

    private void send(String type, String entityId) {
        String payload = "{\"id\":\"" + UUID.randomUUID() + "\",\"type\":\"" + type + "\",\"entityId\":\""
                + entityId + "\",\"timestamp\":\"" + Instant.now() + "\"}";
        for (WebSocketSession session : sessions) {
            try {
                if (session.isOpen()) {
                    session.sendMessage(new TextMessage(payload));
                }
            } catch (IOException e) {
                sessions.remove(session);
                log.debug("Dropped notification session: {}", e.getMessage());
            }
        }
    }
}
