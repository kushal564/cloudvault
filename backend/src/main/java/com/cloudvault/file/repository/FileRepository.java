package com.cloudvault.file.repository;

import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.file.entity.FileStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface FileRepository extends JpaRepository<FileRecord, UUID>, JpaSpecificationExecutor<FileRecord> {

    Optional<FileRecord> findByIdAndTenantId(UUID id, UUID tenantId);

    Optional<FileRecord> findByIdAndTenantIdAndIsDeletedFalse(UUID id, UUID tenantId);

    Page<FileRecord> findByTenantIdAndIsDeletedFalse(UUID tenantId, Pageable pageable);

    Page<FileRecord> findByTenantIdAndFolderIdAndIsDeletedFalse(UUID tenantId, UUID folderId, Pageable pageable);

    Page<FileRecord> findByTenantIdAndFolderIsNullAndIsDeletedFalse(UUID tenantId, Pageable pageable);

    List<FileRecord> findByTenantIdAndChecksumAndIsDeletedFalse(UUID tenantId, String checksum);

    List<FileRecord> findByTenantIdAndIsDeletedTrueOrderByDeletedAtDesc(UUID tenantId);

    @Query("SELECT f FROM FileRecord f WHERE f.tenant.id = :tenantId AND f.isDeleted = false " +
           "AND (:query IS NULL OR LOWER(f.originalFilename) LIKE LOWER(CONCAT('%', :query, '%'))) " +
           "AND (:folderId IS NULL OR f.folder.id = :folderId) " +
           "AND (:contentType IS NULL OR f.contentType LIKE CONCAT('%', :contentType, '%')) " +
           "AND ((:status IS NULL AND f.fileStatus IN (com.cloudvault.file.entity.FileStatus.AVAILABLE, com.cloudvault.file.entity.FileStatus.PROCESSING, com.cloudvault.file.entity.FileStatus.COMPLETED)) OR f.fileStatus = :status)")
    Page<FileRecord> searchFiles(
            @Param("tenantId") UUID tenantId,
            @Param("query") String query,
            @Param("folderId") UUID folderId,
            @Param("contentType") String contentType,
            @Param("status") FileStatus status,
            Pageable pageable);

    @Query("SELECT f FROM FileRecord f WHERE f.tenant.id = :tenantId AND f.isDeleted = false " +
           "AND f.folder IS NULL " +
           "AND (:query IS NULL OR LOWER(f.originalFilename) LIKE LOWER(CONCAT('%', :query, '%'))) " +
           "AND (:contentType IS NULL OR f.contentType LIKE CONCAT('%', :contentType, '%')) " +
           "AND ((:status IS NULL AND f.fileStatus IN (com.cloudvault.file.entity.FileStatus.AVAILABLE, com.cloudvault.file.entity.FileStatus.PROCESSING, com.cloudvault.file.entity.FileStatus.COMPLETED)) OR f.fileStatus = :status)")
    Page<FileRecord> searchRootFiles(
            @Param("tenantId") UUID tenantId,
            @Param("query") String query,
            @Param("contentType") String contentType,
            @Param("status") FileStatus status,
            Pageable pageable);

    @Query("SELECT COUNT(f), COALESCE(SUM(f.fileSize), 0) FROM FileRecord f WHERE f.folder.id = :folderId AND f.tenant.id = :tenantId AND f.isDeleted = false")
    List<Object[]> getFolderStats(@Param("tenantId") UUID tenantId, @Param("folderId") UUID folderId);

    @Query("SELECT f.folder.id, COUNT(f), COALESCE(SUM(f.fileSize), 0) FROM FileRecord f " +
           "WHERE f.tenant.id = :tenantId AND f.folder.id IN :folderIds AND f.isDeleted = false " +
           "GROUP BY f.folder.id")
    List<Object[]> getFoldersStatsBatch(@Param("tenantId") UUID tenantId, @Param("folderIds") List<UUID> folderIds);

    @Query("SELECT f FROM FileRecord f WHERE f.tenant.id = :tenantId " +
           "AND f.fileStatus IN (com.cloudvault.file.entity.FileStatus.AVAILABLE, com.cloudvault.file.entity.FileStatus.PROCESSING, com.cloudvault.file.entity.FileStatus.COMPLETED) " +
           "AND f.createdAt >= :since")
    List<FileRecord> findSuccessfulUploadsSince(@Param("tenantId") UUID tenantId, @Param("since") Instant since);

    List<FileRecord> findByIsDeletedTrue();

    @Query("SELECT f FROM FileRecord f WHERE f.isDeleted = true AND f.deletedAt < :cutoff")
    List<FileRecord> findSoftDeletedFilesOlderThan(@Param("cutoff") Instant cutoff);

    @Query("SELECT f FROM FileRecord f WHERE f.isDeleted = false AND f.isArchived = false AND f.updatedAt < :cutoff")
    List<FileRecord> findFilesEligibleForArchival(@Param("cutoff") Instant cutoff);

    @Query("SELECT f.contentType, COUNT(f), SUM(f.fileSize) FROM FileRecord f " +
           "WHERE f.tenant.id = :tenantId AND f.isDeleted = false " +
           "AND f.fileStatus IN (com.cloudvault.file.entity.FileStatus.AVAILABLE, com.cloudvault.file.entity.FileStatus.PROCESSING, com.cloudvault.file.entity.FileStatus.COMPLETED) " +
           "GROUP BY f.contentType")
    List<Object[]> getFileStatsByContentType(@Param("tenantId") UUID tenantId);

    @Query("SELECT f FROM FileRecord f WHERE f.tenant.id = :tenantId AND f.isDeleted = false " +
           "AND f.fileStatus IN (com.cloudvault.file.entity.FileStatus.AVAILABLE, com.cloudvault.file.entity.FileStatus.PROCESSING, com.cloudvault.file.entity.FileStatus.COMPLETED) " +
           "ORDER BY f.fileSize DESC")
    List<FileRecord> findTop10ByTenantIdAndIsDeletedFalseOrderByFileSizeDesc(@Param("tenantId") UUID tenantId);

    List<FileRecord> findTop10ByTenantIdAndIsDeletedFalseOrderByCreatedAtDesc(UUID tenantId);

    long countByTenantIdAndIsDeletedFalse(UUID tenantId);

    long countByTenantIdAndIsDeletedFalseAndFileStatusIn(UUID tenantId, java.util.Collection<FileStatus> statuses);
}
