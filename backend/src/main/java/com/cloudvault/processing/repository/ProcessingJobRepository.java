package com.cloudvault.processing.repository;

import com.cloudvault.processing.entity.ProcessingJob;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ProcessingJobRepository extends JpaRepository<ProcessingJob, UUID> {
    List<ProcessingJob> findByFileIdOrderByCreatedAtDesc(UUID fileId);
    Optional<ProcessingJob> findTopByFileIdOrderByCreatedAtDesc(UUID fileId);
    List<ProcessingJob> findByTenantIdOrderByCreatedAtDesc(UUID tenantId);
}
