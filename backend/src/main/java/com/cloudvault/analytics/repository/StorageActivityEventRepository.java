package com.cloudvault.analytics.repository;

import com.cloudvault.analytics.entity.StorageActivityEvent;
import com.cloudvault.analytics.entity.StorageActivityEventType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public interface StorageActivityEventRepository extends JpaRepository<StorageActivityEvent, UUID> {

    List<StorageActivityEvent> findByTenantIdAndCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByCreatedAtAsc(
            UUID tenantId, Instant since, Instant until);

    boolean existsByTenantIdAndFileIdAndEventType(
            UUID tenantId, UUID fileId, StorageActivityEventType eventType);
}
