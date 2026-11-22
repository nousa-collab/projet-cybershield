package com.cybershield.incident.rules;

import com.cybershield.incident.api.Dtos.RuleUpdate;
import com.cybershield.incident.api.Dtos.RuleView;
import com.cybershield.incident.common.ApiException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RuleService {

    private final RuleRepository rules;

    public RuleService(RuleRepository rules) {
        this.rules = rules;
    }

    @Transactional(readOnly = true)
    public List<RuleView> list() {
        return rules.findAll().stream().sorted((a, b) -> a.getId().compareTo(b.getId())).map(RuleService::toView).toList();
    }

    @Transactional(readOnly = true)
    public RuleView get(String id) {
        return toView(find(id));
    }

    /** Changing a rule affects only simulations started afterwards (they freeze their rules at start). */
    @Transactional
    public RuleView update(String id, RuleUpdate update) {
        DetectionRule rule = find(id);
        rule.setEnabled(update.enabled());
        rule.setThreshold(update.threshold());
        rule.setWindowSeconds(update.windowSeconds());
        rule.setBaseScore(update.baseScore());
        rule.setVersion(rule.getVersion() + 1);
        return toView(rules.save(rule));
    }

    private DetectionRule find(String id) {
        return rules.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Règle inconnue."));
    }

    public static RuleView toView(DetectionRule r) {
        return new RuleView(r.getId(), r.getName(), r.getVersion(), r.isEnabled(), r.getEventType(),
                r.getThreshold(), r.getWindowSeconds(), r.getBaseScore());
    }
}
