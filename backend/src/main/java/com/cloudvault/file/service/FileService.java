package com.cloudvault.file.service;

import com.cloudvault.ai.repository.DocumentChunkRepository;
import com.cloudvault.analytics.service.StorageActivityService;
import com.cloudvault.audit.service.AuditService;
import com.cloudvault.common.exception.ApiException;
import com.cloudvault.common.exception.ResourceNotFoundException;
import com.cloudvault.common.util.FileUtils;
import com.cloudvault.file.dto.FileFilterCriteria;
import com.cloudvault.file.dto.FileResponse;
import com.cloudvault.file.dto.UpdateFileRequest;
import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.file.entity.FileStatus;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.folder.entity.Folder;
import com.cloudvault.folder.repository.FolderRepository;
import com.cloudvault.quota.service.QuotaService;
import com.cloudvault.storage.dto.PresignedUrlResponse;
import com.cloudvault.storage.service.StorageService;
import com.cloudvault.version.repository.FileVersionRepository;
import com.cloudvault.webhook.service.WebhookService;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class FileService {

    private final FileRepository fileRepository;
    private final FolderRepository folderRepository;
    private final FileVersionRepository versionRepository;
    private final DocumentChunkRepository chunkRepository;
    private final StorageService storageService;
    private final QuotaService quotaService;
    private final WebhookService webhookService;
    private final AuditService auditService;
    private final StorageActivityService storageActivityService;

    @Transactional(readOnly = true)
    public Page<FileResponse> listFiles(UUID tenantId, FileFilterCriteria criteria) {
        Sort sort = Sort.by(
                "asc".equalsIgnoreCase(criteria.getSortDirection()) ? Sort.Direction.ASC : Sort.Direction.DESC,
                criteria.getSortBy() != null ? criteria.getSortBy() : "createdAt"
        );
        PageRequest pageRequest = PageRequest.of(criteria.getPage(), criteria.getSize(), sort);

        String trimmedQuery = criteria.getQuery() != null && !criteria.getQuery().isBlank() ? criteria.getQuery().trim() : null;
        String trimmedContentType = criteria.getContentType() != null && !criteria.getContentType().isBlank() ? criteria.getContentType().trim() : null;

        Specification<FileRecord> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            // 1. Mandatory tenant isolation
            predicates.add(cb.equal(root.get("tenant").get("id"), tenantId));

            // 2. Mandatory soft-delete exclusion
            predicates.add(cb.isFalse(root.get("isDeleted")));

            // 3. Folder hierarchy filtering
            if (criteria.isRootOnly()) {
                predicates.add(cb.isNull(root.get("folder")));
            } else if (criteria.getFolderId() != null) {
                predicates.add(cb.equal(root.get("folder").get("id"), criteria.getFolderId()));
            }

            // 4. Filename search query
            if (trimmedQuery != null) {
                predicates.add(cb.like(cb.lower(root.get("originalFilename")), "%" + trimmedQuery.toLowerCase() + "%"));
            }

            // 5. Content type filter
            if (trimmedContentType != null) {
                predicates.add(cb.like(root.get("contentType"), "%" + trimmedContentType + "%"));
            }

            // 6. File status filter: default to only successfully committed files
            if (criteria.getStatus() != null) {
                predicates.add(cb.equal(root.get("fileStatus"), criteria.getStatus()));
            } else {
                predicates.add(root.get("fileStatus").in(FileStatus.AVAILABLE, FileStatus.PROCESSING, FileStatus.COMPLETED));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<FileRecord> files = fileRepository.findAll(spec, pageRequest);

        return files.map(file -> {
            String downloadUrl = null;
            try {
                PresignedUrlResponse presigned = storageService.generatePresignedDownloadUrl(
                        file.getObjectKey(), file.getOriginalFilename(), file.getContentType());
                downloadUrl = presigned.getUrl();
            } catch (Exception e) {
                log.warn("Failed to generate presigned download URL for file {}: {}", file.getId(), e.getMessage());
            }
            return FileResponse.from(file, downloadUrl);
        });
    }

    @Transactional(readOnly = true)
    public FileResponse getFile(UUID tenantId, UUID fileId) {
        FileRecord file = fileRepository.findByIdAndTenantIdAndIsDeletedFalse(fileId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("File not found: " + fileId));

        String downloadUrl = null;
        try {
            PresignedUrlResponse presigned = storageService.generatePresignedDownloadUrl(
                    file.getObjectKey(), file.getOriginalFilename(), file.getContentType());
            downloadUrl = presigned.getUrl();
        } catch (Exception ignored) {}

        return FileResponse.from(file, downloadUrl);
    }

    @Transactional
    public PresignedUrlResponse getDownloadPresignedUrl(UUID tenantId, UUID fileId) {
        FileRecord file = findAccessibleFile(tenantId, fileId);

        quotaService.incrementDownloads(tenantId);

        auditService.recordLog(file.getTenant(), file.getOwner(), "DOWNLOAD_FILE", "FILE",
                file.getId().toString(), "Generated download link for " + file.getOriginalFilename(), null);

        return storageService.generatePresignedDownloadUrl(
                file.getObjectKey(), file.getOriginalFilename(), file.getContentType(), false);
    }

    @Transactional
    public PresignedUrlResponse getPreviewPresignedUrl(UUID tenantId, UUID fileId) {
        FileRecord file = findAccessibleFile(tenantId, fileId);

        auditService.recordLog(file.getTenant(), file.getOwner(), "PREVIEW_FILE", "FILE",
                file.getId().toString(), "Generated inline preview link for " + file.getOriginalFilename(), null);

        return storageService.generatePresignedDownloadUrl(
                file.getObjectKey(), file.getOriginalFilename(), file.getContentType(), true);
    }

    private FileRecord findAccessibleFile(UUID tenantId, UUID fileId) {
        FileRecord file = fileRepository.findByIdAndTenantIdAndIsDeletedFalse(fileId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("File not found: " + fileId));
        if (file.getFileStatus() != FileStatus.AVAILABLE
                && file.getFileStatus() != FileStatus.PROCESSING
                && file.getFileStatus() != FileStatus.COMPLETED) {
            throw new ApiException("File object is unavailable (status: " + file.getFileStatus() + ")");
        }
        return file;
    }

    @Transactional
    public FileResponse updateFile(UUID tenantId, UUID fileId, UpdateFileRequest request) {
        FileRecord file = fileRepository.findByIdAndTenantIdAndIsDeletedFalse(fileId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("File not found: " + fileId));

        if (request.getFilename() != null && !request.getFilename().isBlank()) {
            file.setOriginalFilename(request.getFilename().trim());
            file.setSanitizedFilename(FileUtils.sanitizeFilename(request.getFilename().trim()));
        }

        if (request.getFolderId() != null) {
            Folder folder = folderRepository.findByIdAndTenantId(request.getFolderId(), tenantId)
                    .orElseThrow(() -> new ResourceNotFoundException("Folder not found: " + request.getFolderId()));
            file.setFolder(folder);
        }

        file = fileRepository.save(file);
        return FileResponse.from(file);
    }

    @Transactional
    public void softDeleteFile(UUID tenantId, UUID fileId) {
        FileRecord file = fileRepository.findByIdAndTenantIdAndIsDeletedFalse(fileId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("File not found: " + fileId));

        Instant deletedAt = Instant.now();
        file.setDeleted(true);
        file.setDeletedAt(deletedAt);
        fileRepository.save(file);

        // Deduct active storage quota upon moving to trash
        quotaService.releaseUsedStorage(tenantId, file.getFileSize());

        // Record persistent deletion telemetry event independently of active file records
        storageActivityService.recordSoftDelete(file.getTenant(), file.getId(), file.getFileSize(), deletedAt);

        webhookService.dispatchEventAsync(tenantId, "file.deleted", Map.of(
                "fileId", file.getId().toString(),
                "filename", file.getOriginalFilename()
        ));

        auditService.recordLog(file.getTenant(), file.getOwner(), "DELETE_FILE", "FILE",
                file.getId().toString(), "Moved to trash: " + file.getOriginalFilename(), null);

        log.info("Soft deleted file: {} for tenant: {}", fileId, tenantId);
    }

    @Transactional
    public void restoreFile(UUID tenantId, UUID fileId) {
        FileRecord file = fileRepository.findByIdAndTenantId(fileId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("File not found: " + fileId));

        if (!file.isDeleted()) {
            return; // Already active
        }

        file.setDeleted(false);
        file.setDeletedAt(null);
        fileRepository.save(file);

        // Re-commit active used storage quota upon restoring from trash without inflating upload count
        quotaService.restoreUsedStorage(tenantId, file.getFileSize());

        auditService.recordLog(file.getTenant(), file.getOwner(), "RESTORE_FILE", "FILE",
                file.getId().toString(), "Restored from trash: " + file.getOriginalFilename(), null);

        log.info("Restored file: {} for tenant: {}", fileId, tenantId);
    }

    @Transactional
    public void permanentDeleteFile(UUID tenantId, UUID fileId) {
        FileRecord file = fileRepository.findByIdAndTenantId(fileId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("File not found: " + fileId));

        boolean wasAlreadySoftDeleted = file.isDeleted();

        try {
            storageService.deleteObject(file.getObjectKey());
        } catch (Exception e) {
            log.warn("Could not delete file from storage during permanent purge: {}", e.getMessage());
        }

        // Only release storage and record a deletion event if not previously soft-deleted
        if (!wasAlreadySoftDeleted) {
            quotaService.releaseUsedStorage(tenantId, file.getFileSize());
            storageActivityService.recordDirectPermanentDelete(
                    file.getTenant(), file.getId(), file.getFileSize(), Instant.now());
        }

        // Delete related AI chunks
        chunkRepository.deleteByFileId(fileId);

        auditService.recordLog(file.getTenant(), file.getOwner(), "PURGE_FILE", "FILE",
                file.getId().toString(), "Permanently purged " + file.getOriginalFilename(), null);

        fileRepository.delete(file);
        log.info("Permanently purged file: {} for tenant: {}", fileId, tenantId);
    }
}
