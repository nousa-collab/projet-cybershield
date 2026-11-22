package com.cybershield.incident.detection;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class ScoreCalculatorTest {

    @Test
    void r2OnNonCriticalResourceIsMediumAt40() {
        int score = ScoreCalculator.score(40, false, false);
        assertEquals(40, score);
        assertEquals("MEDIUM", ScoreCalculator.severity(score));
    }

    @Test
    void r1OnCriticalResourceIsHighAt70() {
        int score = ScoreCalculator.score(50, true, false);
        assertEquals(70, score);
        assertEquals("HIGH", ScoreCalculator.severity(score));
    }

    @Test
    void r1WithCriticalResourceAndPrivilegedAccountIsCriticalAt90() {
        int score = ScoreCalculator.score(50, true, true);
        assertEquals(90, score);
        assertEquals("CRITICAL", ScoreCalculator.severity(score));
    }

    @Test
    void unknownBonusesAreNotApplied() {
        assertEquals(50, ScoreCalculator.score(50, null, null));
    }

    @Test
    void scoreIsCappedAt100() {
        assertEquals(100, ScoreCalculator.score(90, true, true));
    }
}
