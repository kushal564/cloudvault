package com.cloudvault.quota.service;

import com.cloudvault.common.exception.QuotaExceededException;
import com.cloudvault.common.exception.ResourceNotFoundException;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.quota.dto.StorageUsageResponse;
import com.cloudvault.quota.entity.StorageQuota;
import com.cloudvault.quota.repository.StorageQuotaRepository;
import com.cloudvault.tenant.entity.SubscriptionPlan;
import com.cloudvault.tenant.entity.Tenant;
import com.cloudvault.tenant.repository.TenantRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class QuotaService {

    private final StorageQuotaRepository quotaRepository;
    private final TenantRepository tenantRepository;
    private final FileRepository fileRepository;

    @Transactional
    public StorageQuota initQuotaForTenant(Tenant tenant, SubscriptionPlan plan) {
        StorageQuota quota = StorageQuota.builder()
                .tenant(tenant)
                .maxStorageBytes(plan.getMaxStorageBytes())
                .usedStorageBytes(0L)
                .reservedStorageBytes(0L)
                .totalFiles(0L)
                .totalUploads(0L)
                .totalDownloads(0L)
                .build();
        return quotaRepository.save(quota);
    }

    @Transactional(readOnly = true)
    public StorageUsageResponse getStorageUsage(UUID tenantId) {
        StorageQuota quota = quotaRepository.findByTenantId(tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Storage quota not found for tenant: " + tenantId));

        double rawPct = quota.getMaxStorageBytes() > 0
                ? ((double) quota.getUsedStorageBytes() / (double) quota.getMaxStorageBytes()) * 100.0
                : 0.0;

        // Accurate decimal percentage avoiding premature rounding to 0.0%
        double usagePercentage = Math.round(rawPct * 100.0) / 100.0;
        if (rawPct > 0.0 && usagePercentage == 0.0) {
            usagePercentage = Math.round(rawPct * 1000.0) / 1000.0;
            if (usagePercentage == 0.0) {
                usagePercentage = 0.01;
            }
        }

        // Active non-deleted files belonging to the authenticated tenant
        long activeFiles = fileRepository.countByTenantIdAndIsDeletedFalse(tenantId);

        return StorageUsageResponse.builder()
                .tenantId(tenantId)
                .maxStorageBytes(quota.getMaxStorageBytes())
                .usedStorageBytes(quota.getUsedStorageBytes())
                .reservedStorageBytes(quota.getReservedStorageBytes())
                .availableStorageBytes(quota.getAvailableStorageBytes())
                .usagePercentage(usagePercentage)
                .totalFiles(activeFiles)
                .totalUploads(quota.getTotalUploads())
                .totalDownloads(quota.getTotalDownloads())
                .build();
    }

    @Transactional
    public void reserveQuota(UUID tenantId, long bytes) {
        int updated = quotaRepository.atomicReserveQuota(tenantId, bytes);
        if (updated == 0) {
            // Self-healing check: if quota row was missing, initialize it
            if (quotaRepository.findByTenantId(tenantId).isEmpty()) {
                Tenant tenant = tenantRepository.findById(tenantId).orElse(null);
                if (tenant != null) {
                    initQuotaForTenant(tenant, tenant.getPlan());
                    updated = quotaRepository.atomicReserveQuota(tenantId, bytes);
                }
            }
            if (updated == 0) {
                StorageUsageResponse usage = getStorageUsage(tenantId);
                throw new QuotaExceededException(
                        String.format("Storage quota exceeded. Requested: %d bytes, Available: %d bytes, Limit: %d bytes",
                                bytes, usage.getAvailableStorageBytes(), usage.getMaxStorageBytes()));
            }
        }
        log.info("Reserved {} bytes for tenant {}", bytes, tenantId);
    }

    @Transactional
    public void commitQuota(UUID tenantId, long bytes) {
        if (quotaRepository.findByTenantId(tenantId).isEmpty()) {
            Tenant tenant = tenantRepository.findById(tenantId).orElse(null);
            if (tenant != null) {
                initQuotaForTenant(tenant, tenant.getPlan());
            }
        }
        quotaRepository.atomicCommitQuota(tenantId, bytes);
        log.info("Committed {} bytes for tenant {}", bytes, tenantId);
    }

    @Transactional
    public void releaseQuota(UUID tenantId, long bytes) {
        quotaRepository.atomicReleaseQuota(tenantId, bytes);
        log.info("Released reserved {} bytes for tenant {}", bytes, tenantId);
    }

    @Transactional
    public void releaseUsedStorage(UUID tenantId, long bytes) {
        quotaRepository.atomicReleaseUsedStorage(tenantId, bytes);
        log.info("Released used {} bytes for tenant {}", bytes, tenantId);
    }

    @Transactional
    public void incrementDownloads(UUID tenantId) {
        quotaRepository.incrementDownloadCount(tenantId);
    }
}
