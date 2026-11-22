package com.cybershield.simulator.soap;

import com.cybershield.soap.gen.Account;
import com.cybershield.soap.gen.Asset;
import com.cybershield.soap.gen.GetAccountContextRequest;
import com.cybershield.soap.gen.GetAccountContextResponse;
import com.cybershield.soap.gen.GetAssetContextRequest;
import com.cybershield.soap.gen.GetAssetContextResponse;
import com.cybershield.soap.gen.ListBlockedIpsRequest;
import com.cybershield.soap.gen.ListBlockedIpsResponse;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.ws.client.WebServiceClientException;
import org.springframework.ws.client.core.WebServiceTemplate;
import org.springframework.ws.soap.client.SoapFaultClientException;

/** A3: simulator -> resource-service (read-only SOAP calls, circuit breaker, 2 s timeouts). */
@Component
public class ResourceGateway {

    public record AccountCtx(UUID id, boolean privileged) {}
    public record AssetCtx(UUID id, boolean sensitive) {}

    private static final Logger log = LoggerFactory.getLogger(ResourceGateway.class);
    private final WebServiceTemplate ws;

    public ResourceGateway(WebServiceTemplate ws) {
        this.ws = ws;
    }

    @CircuitBreaker(name = "resources", fallbackMethod = "failAccounts")
    public List<AccountCtx> accounts() {
        GetAccountContextResponse r = (GetAccountContextResponse) call(new GetAccountContextRequest());
        return r.getAccount().stream()
                .map((Account a) -> new AccountCtx(UUID.fromString(a.getId()), a.isPrivileged()))
                .sorted((x, y) -> x.id().compareTo(y.id())).toList();
    }

    @CircuitBreaker(name = "resources", fallbackMethod = "failAssets")
    public List<AssetCtx> assets() {
        GetAssetContextResponse r = (GetAssetContextResponse) call(new GetAssetContextRequest());
        return r.getAsset().stream()
                .map((Asset a) -> new AssetCtx(UUID.fromString(a.getId()), a.isSensitive()))
                .sorted((x, y) -> x.id().compareTo(y.id())).toList();
    }

    @CircuitBreaker(name = "resources", fallbackMethod = "failBlocked")
    public List<String> blockedIps() {
        ListBlockedIpsResponse r = (ListBlockedIpsResponse) call(new ListBlockedIpsRequest());
        return List.copyOf(r.getBlockedIp());
    }

    public List<AccountCtx> failAccounts(Throwable t) { throw unavailable(t); }
    public List<AssetCtx> failAssets(Throwable t) { throw unavailable(t); }
    public List<String> failBlocked(Throwable t) { throw unavailable(t); }

    private Object call(Object request) {
        try {
            return ws.marshalSendAndReceive(request);
        } catch (SoapFaultClientException e) {
            throw new ResourceUnavailableException("SOAP fault: " + e.getFaultStringOrReason());
        } catch (WebServiceClientException e) {
            throw new ResourceUnavailableException("resource-service unreachable: " + e.getMessage());
        }
    }

    private static ResourceUnavailableException unavailable(Throwable t) {
        log.warn("resource-service call failed or circuit open: {}", t.toString());
        return new ResourceUnavailableException("resource-service unavailable");
    }
}
