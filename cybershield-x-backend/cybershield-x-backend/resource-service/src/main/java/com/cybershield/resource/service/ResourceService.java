package com.cybershield.resource.service;

import com.cybershield.resource.domain.Asset;
import com.cybershield.resource.domain.BlockedIp;
import com.cybershield.resource.domain.MonitoredAccount;
import com.cybershield.resource.domain.SoapOperation;
import com.cybershield.resource.repo.AccountRepository;
import com.cybershield.resource.repo.AssetRepository;
import com.cybershield.resource.repo.BlockedIpRepository;
import com.cybershield.resource.repo.SoapOperationRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * State of the virtual company. ExecuteResponse and RevertResponse are idempotent on operationId,
 * and a revert checks the target version before restoring the previous state.
 */
@Service
public class ResourceService {

    public static final String ACCOUNT_SUSPEND = "ACCOUNT_SUSPEND";
    public static final String IP_BLOCK = "IP_BLOCK";

    public record OperationResult(String operationId, String status, boolean previousState,
                                  long targetVersion, String message) {}

    private final AccountRepository accounts;
    private final AssetRepository assets;
    private final BlockedIpRepository blockedIps;
    private final SoapOperationRepository operations;

    public ResourceService(AccountRepository accounts, AssetRepository assets,
                           BlockedIpRepository blockedIps, SoapOperationRepository operations) {
        this.accounts = accounts;
        this.assets = assets;
        this.blockedIps = blockedIps;
        this.operations = operations;
    }

    @Transactional(readOnly = true)
    public List<MonitoredAccount> accounts(String id) {
        if (id == null) {
            return accounts.findAllByOrderByIdAsc();
        }
        return List.of(findAccount(id));
    }

    @Transactional(readOnly = true)
    public List<Asset> assets(String id) {
        if (id == null) {
            return assets.findAllByOrderByIdAsc();
        }
        return List.of(assets.findById(parse(id, "asset"))
                .orElseThrow(() -> new ResourceFaultException("UnknownTarget", "Unknown asset " + id)));
    }

    @Transactional(readOnly = true)
    public List<String> blockedIps() {
        return blockedIps.findAll().stream().filter(BlockedIp::isBlocked).map(BlockedIp::getIp).sorted().toList();
    }

    @Transactional
    public OperationResult execute(UUID operationId, String responseType, String targetId) {
        var existing = operations.findById(operationId);
        if (existing.isPresent()) {
            return replay(existing.get(), responseType, targetId);
        }
        boolean previous;
        long version;
        switch (responseType) {
            case ACCOUNT_SUSPEND -> {
                MonitoredAccount account = findAccount(targetId);
                previous = account.isEnabled();
                account.setEnabled(false);
                version = accounts.saveAndFlush(account).getVersion();
            }
            case IP_BLOCK -> {
                BlockedIp ip = blockedIps.findById(targetId).orElseGet(() -> new BlockedIp(targetId));
                previous = ip.isBlocked();
                ip.setBlocked(true);
                version = blockedIps.saveAndFlush(ip).getVersion();
            }
            default -> throw new ResourceFaultException("InvalidRequest", "Unsupported responseType " + responseType);
        }
        operations.save(new SoapOperation(operationId, "EXECUTE", responseType, targetId,
                null, null, previous, "SUCCESS", version, "Executed"));
        return new OperationResult(operationId.toString(), "SUCCESS", previous, version, "Executed");
    }

    @Transactional(readOnly = true)
    public OperationResult status(UUID operationId) {
        SoapOperation op = operations.findById(operationId)
                .orElseThrow(() -> new ResourceFaultException("UnknownTarget", "Unknown operation " + operationId));
        return toResult(op);
    }

    @Transactional(noRollbackFor = ResourceFaultException.class)
    public OperationResult revert(UUID operationId, UUID originalOperationId, long expectedVersion) {
        var existing = operations.findById(operationId);
        if (existing.isPresent()) {
            if (originalOperationId.equals(existing.get().getOriginalOperationId())) {
                return toResult(existing.get());
            }
            throw new ResourceFaultException("StateConflict", "operationId already used for another request");
        }
        SoapOperation original = operations.findById(originalOperationId)
                .orElseThrow(() -> new ResourceFaultException("UnknownTarget", "Unknown original operation"));
        if (!"EXECUTE".equals(original.getKind()) || !"SUCCESS".equals(original.getStatus())) {
            throw new ResourceFaultException("InvalidRequest", "Original operation is not reversible");
        }
        if (operations.existsByOriginalOperationIdAndStatus(originalOperationId, "SUCCESS")) {
            throw new ResourceFaultException("StateConflict", "Operation already reverted");
        }
        long current = currentVersion(original.getResponseType(), original.getTargetId());
        if (current != expectedVersion) {
            operations.save(new SoapOperation(operationId, "REVERT", original.getResponseType(),
                    original.getTargetId(), originalOperationId, expectedVersion, original.isPreviousState(),
                    "CONFLICT", current, "Target version changed"));
            throw new ResourceFaultException("StateConflict",
                    "Target version is " + current + ", expected " + expectedVersion);
        }
        long version;
        if (ACCOUNT_SUSPEND.equals(original.getResponseType())) {
            MonitoredAccount account = findAccount(original.getTargetId());
            account.setEnabled(original.isPreviousState());
            version = accounts.saveAndFlush(account).getVersion();
        } else {
            BlockedIp ip = blockedIps.findById(original.getTargetId())
                    .orElseThrow(() -> new ResourceFaultException("UnknownTarget", "Unknown IP"));
            ip.setBlocked(original.isPreviousState());
            version = blockedIps.saveAndFlush(ip).getVersion();
        }
        SoapOperation revert = new SoapOperation(operationId, "REVERT", original.getResponseType(),
                original.getTargetId(), originalOperationId, expectedVersion, original.isPreviousState(),
                "SUCCESS", version, "Reverted");
        operations.save(revert);
        return toResult(revert);
    }

    private OperationResult replay(SoapOperation op, String responseType, String targetId) {
        if (!op.getResponseType().equals(responseType) || !op.getTargetId().equals(targetId)) {
            throw new ResourceFaultException("StateConflict", "operationId reused with different content");
        }
        return toResult(op);
    }

    private static OperationResult toResult(SoapOperation op) {
        return new OperationResult(op.getOperationId().toString(), op.getStatus(), op.isPreviousState(),
                op.getResultVersion(), op.getMessage());
    }

    private long currentVersion(String type, String target) {
        if (ACCOUNT_SUSPEND.equals(type)) {
            return findAccount(target).getVersion();
        }
        return blockedIps.findById(target).map(BlockedIp::getVersion).orElse(0L);
    }

    private MonitoredAccount findAccount(String id) {
        return accounts.findById(parse(id, "account"))
                .orElseThrow(() -> new ResourceFaultException("UnknownTarget", "Unknown account " + id));
    }

    private static UUID parse(String id, String kind) {
        if (!StringUtils.hasText(id)) {
            throw new ResourceFaultException("InvalidRequest", "Missing " + kind + " identifier");
        }
        try {
            return UUID.fromString(id);
        } catch (IllegalArgumentException e) {
            throw new ResourceFaultException("InvalidRequest", "Malformed " + kind + " identifier");
        }
    }
}
