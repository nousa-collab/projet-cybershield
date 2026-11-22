package com.cybershield.simulator.engine;

/**
 * Scenario parameters. intervalMs is the spacing between sequence numbers; attackEvery is
 * how often a sequence carries the attack pattern (0 = none, 1 = every event).
 */
public enum ScenarioKind {
    NORMAL(250, 0),
    BRUTE_FORCE(250, 4),
    REQUEST_SPIKE(100, 1),
    ACCESS_DENIED(250, 4);

    private final int intervalMs;
    private final int attackEvery;

    ScenarioKind(int intervalMs, int attackEvery) {
        this.intervalMs = intervalMs;
        this.attackEvery = attackEvery;
    }

    public int intervalMs() {
        return intervalMs;
    }

    public int attackEvery() {
        return attackEvery;
    }
}
