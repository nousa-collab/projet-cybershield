package com.cybershield.resource.repo;

import com.cybershield.resource.domain.BlockedIp;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BlockedIpRepository extends JpaRepository<BlockedIp, String> {
}
