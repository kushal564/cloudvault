package com.cloudvault.file.service;

import com.cloudvault.ai.repository.DocumentChunkRepository;
import com.cloudvault.analytics.service.StorageActivityService;
import com.cloudvault.audit.service.AuditService;
import com.cloudvault.common.exception.ApiException;
import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.file.entity.FileStatus;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.folder.repository.FolderRepository;
import com.cloudvault.quota.service.QuotaService;
import com.cloudvault.storage.dto.PresignedUrlResponse;
import com.cloudvault.storage.service.StorageService;
import com.cloudvault.tenant.entity.Tenant;
import com.cloudvault.version.repository.FileVersionRepository;
import com.cloudvault.webhook.service.WebhookService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FileServiceTest {

    @Mock private FileRepository fileRepository;
    @Mock private FolderRepository folderRepository;
    @Mock private FileVersionRepository versionRepository;
    @Mock private DocumentChunkRepository chunkRepository;
    @Mock private StorageService storageService;
    @Mock private QuotaService quotaService;
    @Mock private WebhookService webhookService;
    @Mock private AuditService auditService;
    @Mock private StorageActivityService storageActivityService;

    @InjectMocks
    private FileService fileService;

    private UUID tenantId;
    private UUID fileId;
    private Tenant tenant;
    private FileRecord file;

    @BeforeEach
    void setUp() {
        tenantId = UUID.randomUUID();
        fileId = UUID.randomUUID();
        tenant = Tenant.builder().id(tenantId).name("Acme").build();
        file = FileRecord.builder()
                .id(fileId)
                .tenant(tenant)
                .originalFilename("ID card.jpeg")
                .sanitizedFilename("ID_card.jpeg")
                .objectKey("tenants/" + tenantId + "/files/uuid/ID_card.jpeg")
                .contentType("image/jpeg")
                .fileSize(100454L)
                .fileStatus(FileStatus.AVAILABLE)
                .isDeleted(false)
                .build();
    }

    @Test
    @DisplayName("getPreviewPresignedUrl generates inline presigned URL without incrementing download count")
    void testGetPreviewPresignedUrl_InlineAndSecure() {
        PresignedUrlResponse expected = PresignedUrlResponse.builder()
                .url("https://s3.example.com/inline-preview")
                .httpMethod("GET")
                .build();

        when(fileRepository.findByIdAndTenantIdAndIsDeletedFalse(fileId, tenantId))
                .thenReturn(Optional.of(file));
        when(storageService.generatePresignedDownloadUrl(file.getObjectKey(), "ID card.jpeg", "image/jpeg", true))
                .thenReturn(expected);

        PresignedUrlResponse result = fileService.getPreviewPresignedUrl(tenantId, fileId);

        assertEquals("https://s3.example.com/inline-preview", result.getUrl());
        verify(quotaService, never()).incrementDownloads(any());
        verify(auditService).recordLog(eq(tenant), any(), eq("PREVIEW_FILE"), eq("FILE"), eq(fileId.toString()), anyString(), isNull());
    }

    @Test
    @DisplayName("getPreviewPresignedUrl rejects uncommitted FAILED files")
    void testGetPreviewPresignedUrl_RejectsFailedFile() {
        file.setFileStatus(FileStatus.FAILED);
        when(fileRepository.findByIdAndTenantIdAndIsDeletedFalse(fileId, tenantId))
                .thenReturn(Optional.of(file));

        assertThrows(ApiException.class, () -> fileService.getPreviewPresignedUrl(tenantId, fileId));
    }

    @Test
    @DisplayName("Permanent purge of an already soft-deleted file does NOT double-count deletion")
    void testPermanentDelete_AvoidsDoubleCountingSoftDeletedFile() {
        file.setDeleted(true);
        file.setDeletedAt(Instant.now().minusSeconds(60));
        when(fileRepository.findByIdAndTenantId(fileId, tenantId)).thenReturn(Optional.of(file));

        fileService.permanentDeleteFile(tenantId, fileId);

        verify(quotaService, never()).releaseUsedStorage(any(), anyLong());
        verify(storageActivityService, never()).recordDirectPermanentDelete(any(), any(), anyLong(), any());
        verify(storageService).deleteObject(file.getObjectKey());
        verify(fileRepository).delete(file);
    }

    @Test
    @DisplayName("Soft deletion records telemetry event and releases active storage quota")
    void testSoftDelete_RecordsActivityAndReleasesQuota() {
        when(fileRepository.findByIdAndTenantIdAndIsDeletedFalse(fileId, tenantId)).thenReturn(Optional.of(file));

        fileService.softDeleteFile(tenantId, fileId);

        assertTrue(file.isDeleted());
        verify(quotaService).releaseUsedStorage(tenantId, 100454L);
        verify(storageActivityService).recordSoftDelete(eq(tenant), eq(fileId), eq(100454L), any(Instant.class));
    }
}
