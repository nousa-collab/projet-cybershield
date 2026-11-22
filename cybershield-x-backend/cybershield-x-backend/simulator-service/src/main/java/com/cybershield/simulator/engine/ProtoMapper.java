package com.cybershield.simulator.engine;

import com.cybershield.simulator.domain.GeneratedEvent;
import com.cybershield.simulator.v1.EventType;
import com.cybershield.simulator.v1.Outcome;
import com.cybershield.simulator.v1.SecurityEventMsg;
import com.google.protobuf.Timestamp;
import java.time.Instant;

public final class ProtoMapper {

    private ProtoMapper() {}

    public static SecurityEventMsg toMessage(GeneratedEvent g) {
        Instant at = g.getOccurredAt();
        SecurityEventMsg.Builder b = SecurityEventMsg.newBuilder()
                .setEventId(g.getEventId().toString())
                .setSimulationId(g.getSimulationId().toString())
                .setSequence(g.getSequence())
                .setOccurredAt(Timestamp.newBuilder().setSeconds(at.getEpochSecond()).setNanos(at.getNano()).build())
                .setType(eventType(g.getType()))
                .setSourceIp(g.getSourceIp())
                .setAssetId(g.getAssetId().toString())
                .setOutcome(Outcome.valueOf("OUTCOME_" + g.getOutcome()));
        if (g.getAccountId() != null) {
            b.setAccountId(g.getAccountId().toString());
        }
        return b.build();
    }

    private static EventType eventType(String type) {
        return switch (type) {
            case "AUTH_FAILURE" -> EventType.EVENT_AUTH_FAILURE;
            case "REQUEST" -> EventType.EVENT_REQUEST;
            case "ACCESS_DENIED" -> EventType.EVENT_ACCESS_DENIED;
            default -> throw new IllegalArgumentException("Unknown event type " + type);
        };
    }
}
