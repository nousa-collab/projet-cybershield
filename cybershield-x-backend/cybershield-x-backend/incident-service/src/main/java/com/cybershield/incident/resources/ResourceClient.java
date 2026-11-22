package com.cybershield.incident.resources;

import com.cybershield.soap.gen.Account;
import com.cybershield.soap.gen.Asset;
import com.cybershield.soap.gen.ExecuteResponseRequest;
import com.cybershield.soap.gen.ExecuteResponseResponse;
import com.cybershield.soap.gen.GetAccountContextRequest;
import com.cybershield.soap.gen.GetAccountContextResponse;
import com.cybershield.soap.gen.GetAssetContextRequest;
import com.cybershield.soap.gen.GetAssetContextResponse;
import com.cybershield.soap.gen.GetOperationStatusRequest;
import com.cybershield.soap.gen.GetOperationStatusResponse;
import com.cybershield.soap.gen.ListBlockedIpsRequest;
import com.cybershield.soap.gen.ListBlockedIpsResponse;
import com.cybershield.soap.gen.OperationResult;
import com.cybershield.soap.gen.RevertResponseRequest;
import com.cybershield.soap.gen.RevertResponseResponse;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import io.github.resilience4j.retry.annotation.Retry;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.ws.client.WebServiceClientException;
import org.springframework.ws.client.core.WebServiceTemplate;
import org.springframework.ws.soap.client.SoapFaultClientException;

/**
 * A2: core -> resource-service over SOAP. Connection timeout 1 s, read timeout 2 s, retry for transport errors,
 * circuit breaker on the resources instance. Faults are rethrown by the fallbacks; they are not masked.
 */
@Component
public class ResourceClient {

    private static final Logger log = LoggerFactory.getLogger(ResourceClient.class);
    private final WebServiceTemplate ws;

    public ResourceClient(WebServiceTemplate ws) {
        this.ws = ws;
    }

    @CircuitBreaker(name = "resources", fallbackMethod = "privilegedFallback")
    @Retry(name = "resources")
    public Optional<Boolean> isPrivileged(UUID accountId) {
        GetAccountContextRequest req = new GetAccountContextRequest();
        req.setAccountId(accountId.toString());
        GetAccountContextResponse resp = (GetAccountContextResponse) call(req);
        return resp.getAccount().stream().findFirst().map(Account::isPrivileged);
    }

    @CircuitBreaker(name = "resources", fallbackMethod = "criticalFallback")
    @Retry(name = "resources")
    public Optional<Boolean> isCritical(UUID assetId) {
        GetAssetContextRequest req = new GetAssetContextRequest();
        req.setAssetId(assetId.toString());
        GetAssetContextResponse resp = (GetAssetContextResponse) call(req);
        return resp.getAsset().stream().findFirst().map(a -> "CRITICAL".equals(a.getCriticality()));
    }

    /** Asset id -> sensitive flag, frozen into the simulation at launch. */
    @CircuitBreaker(name = "resources", fallbackMethod = "sensitivityFallback")
    @Retry(name = "resources")
    public Map<String, Boolean> sensitivityByAsset() {
        GetAssetContextResponse resp = (GetAssetContextResponse) call(new GetAssetContextRequest());
        return resp.getAsset().stream().collect(Collectors.toMap(Asset::getId, Asset::isSensitive));
    }

    @CircuitBreaker(name = "resources", fallbackMethod = "accountsFallback")
    @Retry(name = "resources")
    public List<Account> accounts() {
        return ((GetAccountContextResponse) call(new GetAccountContextRequest())).getAccount();
    }

    @CircuitBreaker(name = "resources", fallbackMethod = "assetsFallback")
    @Retry(name = "resources")
    public List<Asset> assets() {
        return ((GetAssetContextResponse) call(new GetAssetContextRequest())).getAsset();
    }

    @CircuitBreaker(name = "resources", fallbackMethod = "blockedIpsFallback")
    @Retry(name = "resources")
    public List<String> blockedIps() {
        return ((ListBlockedIpsResponse) call(new ListBlockedIpsRequest())).getBlockedIp();
    }

    /** ExecuteResponse is idempotent on operationId, so retrying the same request is safe. */
    @CircuitBreaker(name = "resources", fallbackMethod = "executeFallback")
    @Retry(name = "resources")
    public ResourceResult execute(UUID operationId, String type, String targetId) {
        ExecuteResponseRequest req = new ExecuteResponseRequest();
        req.setOperationId(operationId.toString());
        req.setResponseType(type);
        req.setTargetId(targetId);
        return toResult(((ExecuteResponseResponse) call(req)).getResult());
    }

    @CircuitBreaker(name = "resources", fallbackMethod = "statusFallback")
    @Retry(name = "resources")
    public ResourceResult status(UUID operationId) {
        GetOperationStatusRequest req = new GetOperationStatusRequest();
        req.setOperationId(operationId.toString());
        return toResult(((GetOperationStatusResponse) call(req)).getResult());
    }

    @CircuitBreaker(name = "resources", fallbackMethod = "revertFallback")
    @Retry(name = "resources")
    public ResourceResult revert(UUID operationId, UUID originalOperationId, long expectedVersion) {
        RevertResponseRequest req = new RevertResponseRequest();
        req.setOperationId(operationId.toString());
        req.setOriginalOperationId(originalOperationId.toString());
        req.setExpectedVersion(expectedVersion);
        return toResult(((RevertResponseResponse) call(req)).getResult());
    }

    public Optional<Boolean> privilegedFallback(UUID accountId, Throwable t) {
        return degrade("privileged", t);
    }

    public Optional<Boolean> criticalFallback(UUID assetId, Throwable t) {
        return degrade("critical", t);
    }

    public ResourceResult executeFallback(UUID operationId, String type, String targetId, Throwable t) {
        throw rethrow(t);
    }

    public ResourceResult statusFallback(UUID operationId, Throwable t) {
        throw rethrow(t);
    }

    public ResourceResult revertFallback(UUID operationId, UUID originalOperationId, long expectedVersion, Throwable t) {
        throw rethrow(t);
    }

    public List<String> blockedIpsFallback(Throwable t) {
        throw rethrow(t);
    }

    public Map<String, Boolean> sensitivityFallback(Throwable t) {
        throw rethrow(t);
    }

    public List<Account> accountsFallback(Throwable t) {
        throw rethrow(t);
    }

    public List<Asset> assetsFallback(Throwable t) {
        throw rethrow(t);
    }

    private static RuntimeException rethrow(Throwable t) {
        if (t instanceof ResourceFaultException f) {
            return f;
        }
        return new ResourceUnavailableException("resource-service indisponible : " + t.getMessage());
    }

    private static Optional<Boolean> degrade(String what, Throwable t) {
        if (t instanceof ResourceFaultException) {
            return Optional.empty();
        }
        log.warn("Context lookup ({}) unavailable: {}", what, t.toString());
        return Optional.empty();
    }

    private Object call(Object request) {
        try {
            return ws.marshalSendAndReceive(request);
        } catch (SoapFaultClientException e) {
            String text = e.getFaultStringOrReason();
            int colon = text.indexOf(':');
            String type = colon > 0 ? text.substring(0, colon) : "Server";
            throw new ResourceFaultException(type, colon > 0 ? text.substring(colon + 1).trim() : text);
        } catch (WebServiceClientException e) {
            throw new ResourceUnavailableException("resource-service injoignable : " + e.getMessage());
        }
    }

    private static ResourceResult toResult(OperationResult r) {
        return new ResourceResult(r.getOperationId(), r.getStatus(), r.isPreviousState(), r.getTargetVersion(),
                r.getMessage());
    }
}
