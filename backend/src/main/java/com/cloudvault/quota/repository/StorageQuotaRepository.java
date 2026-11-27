package com.cloudvault.quota.repository;

import com.cloudvault.quota.entity.StorageQuota;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface StorageQuotaRepository extends JpaRepository<StorageQuota, UUID> {

    Optional<StorageQuota> findByTenantId(UUID tenantId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT sq FROM StorageQuota sq WHERE sq.tenant.id = :tenantId")
    Optional<StorageQuota> findForUpdateByTenantId(@Param("tenantId") UUID tenantId);

    @Modifying
    @Query("UPDATE StorageQuota sq SET sq.reservedStorageBytes = sq.reservedStorageBytes + :bytes " +
           "WHERE sq.tenant.id = :tenantId AND (sq.usedStorageBytes + sq.reservedStorageBytes + :bytes) <= sq.maxStorageBytes")
    int atomicReserveQuota(@Param("tenantId") UUID tenantId, @Param("bytes") long bytes);

    @Modifying
    @Query("UPDATE StorageQuota sq SET sq.reservedStorageBytes = CASE WHEN sq.reservedStorageBytes >= :reservedBytes THEN sq.reservedStorageBytes - :reservedBytes ELSE 0 END, " +
           "sq.usedStorageBytes = sq.usedStorageBytes + :committedBytes, " +
           "sq.totalFiles = sq.totalFiles + 1, " +
           "sq.totalUploads = sq.totalUploads + 1 " +
           "WHERE sq.tenant.id = :tenantId")
    int atomicCommitQuota(@Param("tenantId") UUID tenantId,
                          @Param("reservedBytes") long reservedBytes,
                          @Param("committedBytes") long committedBytes);

    @Modifying
    @Query("UPDATE StorageQuota sq SET sq.usedStorageBytes = sq.usedStorageBytes + :bytes, " +
           "sq.totalFiles = sq.totalFiles + 1 " +
           "WHERE sq.tenant.id = :tenantId")
    int atomicRestoreUsedStorage(@Param("tenantId") UUID tenantId, @Param("bytes") long bytes);

    @Modifying
    @Query("UPDATE StorageQuota sq SET sq.reservedStorageBytes = CASE WHEN sq.reservedStorageBytes >= :bytes THEN sq.reservedStorageBytes - :bytes ELSE 0 END " +
           "WHERE sq.tenant.id = :tenantId")
    int atomicReleaseQuota(@Param("tenantId") UUID tenantId, @Param("bytes") long bytes);

    @Modifying
    @Query("UPDATE StorageQuota sq SET sq.usedStorageBytes = CASE WHEN sq.usedStorageBytes >= :bytes THEN sq.usedStorageBytes - :bytes ELSE 0 END, " +
           "sq.totalFiles = CASE WHEN sq.totalFiles > 0 THEN sq.totalFiles - 1 ELSE 0 END " +
           "WHERE sq.tenant.id = :tenantId")
    int atomicReleaseUsedStorage(@Param("tenantId") UUID tenantId, @Param("bytes") long bytes);

    @Modifying
    @Query("UPDATE StorageQuota sq SET sq.totalDownloads = sq.totalDownloads + 1 WHERE sq.tenant.id = :tenantId")
    void incrementDownloadCount(@Param("tenantId") UUID tenantId);
}
