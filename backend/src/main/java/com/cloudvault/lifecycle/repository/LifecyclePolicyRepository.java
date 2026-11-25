package com.cloudvault.lifecycle.repository;

import com.cloudvault.lifecycle.entity.LifecyclePolicy;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface LifecyclePolicyRepository extends JpaRepository<LifecyclePolicy, UUID> {
    List<LifecyclePolicy> findByTenantIdOrderByCreatedAtDesc(UUID tenantId);
    Optional<LifecyclePolicy> findByIdAndTenantId(UUID id, UUID tenantId);
}
