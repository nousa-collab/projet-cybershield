package com.cybershield.incident.incidents;

import com.cybershield.incident.api.Dtos.IncidentView;
import com.cybershield.incident.api.Dtos.PageView;
import com.cybershield.incident.api.Dtos.ResponseRequest;
import com.cybershield.incident.api.Dtos.ResponseView;
import com.cybershield.incident.responses.ResponseService;
import java.net.URI;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/incidents")
public class IncidentController {

    private final IncidentService incidents;
    private final ResponseService responses;

    public IncidentController(IncidentService incidents, ResponseService responses) {
        this.incidents = incidents;
        this.responses = responses;
    }

    /** Accept: text/csv on this path exports the filtered incidents (F10). */
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public PageView<IncidentView> list(@RequestParam Map<String, String> params) {
        return incidents.list(params, parseInt(params.get("page"), 1), parseInt(params.get("pageSize"), 25));
    }

    @GetMapping(produces = "text/csv")
    public ResponseEntity<String> exportCsv(@RequestParam Map<String, String> params) {
        return csv(params);
    }

    @GetMapping("/export")
    public ResponseEntity<String> export(@RequestParam Map<String, String> params) {
        return csv(params);
    }

    @GetMapping("/{id}")
    public IncidentView get(@PathVariable UUID id) {
        return incidents.get(id);
    }

    @PatchMapping("/{id}")
    public IncidentView patch(@PathVariable UUID id, @RequestBody Map<String, Object> body, Authentication auth) {
        return incidents.patch(id, body, actor(auth));
    }

    @PostMapping("/{id}/responses")
    public ResponseEntity<ResponseView> propose(@PathVariable UUID id, @Valid @RequestBody ResponseRequest body,
                                                Authentication auth) {
        ResponseView created = responses.propose(id, body, actor(auth));
        return ResponseEntity.created(URI.create("/api/v1/responses/" + created.id())).body(created);
    }

    private ResponseEntity<String> csv(Map<String, String> params) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .header("Content-Disposition", "attachment; filename=\"incidents.csv\"")
                .body(incidents.exportCsv(params));
    }

    public static UUID actor(Authentication auth) {
        return UUID.fromString(auth.getName());
    }

    static int parseInt(String value, int fallback) {
        try {
            return value == null ? fallback : Integer.parseInt(value);
        } catch (NumberFormatException e) {
            return fallback;
        }
    }
}
