package com.cloudvault.quota.service;

import com.cloudvault.file.entity.FileStatus;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.quota.dto.StorageUsageResponse;
import com.cloudvault.quota.entity.StorageQuota;
import com.cloudvault.quota.repository.StorageQuotaRepository;
import com.cloudvault.tenant.repository.TenantRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class QuotaServiceTest {

    @Mock
    private StorageQuotaRepository quotaRepository;
    @Mock
    private TenantRepository tenantRepository;
    @Mock
    private FileRepository fileRepository;

    @InjectMocks
    private QuotaService quotaService;

    @Test
    @DisplayName("Calculates decimal percentage cleanly without truncating small storage usage to zero")
    void testCalculateUsagePercentage_SmallAndBoundaryValues() {
        long tenGb = 10L * 1024 * 1024 * 1024; // 10,737,418,240 bytes
        long idCardBytes = 100454L;            // ~98.1 KB

        double pct = quotaService.calculateUsagePercentage(idCardBytes, tenGb);
        assertTrue(pct > 0.0, "Non-zero storage consumption must never return 0.0%");
        assertEquals(0.0009, pct, 0.0001);

        // Very small 1 KB file preserves non-zero minimum
        assertTrue(quotaService.calculateUsagePercentage(1024L, tenGb) > 0.0);

        // Zero used or zero quota handles safely
        assertEquals(0.0, quotaService.calculateUsagePercentage(0L, tenGb));
        assertEquals(0.0, quotaService.calculateUsagePercentage(1000L, 0L));
        assertEquals(0.0, quotaService.calculateUsagePercentage(1000L, -10L));

        // 50% exact usage
        assertEquals(50.0, quotaService.calculateUsagePercentage(tenGb / 2, tenGb));
    }

    @Test
    @DisplayName("getStorageUsage returns active file count and non-zero usage percentage")
    void testGetStorageUsage_AuthoritativeCalculation() {
        UUID tenantId = UUID.randomUUID();
        long oneGb = 1_000_000_000L;
        StorageQuota quota = StorageQuota.builder()
                .tenant(null)
                .maxStorageBytes(oneGb)
                .usedStorageBytes(100_454L)
                .reservedStorageBytes(0L)
                .totalFiles(8L)
                .totalUploads(10L)
                .totalDownloads(3L)
                .build();

        when(quotaRepository.findByTenantId(tenantId)).thenReturn(Optional.of(quota));
        when(fileRepository.countByTenantIdAndIsDeletedFalseAndFileStatusIn(
                eq(tenantId), eq(List.of(FileStatus.AVAILABLE, FileStatus.PROCESSING, FileStatus.COMPLETED))))
                .thenReturn(8L);

        StorageUsageResponse usage = quotaService.getStorageUsage(tenantId);

        assertEquals(8L, usage.getTotalFiles());
        assertEquals(10L, usage.getTotalUploads());
        assertEquals(100_454L, usage.getUsedStorageBytes());
        assertTrue(usage.getUsagePercentage() > 0.0);
        assertEquals(0.0100, usage.getUsagePercentage(), 0.0001);
    }
}
