package com.cybershield.incident.rules;

import com.cybershield.incident.api.Dtos.RuleUpdate;
import com.cybershield.incident.api.Dtos.RuleView;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/rules")
public class RuleController {

    private final RuleService rules;

    public RuleController(RuleService rules) {
        this.rules = rules;
    }

    @GetMapping
    public List<RuleView> list() {
        return rules.list();
    }

    @GetMapping("/{id}")
    public RuleView get(@PathVariable String id) {
        return rules.get(id);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public RuleView update(@PathVariable String id, @Valid @RequestBody RuleUpdate body) {
        return rules.update(id, body);
    }
}
