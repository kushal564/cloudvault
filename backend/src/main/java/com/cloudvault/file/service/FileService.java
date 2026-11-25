package com.cloudvault.file.service;

import com.cloudvault.ai.repository.DocumentChunkRepository;
import com.cloudvault.audit.service.AuditService;
import com.cloudvault.common.exception.ResourceNotFoundException;
import com.cloudvault.common.util.FileUtils;
import com.cloudvault.file.dto.FileFilterCriteria;
import com.cloudvault.file.dto.FileResponse;
import com.cloudvault.file.dto.UpdateFileRequest;
import com.cloudvault.file.entity.FileRecord;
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

            // 6. File status filter
            if (criteria.getStatus() != null) {
                predicates.add(cb.equal(root.get("fileStatus"), criteria.getStatus()));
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
        FileRecord file = fileRepository.findByIdAndTenantIdAndIsDeletedFalse(fileId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("File not found: " + fileId));

        quotaService.incrementDownloads(tenantId);

        auditService.recordLog(file.getTenant(), file.getOwner(), "DOWNLOAD_FILE", "FILE",
                file.getId().toString(), "Generated download link for " + file.getOriginalFilename(), null);

        return storageService.generatePresignedDownloadUrl(
                file.getObjectKey(), file.getOriginalFilename(), file.getContentType());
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

        file.setDeleted(true);
        file.setDeletedAt(Instant.now());
        fileRepository.save(file);

        // Deduct active storage quota upon moving to trash
        quotaService.releaseUsedStorage(tenantId, file.getFileSize());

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

        // Re-commit storage quota upon restoring from trash
        quotaService.commitQuota(tenantId, file.getFileSize());

        auditService.recordLog(file.getTenant(), file.getOwner(), "RESTORE_FILE", "FILE",
                file.getId().toString(), "Restored from trash: " + file.getOriginalFilename(), null);

        log.info("Restored file: {} for tenant: {}", fileId, tenantId);
    }

    @Transactional
    public void permanentDeleteFile(UUID tenantId, UUID fileId) {
        FileRecord file = fileRepository.findByIdAndTenantId(fileId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("File not found: " + fileId));

        try {
            storageService.deleteObject(file.getObjectKey());
        } catch (Exception e) {
            log.warn("Could not delete file from storage during permanent purge: {}", e.getMessage());
        }

        // Only release storage if not previously released during soft-delete
        if (!file.isDeleted()) {
            quotaService.releaseUsedStorage(tenantId, file.getFileSize());
        }

        // Delete related AI chunks
        chunkRepository.deleteByFileId(fileId);

        fileRepository.delete(file);
        log.info("Permanently purged file: {} for tenant: {}", fileId, tenantId);
    }
}
