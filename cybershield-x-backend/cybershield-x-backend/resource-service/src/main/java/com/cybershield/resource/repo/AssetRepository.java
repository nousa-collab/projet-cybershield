package com.cybershield.resource.repo;

import com.cybershield.resource.domain.Asset;
import java.util.UUID;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AssetRepository extends JpaRepository<Asset, UUID> {
    List<Asset> findAllByOrderByIdAsc();
}
