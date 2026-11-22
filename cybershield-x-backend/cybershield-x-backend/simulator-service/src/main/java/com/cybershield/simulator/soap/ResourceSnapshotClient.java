package com.cybershield.simulator.soap;

import com.cybershield.simulator.domain.ContextSnapshot;
import com.cybershield.simulator.repo.ContextSnapshotRepository;
import com.cybershield.simulator.soap.ResourceGateway.AccountCtx;
import com.cybershield.simulator.soap.ResourceGateway.AssetCtx;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/** Fresh context when resource-service answers; otherwise the last confirmed snapshot, flagged stale. */
@Service
public class ResourceSnapshotClient {

    public record Snapshot(List<AccountCtx> accounts, List<AssetCtx> assets, List<String> blockedIps) {}

    private static final Logger log = LoggerFactory.getLogger(ResourceSnapshotClient.class);
    private final ResourceGateway gateway;
    private final ContextSnapshotRepository repository;
    private final ObjectMapper json;

    public ResourceSnapshotClient(ResourceGateway gateway, ContextSnapshotRepository repository, ObjectMapper json) {
        this.gateway = gateway;
        this.repository = repository;
        this.json = json;
    }

    public Snapshot current() {
        try {
            Snapshot fresh = new Snapshot(gateway.accounts(), gateway.assets(), gateway.blockedIps());
            repository.save(new ContextSnapshot(1, json.writeValueAsString(fresh), Instant.now()));
            return fresh;
        } catch (ResourceUnavailableException e) {
            log.warn("Using last confirmed context (stale): {}", e.getMessage());
            return stored().orElseThrow(() -> new ResourceUnavailableException(
                    "Aucun contexte SOAP n'a encore été chargé"));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    public Optional<Snapshot> stored() {
        return repository.findById(1).map(c -> {
            try {
                return json.readValue(c.getPayload(), Snapshot.class);
            } catch (JsonProcessingException e) {
                throw new IllegalStateException(e);
            }
        });
    }
}
