package com.cloudvault.upload.service;

import com.cloudvault.analytics.service.StorageActivityService;
import com.cloudvault.audit.service.AuditService;
import com.cloudvault.common.exception.ApiException;
import com.cloudvault.common.exception.QuotaExceededException;
import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.file.entity.FileStatus;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.folder.repository.FolderRepository;
import com.cloudvault.processing.event.FileUploadedEvent;
import com.cloudvault.quota.service.QuotaService;
import com.cloudvault.storage.dto.PresignedUrlResponse;
import com.cloudvault.storage.dto.StorageObjectMetadata;
import com.cloudvault.storage.service.StorageService;
import com.cloudvault.tenant.entity.SubscriptionPlan;
import com.cloudvault.tenant.entity.Tenant;
import com.cloudvault.tenant.service.TenantService;
import com.cloudvault.upload.dto.CompleteUploadRequest;
import com.cloudvault.upload.dto.InitiateUploadRequest;
import com.cloudvault.upload.dto.InitiateUploadResponse;
import com.cloudvault.upload.entity.UploadSession;
import com.cloudvault.upload.entity.UploadStatus;
import com.cloudvault.upload.repository.UploadPartRepository;
import com.cloudvault.upload.repository.UploadSessionRepository;
import com.cloudvault.user.entity.User;
import com.cloudvault.user.service.UserService;
import com.cloudvault.version.entity.FileVersion;
import com.cloudvault.version.repository.FileVersionRepository;
import com.cloudvault.webhook.service.WebhookService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.time.Instant;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UploadServiceTest {

    @Mock
    private UploadSessionRepository sessionRepository;
    @Mock
    private UploadPartRepository partRepository;
    @Mock
    private FileRepository fileRepository;
    @Mock
    private FolderRepository folderRepository;
    @Mock
    private FileVersionRepository fileVersionRepository;
    @Mock
    private TenantService tenantService;
    @Mock
    private UserService userService;
    @Mock
    private QuotaService quotaService;
    @Mock
    private StorageService storageService;
    @Mock
    private ApplicationEventPublisher eventPublisher;
    @Mock
    private WebhookService webhookService;
    @Mock
    private AuditService auditService;
    @Mock
    private StorageActivityService storageActivityService;

    @InjectMocks
    private UploadService uploadService;

    private UUID tenantId;
    private UUID userId;
    private UUID sessionId;
    private UUID fileId;
    private Tenant testTenant;
    private User testUser;
    private FileRecord testFile;
    private UploadSession testSession;

    @BeforeEach
    void setUp() {
        tenantId = UUID.randomUUID();
        userId = UUID.randomUUID();
        sessionId = UUID.randomUUID();
        fileId = UUID.randomUUID();

        testTenant = Tenant.builder()
                .id(tenantId)
                .name("Acme Corp")
                .slug("acme-corp")
                .plan(SubscriptionPlan.FREE)
                .build();

        testUser = User.builder()
                .id(userId)
                .email("user@acme.com")
                .fullName("Acme User")
                .passwordHash("hashed")
                .build();

        testFile = FileRecord.builder()
                .id(fileId)
                .tenant(testTenant)
                .owner(testUser)
                .originalFilename("test-document.pdf")
                .sanitizedFilename("test-document.pdf")
                .objectKey("tenants/" + tenantId + "/files/sample/test-document.pdf")
                .contentType("application/pdf")
                .fileSize(1024L)
                .fileStatus(FileStatus.INITIATED)
                .isDeleted(false)
                .isArchived(false)
                .currentVersion(1)
                .build();

        testSession = UploadSession.builder()
                .id(sessionId)
                .tenant(testTenant)
                .file(testFile)
                .objectKey("tenants/" + tenantId + "/files/sample/test-document.pdf")
                .originalFilename("test-document.pdf")
                .contentType("application/pdf")
                .fileSize(1024L)
                .partSize(5L * 1024 * 1024)
                .totalParts(1)
                .status(UploadStatus.INITIATED)
                .expiresAt(Instant.now().plusSeconds(3600))
                .build();
    }

    @Test
    @DisplayName("Initiate upload reserves quota and generates presigned URL")
    void testInitiateUpload_Success_ReservesQuota() {
        InitiateUploadRequest request = InitiateUploadRequest.builder()
                .filename("test-document.pdf")
                .fileSize(1024L)
                .contentType("application/pdf")
                .checksum("sha256dummy")
                .build();

        when(tenantService.getTenant(tenantId)).thenReturn(testTenant);
        when(userService.getUserById(userId)).thenReturn(testUser);
        when(fileRepository.findByTenantIdAndChecksumAndIsDeletedFalse(tenantId, "sha256dummy"))
                .thenReturn(Collections.emptyList());
        when(fileRepository.save(any(FileRecord.class))).thenReturn(testFile);
        when(storageService.generatePresignedUploadUrl(anyString(), anyString(), anyLong()))
                .thenReturn(PresignedUrlResponse.builder().url("https://s3.amazonaws.com/test-bucket/put").build());
        when(sessionRepository.save(any(UploadSession.class))).thenReturn(testSession);

        InitiateUploadResponse response = uploadService.initiateUpload(tenantId, userId, request);

        assertNotNull(response);
        assertEquals(sessionId, response.getSessionId());
        assertEquals(fileId, response.getFileId());
        assertEquals("https://s3.amazonaws.com/test-bucket/put", response.getPresignedUrl());

        // Verify quota was atomically reserved
        verify(quotaService, times(1)).reserveQuota(tenantId, 1024L);
    }

    @Test
    @DisplayName("Initiate upload fails if tenant storage quota is exceeded")
    void testInitiateUpload_ThrowsWhenQuotaExceeded() {
        InitiateUploadRequest request = InitiateUploadRequest.builder()
                .filename("huge-archive.zip")
                .fileSize(10L * 1024 * 1024 * 1024)
                .contentType("application/zip")
                .build();

        when(tenantService.getTenant(tenantId)).thenReturn(testTenant);
        when(userService.getUserById(userId)).thenReturn(testUser);
        doThrow(new QuotaExceededException("Storage quota exceeded"))
                .when(quotaService).reserveQuota(eq(tenantId), anyLong());

        assertThrows(QuotaExceededException.class, () ->
                uploadService.initiateUpload(tenantId, userId, request));

        // Verify no session or file was saved
        verify(sessionRepository, never()).save(any());
        verify(fileRepository, never()).save(any());
    }

    @Test
    @DisplayName("Complete upload commits storage quota and transitions status to COMPLETED")
    void testCompleteUpload_Success_CommitsQuota() {
        when(sessionRepository.findByIdAndTenantId(sessionId, tenantId))
                .thenReturn(Optional.of(testSession));
        when(storageService.getObjectMetadata(testSession.getObjectKey()))
                .thenReturn(StorageObjectMetadata.builder().contentLength(1024L).build());
        when(fileRepository.save(any(FileRecord.class))).thenReturn(testFile);
        when(sessionRepository.save(any(UploadSession.class))).thenReturn(testSession);
        when(fileVersionRepository.save(any(FileVersion.class))).thenReturn(null);

        uploadService.completeUpload(tenantId, sessionId, new CompleteUploadRequest());

        // Verify storage quota commit and activity telemetry
        verify(quotaService, times(1)).commitQuota(tenantId, 1024L, 1024L);
        verify(storageActivityService, times(1)).recordUpload(eq(testTenant), eq(fileId), eq(1024L), any(Instant.class));
        assertEquals(UploadStatus.COMPLETED, testSession.getStatus());
        verify(eventPublisher, times(1)).publishEvent(any(FileUploadedEvent.class));
    }

    @Test
    @DisplayName("Complete upload is idempotent on repeat calls")
    void testCompleteUpload_IdempotentOnRepeatCall() {
        testSession.setStatus(UploadStatus.COMPLETED);
        testFile.setFileStatus(FileStatus.COMPLETED);

        when(sessionRepository.findByIdAndTenantId(sessionId, tenantId))
                .thenReturn(Optional.of(testSession));

        var result = uploadService.completeUpload(tenantId, sessionId, new CompleteUploadRequest());

        assertNotNull(result);
        assertEquals(fileId, result.getId());

        // Verify commitQuota is NOT called again on already completed session
        verify(quotaService, never()).commitQuota(any(), anyLong());
        verify(eventPublisher, never()).publishEvent(any());
    }

    @Test
    @DisplayName("Complete upload throws ApiException when storage object cannot be verified")
    void testCompleteUpload_ThrowsWhenStorageObjectNotFound() {
        when(sessionRepository.findByIdAndTenantId(sessionId, tenantId))
                .thenReturn(Optional.of(testSession));
        when(storageService.getObjectMetadata(testSession.getObjectKey()))
                .thenThrow(new com.cloudvault.common.exception.StorageException("Physical object missing in S3"));

        assertThrows(ApiException.class, () ->
                uploadService.completeUpload(tenantId, sessionId, new CompleteUploadRequest()));

        // Crucial: quota must NEVER be committed if storage verification fails
        verify(quotaService, never()).commitQuota(any(), anyLong());
        assertNotEquals(UploadStatus.COMPLETED, testSession.getStatus());
    }

    @Test
    @DisplayName("Cancel upload releases reserved quota")
    void testCancelUpload_ReleasesQuota() {
        when(sessionRepository.findByIdAndTenantId(sessionId, tenantId))
                .thenReturn(Optional.of(testSession));

        uploadService.cancelUpload(tenantId, sessionId);

        // Verify quota release
        verify(quotaService, times(1)).releaseQuota(tenantId, 1024L);
        assertEquals(UploadStatus.CANCELLED, testSession.getStatus());
        verify(sessionRepository, times(1)).save(testSession);
    }

    @Test
    @DisplayName("Cancel upload throws ApiException if upload already completed")
    void testCancelUpload_ThrowsIfAlreadyCompleted() {
        testSession.setStatus(UploadStatus.COMPLETED);

        when(sessionRepository.findByIdAndTenantId(sessionId, tenantId))
                .thenReturn(Optional.of(testSession));

        assertThrows(ApiException.class, () ->
                uploadService.cancelUpload(tenantId, sessionId));

        verify(quotaService, never()).releaseQuota(any(), anyLong());
    }
}
