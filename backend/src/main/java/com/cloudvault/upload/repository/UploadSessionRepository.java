package com.cloudvault.upload.repository;

import com.cloudvault.upload.entity.UploadSession;
import com.cloudvault.upload.entity.UploadStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UploadSessionRepository extends JpaRepository<UploadSession, UUID> {
    Optional<UploadSession> findByIdAndTenantId(UUID id, UUID tenantId);
    List<UploadSession> findByTenantIdOrderByCreatedAtDesc(UUID tenantId);
    List<UploadSession> findByStatusAndExpiresAtBefore(UploadStatus status, Instant cutoff);
}
