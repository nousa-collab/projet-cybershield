package com.cybershield.resource.soap;

import com.cybershield.resource.config.WebServiceConfig;
import com.cybershield.resource.service.ResourceService;
import com.cybershield.soap.gen.Account;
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
import com.cybershield.soap.gen.RevertResponseRequest;
import com.cybershield.soap.gen.RevertResponseResponse;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.ws.server.endpoint.annotation.Endpoint;
import org.springframework.ws.server.endpoint.annotation.PayloadRoot;
import org.springframework.ws.server.endpoint.annotation.RequestPayload;
import org.springframework.ws.server.endpoint.annotation.ResponsePayload;

/** SOAP operations of the resource service (contract: resources.xsd). */
@Endpoint
@Component
public class ResourceEndpoint {

    private final ResourceService service;

    public ResourceEndpoint(ResourceService service) {
        this.service = service;
    }

    @PayloadRoot(namespace = WebServiceConfig.NS, localPart = "GetAccountContextRequest")
    @ResponsePayload
    public GetAccountContextResponse getAccountContext(@RequestPayload GetAccountContextRequest request) {
        GetAccountContextResponse out = new GetAccountContextResponse();
        String id = StringUtils.hasText(request.getAccountId()) ? request.getAccountId() : null;
        for (var a : service.accounts(id)) {
            Account s = new Account();
            s.setId(a.getId().toString());
            s.setName(a.getName());
            s.setEmail(a.getEmail());
            s.setPrivileged(a.isPrivileged());
            s.setEnabled(a.isEnabled());
            s.setVersion(a.getVersion());
            out.getAccount().add(s);
        }
        return out;
    }

    @PayloadRoot(namespace = WebServiceConfig.NS, localPart = "GetAssetContextRequest")
    @ResponsePayload
    public GetAssetContextResponse getAssetContext(@RequestPayload GetAssetContextRequest request) {
        GetAssetContextResponse out = new GetAssetContextResponse();
        String id = StringUtils.hasText(request.getAssetId()) ? request.getAssetId() : null;
        for (var a : service.assets(id)) {
            com.cybershield.soap.gen.Asset s = new com.cybershield.soap.gen.Asset();
            s.setId(a.getId().toString());
            s.setName(a.getName());
            s.setResource(a.getResourceName());
            s.setCriticality(a.getCriticality());
            s.setSensitive(a.isSensitive());
            out.getAsset().add(s);
        }
        return out;
    }

    @PayloadRoot(namespace = WebServiceConfig.NS, localPart = "ListBlockedIpsRequest")
    @ResponsePayload
    public ListBlockedIpsResponse listBlockedIps(@RequestPayload ListBlockedIpsRequest request) {
        ListBlockedIpsResponse out = new ListBlockedIpsResponse();
        out.getBlockedIp().addAll(service.blockedIps());
        return out;
    }

    @PayloadRoot(namespace = WebServiceConfig.NS, localPart = "ExecuteResponseRequest")
    @ResponsePayload
    public ExecuteResponseResponse executeResponse(@RequestPayload ExecuteResponseRequest request) {
        ExecuteResponseResponse out = new ExecuteResponseResponse();
        out.setResult(toSoap(service.execute(
                UUID.fromString(request.getOperationId()), request.getResponseType(), request.getTargetId())));
        return out;
    }

    @PayloadRoot(namespace = WebServiceConfig.NS, localPart = "GetOperationStatusRequest")
    @ResponsePayload
    public GetOperationStatusResponse getOperationStatus(@RequestPayload GetOperationStatusRequest request) {
        GetOperationStatusResponse out = new GetOperationStatusResponse();
        out.setResult(toSoap(service.status(UUID.fromString(request.getOperationId()))));
        return out;
    }

    @PayloadRoot(namespace = WebServiceConfig.NS, localPart = "RevertResponseRequest")
    @ResponsePayload
    public RevertResponseResponse revertResponse(@RequestPayload RevertResponseRequest request) {
        RevertResponseResponse out = new RevertResponseResponse();
        out.setResult(toSoap(service.revert(
                UUID.fromString(request.getOperationId()),
                UUID.fromString(request.getOriginalOperationId()),
                request.getExpectedVersion())));
        return out;
    }

    private static com.cybershield.soap.gen.OperationResult toSoap(ResourceService.OperationResult r) {
        com.cybershield.soap.gen.OperationResult s = new com.cybershield.soap.gen.OperationResult();
        s.setOperationId(r.operationId());
        s.setStatus(r.status());
        s.setPreviousState(r.previousState());
        s.setTargetVersion(r.targetVersion());
        s.setMessage(r.message());
        return s;
    }
}
