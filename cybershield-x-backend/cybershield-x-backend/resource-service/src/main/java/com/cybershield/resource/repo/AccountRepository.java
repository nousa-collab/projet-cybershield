package com.cybershield.resource.repo;

import com.cybershield.resource.domain.MonitoredAccount;
import java.util.UUID;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AccountRepository extends JpaRepository<MonitoredAccount, UUID> {
    List<MonitoredAccount> findAllByOrderByIdAsc();
}
