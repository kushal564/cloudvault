package com.cloudvault.upload.service;

import com.cloudvault.analytics.service.StorageActivityService;
import com.cloudvault.audit.service.AuditService;
import com.cloudvault.common.exception.ApiException;
import com.cloudvault.common.exception.DuplicateFileException;
import com.cloudvault.common.exception.ResourceNotFoundException;
import com.cloudvault.common.util.FileUtils;
import com.cloudvault.file.dto.FileResponse;
import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.file.entity.FileStatus;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.folder.entity.Folder;
import com.cloudvault.folder.repository.FolderRepository;
import com.cloudvault.processing.event.FileUploadedEvent;
import com.cloudvault.quota.service.QuotaService;
import com.cloudvault.storage.dto.CompletedPartDto;
import com.cloudvault.storage.dto.MultipartUploadInitResponse;
import com.cloudvault.storage.dto.PresignedUrlResponse;
import com.cloudvault.storage.dto.StorageObjectMetadata;
import com.cloudvault.storage.service.StorageService;
import com.cloudvault.tenant.entity.Tenant;
import com.cloudvault.tenant.service.TenantService;
import com.cloudvault.upload.dto.*;
import com.cloudvault.upload.entity.UploadPart;
import com.cloudvault.upload.entity.UploadSession;
import com.cloudvault.upload.entity.UploadStatus;
import com.cloudvault.upload.repository.UploadPartRepository;
import com.cloudvault.upload.repository.UploadSessionRepository;
import com.cloudvault.user.entity.User;
import com.cloudvault.user.service.UserService;
import com.cloudvault.version.entity.FileVersion;
import com.cloudvault.version.repository.FileVersionRepository;
import com.cloudvault.webhook.service.WebhookService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.hibernate.Hibernate;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class UploadService {

    private static final long MULTIPART_THRESHOLD = 100L * 1024 * 1024; // 100 MB (Direct S3 Single PUT for files up to 100MB)
    private static final long DEFAULT_PART_SIZE = 5L * 1024 * 1024;     // 5 MB per part for larger multipart uploads

    private final UploadSessionRepository sessionRepository;
    private final UploadPartRepository partRepository;
    private final FileRepository fileRepository;
    private final FolderRepository folderRepository;
    private final FileVersionRepository fileVersionRepository;
    private final TenantService tenantService;
    private final UserService userService;
    private final QuotaService quotaService;
    private final StorageService storageService;
    private final ApplicationEventPublisher eventPublisher;
    private final WebhookService webhookService;
    private final AuditService auditService;
    private final StorageActivityService storageActivityService;

    @Transactional
    public InitiateUploadResponse initiateUpload(UUID tenantId, UUID userId, InitiateUploadRequest request) {
        Tenant tenant = tenantService.getTenant(tenantId);
        User user = userId != null ? userService.getUserById(userId) : null;

        // 1. Validate file size and content type
        long fileSize = request.getFileSize();
        if (fileSize <= 0) {
            throw new ApiException("File size must be greater than zero");
        }

        String originalFilename = request.getFilename().trim();
        String sanitizedFilename = FileUtils.sanitizeFilename(originalFilename);
        String contentType = FileUtils.detectContentType(sanitizedFilename, request.getContentType());

        // 2. Tenant-scoped duplicate detection
        if (request.getChecksum() != null && !request.getChecksum().isBlank()) {
            List<FileRecord> existing = fileRepository.findByTenantIdAndChecksumAndIsDeletedFalse(
                    tenantId, request.getChecksum().trim());
            if (!existing.isEmpty()) {
                FileRecord duplicate = existing.getFirst();
                throw new DuplicateFileException("A file with identical content already exists: '"
                        + duplicate.getOriginalFilename() + "' (" + duplicate.getId() + ")");
            }
        }

        // 3. Atomically reserve quota
        quotaService.reserveQuota(tenantId, fileSize);

        // 4. Resolve folder if specified
        Folder folder = null;
        if (request.getFolderId() != null) {
            folder = folderRepository.findByIdAndTenantId(request.getFolderId(), tenantId)
                    .orElseThrow(() -> new ResourceNotFoundException("Folder not found: " + request.getFolderId()));
        }

        // 5. Generate unique immutable storage object key: tenants/{tenantId}/files/{uuid}/{sanitizedFilename}
        String fileStorageUuid = UUID.randomUUID().toString();
        String objectKey = String.format("tenants/%s/files/%s/%s", tenantId, fileStorageUuid, sanitizedFilename);

        // 6. Create FileRecord in INITIATED status
        FileRecord fileRecord = FileRecord.builder()
                .tenant(tenant)
                .owner(user)
                .folder(folder)
                .originalFilename(originalFilename)
                .sanitizedFilename(sanitizedFilename)
                .objectKey(objectKey)
                .contentType(contentType)
                .fileSize(fileSize)
                .checksum(request.getChecksum())
                .fileStatus(FileStatus.INITIATED)
                .currentVersion(1)
                .isDeleted(false)
                .isArchived(false)
                .build();
        fileRecord = fileRepository.save(fileRecord);

        Instant expiresAt = Instant.now().plusSeconds(3600); // 1 hour session TTL

        boolean isMultipart = fileSize >= MULTIPART_THRESHOLD;
        String s3UploadId = null;
        PresignedUrlResponse singleUrl = null;
        List<InitiateUploadResponse.PartUrlDto> partUrls = new ArrayList<>();
        int totalParts = 1;

        if (isMultipart) {
            // S3 Multipart Upload
            MultipartUploadInitResponse initResponse = storageService.initiateMultipartUpload(objectKey, contentType);
            s3UploadId = initResponse.getUploadId();

            totalParts = (int) Math.ceil((double) fileSize / (double) DEFAULT_PART_SIZE);
        } else {
            // Single presigned PUT
            singleUrl = storageService.generatePresignedUploadUrl(objectKey, contentType, fileSize);
        }

        // 7. Save UploadSession
        UploadSession session = UploadSession.builder()
                .tenant(tenant)
                .file(fileRecord)
                .uploadId(s3UploadId)
                .objectKey(objectKey)
                .originalFilename(originalFilename)
                .contentType(contentType)
                .fileSize(fileSize)
                .expectedChecksum(request.getChecksum())
                .partSize(DEFAULT_PART_SIZE)
                .totalParts(totalParts)
                .status(UploadStatus.INITIATED)
                .expiresAt(expiresAt)
                .build();
        session = sessionRepository.save(session);

        if (isMultipart) {
            List<UploadPart> partsToSave = new ArrayList<>();
            for (int i = 1; i <= totalParts; i++) {
                long currentPartSize = (i == totalParts)
                        ? fileSize - ((long) (i - 1) * DEFAULT_PART_SIZE)
                        : DEFAULT_PART_SIZE;

                UploadPart part = UploadPart.builder()
                        .session(session)
                        .partNumber(i)
                        .partSize(currentPartSize)
                        .isUploaded(false)
                        .build();
                partsToSave.add(part);

                PresignedUrlResponse partUrl = storageService.generatePresignedPartUploadUrl(objectKey, s3UploadId, i);
                partUrls.add(InitiateUploadResponse.PartUrlDto.builder()
                        .partNumber(i)
                        .uploadUrl(partUrl.getUrl())
                        .build());
            }
            partRepository.saveAll(partsToSave);
        }

        log.info("Initiated {} upload session {} for file: {} ({} bytes, {} parts)",
                isMultipart ? "multipart" : "single", session.getId(), originalFilename, fileSize, totalParts);

        return InitiateUploadResponse.builder()
                .sessionId(session.getId())
                .fileId(fileRecord.getId())
                .objectKey(objectKey)
                .isMultipart(isMultipart)
                .partSize(DEFAULT_PART_SIZE)
                .totalParts(totalParts)
                .singleUploadUrl(singleUrl)
                .presignedUrl(singleUrl != null ? singleUrl.getUrl() : null)
                .partUrls(partUrls)
                .expiresAt(expiresAt)
                .build();
    }

    @Transactional(readOnly = true)
    public UploadPartUrlResponse getPartUploadUrl(UUID tenantId, UUID sessionId, int partNumber) {
        UploadSession session = sessionRepository.findByIdAndTenantId(sessionId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Upload session not found: " + sessionId));

        if (session.isExpired()) {
            throw new ApiException("Upload session has expired");
        }
        if (session.getStatus() != UploadStatus.INITIATED && session.getStatus() != UploadStatus.UPLOADING) {
            throw new ApiException("Cannot get part URL for session in status: " + session.getStatus());
        }

        PresignedUrlResponse presigned = storageService.generatePresignedPartUploadUrl(
                session.getObjectKey(), session.getUploadId(), partNumber);

        return UploadPartUrlResponse.builder()
                .sessionId(session.getId())
                .partNumber(partNumber)
                .uploadUrl(presigned.getUrl())
                .partSize(session.getPartSize())
                .build();
    }

    @Transactional
    public void recordPartUploaded(UUID tenantId, UUID sessionId, int partNumber, String etag) {
        UploadSession session = sessionRepository.findByIdAndTenantId(sessionId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Upload session not found: " + sessionId));

        UploadPart part = partRepository.findBySessionIdAndPartNumber(sessionId, partNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Upload part " + partNumber + " not found for session"));

        part.setUploaded(true);
        part.setEtag(etag != null ? etag.replaceAll("\"", "") : "uploaded");
        part.setUploadedAt(Instant.now());
        partRepository.save(part);

        session.setStatus(UploadStatus.UPLOADING);
        sessionRepository.save(session);
    }

    @Transactional
    public FileResponse completeUpload(UUID tenantId, UUID sessionId, CompleteUploadRequest request) {
        UploadSession session = sessionRepository.findByIdAndTenantId(sessionId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Upload session not found: " + sessionId));

        FileRecord file = session.getFile();
        if (file == null) {
            throw new ApiException("File associated with upload session not found");
        }

        // Idempotency check: if session is already completed, return existing file DTO
        if (session.getStatus() == UploadStatus.COMPLETED) {
            log.info("Upload session {} already completed, returning existing file record {}", sessionId, file.getId());
            if (file.getFolder() != null) {
                Hibernate.initialize(file.getFolder());
            }
            return FileResponse.from(file);
        }

        if (session.isExpired()) {
            quotaService.releaseQuota(tenantId, session.getFileSize());
            session.setStatus(UploadStatus.EXPIRED);
            sessionRepository.save(session);
            throw new ApiException("Upload session has expired");
        }

        // 1. If multipart, complete S3 multipart
        if (session.getUploadId() != null) {
            List<CompletedPartDto> parts = request.getParts();
            if (parts == null || parts.isEmpty()) {
                // Fallback to recorded parts in database
                List<UploadPart> savedParts = partRepository.findBySessionIdOrderByPartNumberAsc(sessionId);
                parts = savedParts.stream()
                        .filter(UploadPart::isUploaded)
                        .map(p -> CompletedPartDto.builder()
                                .partNumber(p.getPartNumber())
                                .eTag(p.getEtag())
                                .build())
                        .toList();
            }

            if (parts.size() < session.getTotalParts()) {
                throw new ApiException(String.format("Cannot complete upload: %d of %d parts uploaded",
                        parts.size(), session.getTotalParts()));
            }

            storageService.completeMultipartUpload(session.getObjectKey(), session.getUploadId(), parts);
        }

        // 2. Verify physical object existence in storage before committing
        StorageObjectMetadata metadata = null;
        int maxRetries = 3;
        for (int attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                metadata = storageService.getObjectMetadata(session.getObjectKey());
                if (metadata != null) {
                    break;
                }
            } catch (Exception e) {
                if (attempt == maxRetries) {
                    log.error("Storage object verification failed after {} attempts for key '{}': {}",
                            attempt, session.getObjectKey(), e.getMessage());
                    quotaService.releaseQuota(tenantId, session.getFileSize());
                    session.setStatus(UploadStatus.FAILED);
                    sessionRepository.save(session);
                    file.setFileStatus(FileStatus.FAILED);
                    fileRepository.save(file);
                    throw new ApiException("Uploaded object could not be verified in storage: " + e.getMessage());
                }
                try {
                    Thread.sleep(300L * attempt); // Progressive backoff for S3 read-after-write eventual consistency
                } catch (InterruptedException ignored) {}
            }
        }

        if (metadata == null) {
            quotaService.releaseQuota(tenantId, session.getFileSize());
            session.setStatus(UploadStatus.FAILED);
            sessionRepository.save(session);
            file.setFileStatus(FileStatus.FAILED);
            fileRepository.save(file);
            throw new ApiException("Uploaded object not found in storage at key: " + session.getObjectKey());
        }

        if (metadata.getContentLength() > 0 && Math.abs(metadata.getContentLength() - session.getFileSize()) > 0) {
            log.info("Updating actual uploaded file size from storage: {} (expected {})",
                    metadata.getContentLength(), session.getFileSize());
            file.setFileSize(metadata.getContentLength());
        }

        // 3. Commit storage quota (releasing initiated reserve, committing verified storage size)
        quotaService.commitQuota(tenantId, session.getFileSize(), file.getFileSize());

        // 4. Update File metadata & checksum
        file.setFileStatus(FileStatus.COMPLETED);
        if (request.getChecksum() != null && !request.getChecksum().isBlank()) {
            file.setChecksum(request.getChecksum());
        }
        file = fileRepository.save(file);

        // 5. Update session
        session.setStatus(UploadStatus.COMPLETED);
        sessionRepository.save(session);

        // 5b. Record persistent upload telemetry event for daily analytics
        storageActivityService.recordUpload(session.getTenant(), file.getId(), file.getFileSize(), Instant.now());

        // 6. Create initial FileVersion (version 1)
        FileVersion initialVersion = FileVersion.builder()
                .tenant(session.getTenant())
                .file(file)
                .versionNumber(1)
                .objectKey(session.getObjectKey())
                .fileSize(file.getFileSize())
                .checksum(file.getChecksum() != null ? file.getChecksum() : "initial")
                .contentType(file.getContentType())
                .createdBy(file.getOwner())
                .build();
        fileVersionRepository.save(initialVersion);

        log.info("Upload successfully completed for file: {} ({})", file.getOriginalFilename(), file.getId());

        // 6. Trigger Asynchronous Document Processing Pipeline via event
        eventPublisher.publishEvent(new FileUploadedEvent(
                this, tenantId, file.getId(), file.getObjectKey(), file.getContentType()));

        // 7. Fire webhook
        webhookService.dispatchEventAsync(tenantId, "file.uploaded", Map.of(
                "fileId", file.getId().toString(),
                "filename", file.getOriginalFilename(),
                "size", file.getFileSize(),
                "contentType", file.getContentType()
        ));

        // 8. Record audit log
        auditService.recordLog(session.getTenant(), file.getOwner(), "UPLOAD_FILE", "FILE",
                file.getId().toString(), "Completed upload of " + file.getOriginalFilename(), null);

        if (file.getFolder() != null) {
            Hibernate.initialize(file.getFolder());
        }

        return FileResponse.from(file);
    }

    @Transactional
    public void cancelUpload(UUID tenantId, UUID sessionId) {
        UploadSession session = sessionRepository.findByIdAndTenantId(sessionId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Upload session not found: " + sessionId));

        if (session.getStatus() == UploadStatus.COMPLETED) {
            throw new ApiException("Cannot cancel an already completed upload");
        }

        // Abort multipart if active
        if (session.getUploadId() != null) {
            storageService.abortMultipartUpload(session.getObjectKey(), session.getUploadId());
        }

        // Release reserved quota
        quotaService.releaseQuota(tenantId, session.getFileSize());

        session.setStatus(UploadStatus.CANCELLED);
        sessionRepository.save(session);

        if (session.getFile() != null) {
            session.getFile().setFileStatus(FileStatus.CANCELLED);
            fileRepository.save(session.getFile());
        }

        log.info("Cancelled upload session: {}", sessionId);
    }

    @Transactional(readOnly = true)
    public UploadSessionResponse getSession(UUID tenantId, UUID sessionId) {
        UploadSession session = sessionRepository.findByIdAndTenantId(sessionId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Upload session not found: " + sessionId));
        List<UploadPart> parts = partRepository.findBySessionIdOrderByPartNumberAsc(sessionId);
        return UploadSessionResponse.from(session, parts);
    }

    @Transactional(readOnly = true)
    public List<UploadSessionResponse> listSessions(UUID tenantId) {
        return sessionRepository.findByTenantIdOrderByCreatedAtDesc(tenantId)
                .stream()
                .map(s -> UploadSessionResponse.from(s, partRepository.findBySessionIdOrderByPartNumberAsc(s.getId())))
                .toList();
    }

    @Scheduled(cron = "0 0 * * * *") // Run hourly
    @Transactional
    public void cleanupExpiredSessions() {
        List<UploadSession> expired = sessionRepository.findByStatusAndExpiresAtBefore(
                UploadStatus.INITIATED, Instant.now());
        expired.addAll(sessionRepository.findByStatusAndExpiresAtBefore(
                UploadStatus.UPLOADING, Instant.now()));

        for (UploadSession s : expired) {
            try {
                if (s.getUploadId() != null) {
                    storageService.abortMultipartUpload(s.getObjectKey(), s.getUploadId());
                }
                quotaService.releaseQuota(s.getTenant().getId(), s.getFileSize());
                s.setStatus(UploadStatus.EXPIRED);
                sessionRepository.save(s);
                if (s.getFile() != null) {
                    s.getFile().setFileStatus(FileStatus.EXPIRED);
                    fileRepository.save(s.getFile());
                }
                log.info("Cleaned up expired upload session: {}", s.getId());
            } catch (Exception e) {
                log.warn("Failed to clean expired session {}: {}", s.getId(), e.getMessage());
            }
        }
    }
}
