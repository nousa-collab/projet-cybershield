package com.cybershield.incident.simulation;

import com.cybershield.incident.api.Dtos.SimulationRequest;
import com.cybershield.incident.api.Dtos.SimulationView;
import com.cybershield.incident.incidents.IncidentController;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/simulations")
public class SimulationController {

    private final SimulationService simulations;

    public SimulationController(SimulationService simulations) {
        this.simulations = simulations;
    }

    @GetMapping
    public List<SimulationView> list() {
        return simulations.list();
    }

    @GetMapping("/{id}")
    public SimulationView get(@PathVariable UUID id) {
        return simulations.get(id);
    }

    @PostMapping
    public ResponseEntity<SimulationView> start(@Valid @RequestBody SimulationRequest body, Authentication auth) {
        SimulationView view = simulations.start(body, IncidentController.actor(auth));
        return ResponseEntity.accepted().location(URI.create("/api/v1/simulations/" + view.id())).body(view);
    }

    /** Specified form: PATCH with {"status": "STOPPED"}. */
    @PatchMapping("/{id}")
    public SimulationView patch(@PathVariable UUID id, @RequestBody Map<String, String> body, Authentication auth) {
        if (!"STOPPED".equals(body.get("status"))) {
            throw new com.cybershield.incident.common.ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                    "status doit valoir STOPPED.");
        }
        return simulations.stop(id, IncidentController.actor(auth));
    }

    /** Frontend form. */
    @PostMapping("/{id}/stop")
    public SimulationView stop(@PathVariable UUID id, Authentication auth) {
        return simulations.stop(id, IncidentController.actor(auth));
    }
}
