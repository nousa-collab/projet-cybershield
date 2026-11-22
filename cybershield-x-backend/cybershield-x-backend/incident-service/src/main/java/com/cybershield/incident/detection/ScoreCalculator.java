package com.cybershield.incident.detection;

/** Priority score: rule weight plus applicable bonuses (each once), capped at 100. Not a probability. */
public final class ScoreCalculator {

    public static final int CRITICAL_RESOURCE_BONUS = 20;
    public static final int PRIVILEGED_ACCOUNT_BONUS = 20;

    private ScoreCalculator() {}

    public static int score(int baseScore, Boolean criticalResource, Boolean privilegedAccount) {
        int total = baseScore
                + (Boolean.TRUE.equals(criticalResource) ? CRITICAL_RESOURCE_BONUS : 0)
                + (Boolean.TRUE.equals(privilegedAccount) ? PRIVILEGED_ACCOUNT_BONUS : 0);
        return Math.min(100, total);
    }

    public static String severity(int score) {
        if (score >= 80) {
            return "CRITICAL";
        }
        if (score >= 50) {
            return "HIGH";
        }
        if (score >= 25) {
            return "MEDIUM";
        }
        return "LOW";
    }
}
