package com.cybershield.incident.rules;

import org.springframework.data.jpa.repository.JpaRepository;

public interface RuleRepository extends JpaRepository<DetectionRule, String> {}
