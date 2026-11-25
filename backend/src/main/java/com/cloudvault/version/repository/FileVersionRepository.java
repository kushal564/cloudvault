package com.cloudvault.version.repository;

import com.cloudvault.version.entity.FileVersion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface FileVersionRepository extends JpaRepository<FileVersion, UUID> {

    List<FileVersion> findByFileIdAndTenantIdOrderByVersionNumberDesc(UUID fileId, UUID tenantId);

    Optional<FileVersion> findByIdAndTenantId(UUID id, UUID tenantId);

    Optional<FileVersion> findByFileIdAndVersionNumber(UUID fileId, int versionNumber);
}
