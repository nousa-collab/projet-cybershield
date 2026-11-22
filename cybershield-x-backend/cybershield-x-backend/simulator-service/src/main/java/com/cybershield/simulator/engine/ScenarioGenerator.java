package com.cybershield.simulator.engine;

import com.cybershield.simulator.domain.GeneratedEvent;
import com.cybershield.simulator.domain.SimulationEntity;
import com.cybershield.simulator.soap.ResourceGateway.AccountCtx;
import com.cybershield.simulator.soap.ResourceGateway.AssetCtx;
import com.cybershield.simulator.soap.ResourceSnapshotClient.Snapshot;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Set;
import java.util.SplittableRandom;
import java.util.UUID;

/**
 * Deterministic generation: the event for (seed, sequence) is always the same, so a run can be
 * reproduced and resumed. Attack sources use fictional addresses (TEST-NET ranges).
 */
public final class ScenarioGenerator {

    private static final String[] NORMAL_IPS = {"10.10.0.11", "10.10.0.12", "10.10.0.13"};

    private ScenarioGenerator() {}

    public static GeneratedEvent generate(SimulationEntity sim, ScenarioKind kind, long n,
                                          Snapshot snap, Set<String> blocked) {
        SplittableRandom rnd = new SplittableRandom(sim.getSeed() * 1_000_003L + n);
        Instant at = sim.getStartedAt().plusMillis((n - 1) * (long) kind.intervalMs());
        boolean attack = kind.attackEvery() > 0 && (n - 1) % kind.attackEvery() == 0;

        String type;
        String ip;
        UUID account;
        UUID asset;
        if (attack) {
            switch (kind) {
                case BRUTE_FORCE -> {
                    type = "AUTH_FAILURE";
                    ip = "203.0.113.50";
                    account = accountAt(snap, 0).id();
                    asset = assetAt(snap, 0).id();
                }
                case REQUEST_SPIKE -> {
                    type = "REQUEST";
                    ip = "198.51.100.7";
                    account = null;
                    asset = assetAt(snap, 3).id();
                }
                case ACCESS_DENIED -> {
                    type = "ACCESS_DENIED";
                    ip = "10.10.0.21";
                    account = accountAt(snap, 2).id();
                    asset = assetAt(snap, 1).id();
                }
                default -> throw new IllegalStateException("No attack pattern for " + kind);
            }
        } else {
            int roll = rnd.nextInt(100);
            type = roll < 75 ? "REQUEST" : roll < 95 ? "AUTH_FAILURE" : "ACCESS_DENIED";
            ip = NORMAL_IPS[rnd.nextInt(NORMAL_IPS.length)];
            account = accountAt(snap, rnd.nextInt(snap.accounts().size())).id();
            asset = assetAt(snap, rnd.nextInt(snap.assets().size())).id();
        }
        String outcome = "REQUEST".equals(type)
                ? (blocked.contains(ip) ? "BLOCKED" : "SUCCESS")
                : "FAILURE";
        UUID eventId = UUID.nameUUIDFromBytes((sim.getId() + ":" + n).getBytes(StandardCharsets.UTF_8));
        return new GeneratedEvent(sim.getId(), n, eventId, at, type, ip, account, asset, outcome);
    }

    private static AccountCtx accountAt(Snapshot s, int i) {
        return s.accounts().get(i % s.accounts().size());
    }

    private static AssetCtx assetAt(Snapshot s, int i) {
        return s.assets().get(i % s.assets().size());
    }
}
