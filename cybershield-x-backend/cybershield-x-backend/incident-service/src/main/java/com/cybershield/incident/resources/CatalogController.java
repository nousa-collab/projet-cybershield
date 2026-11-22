package com.cybershield.incident.resources;

import com.cybershield.incident.api.Dtos.AccountView;
import com.cybershield.incident.api.Dtos.AssetView;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Inventory read through SOAP (A2). Returns 503 with a body when resource-service is down. */
@RestController
@RequestMapping("/api/v1")
public class CatalogController {

    private final ResourceClient resources;

    public CatalogController(ResourceClient resources) {
        this.resources = resources;
    }

    @GetMapping("/accounts")
    public List<AccountView> accounts() {
        return resources.accounts().stream().map(a -> new AccountView(a.getId(), a.getName(), a.getEmail(),
                a.isPrivileged(), a.isEnabled(), a.getVersion())).toList();
    }

    @GetMapping("/assets")
    public List<AssetView> assets() {
        return resources.assets().stream().map(a -> new AssetView(a.getId(), a.getName(), a.getResource(),
                a.getCriticality(), a.isSensitive())).toList();
    }

    @GetMapping("/blocked-ips")
    public List<String> blockedIps() {
        return resources.blockedIps();
    }
}
