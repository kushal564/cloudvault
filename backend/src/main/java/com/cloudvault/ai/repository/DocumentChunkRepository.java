package com.cloudvault.ai.repository;

import com.cloudvault.ai.entity.DocumentChunk;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface DocumentChunkRepository extends JpaRepository<DocumentChunk, UUID> {

    @Query("SELECT c FROM DocumentChunk c JOIN FETCH c.file WHERE c.tenant.id = :tenantId")
    List<DocumentChunk> findByTenantIdWithFile(@Param("tenantId") UUID tenantId);

    @Query("SELECT c FROM DocumentChunk c JOIN FETCH c.file WHERE c.tenant.id = :tenantId AND c.file.id = :fileId ORDER BY c.chunkIndex ASC")
    List<DocumentChunk> findByTenantIdAndFileId(@Param("tenantId") UUID tenantId, @Param("fileId") UUID fileId);

    long countByTenantId(UUID tenantId);

    @Modifying
    @Query("DELETE FROM DocumentChunk c WHERE c.file.id = :fileId")
    void deleteByFileId(@Param("fileId") UUID fileId);
}
