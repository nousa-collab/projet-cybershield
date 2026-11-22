package com.cybershield.incident.responses;

import com.cybershield.incident.api.Dtos.ResponseView;
import com.cybershield.incident.incidents.IncidentController;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/** Canonical paths: /approvals and /reversals. /approve and /revert are kept for the frontend. */
@RestController
@RequestMapping("/api/v1/responses/{id}")
public class ResponseController {

    private final ResponseService responses;

    public ResponseController(ResponseService responses) {
        this.responses = responses;
    }

    @PostMapping({"/approvals", "/approve"})
    public ResponseEntity<ResponseView> approve(@PathVariable UUID id, Authentication auth) {
        ResponseView view = responses.approve(id, IncidentController.actor(auth));
        HttpStatus status = "A_VERIFIER".equals(view.status()) ? HttpStatus.ACCEPTED : HttpStatus.CREATED;
        return ResponseEntity.status(status).body(view);
    }

    @PostMapping({"/reversals", "/revert"})
    public ResponseEntity<ResponseView> revert(@PathVariable UUID id, Authentication auth) {
        ResponseView view = responses.revert(id, IncidentController.actor(auth));
        HttpStatus status = "A_VERIFIER".equals(view.revertStatus()) ? HttpStatus.ACCEPTED : HttpStatus.CREATED;
        return ResponseEntity.status(status).body(view);
    }
}
