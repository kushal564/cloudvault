package com.cloudvault.folder.repository;

import com.cloudvault.folder.entity.Folder;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface FolderRepository extends JpaRepository<Folder, UUID> {

    List<Folder> findByTenantIdAndParentFolderIsNullOrderByNameAsc(UUID tenantId);

    List<Folder> findByTenantIdAndParentFolderIdOrderByNameAsc(UUID tenantId, UUID parentFolderId);

    List<Folder> findByTenantIdOrderByNameAsc(UUID tenantId);

    Optional<Folder> findByIdAndTenantId(UUID id, UUID tenantId);

    boolean existsByTenantIdAndParentFolderIdAndName(UUID tenantId, UUID parentFolderId, String name);

    boolean existsByTenantIdAndParentFolderIsNullAndName(UUID tenantId, String name);
}
