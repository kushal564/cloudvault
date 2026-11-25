package com.cloudvault.version.service;

import com.cloudvault.audit.service.AuditService;
import com.cloudvault.common.exception.ResourceNotFoundException;
import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.quota.service.QuotaService;
import com.cloudvault.storage.dto.PresignedUrlResponse;
import com.cloudvault.storage.service.StorageService;
import com.cloudvault.user.entity.User;
import com.cloudvault.user.service.UserService;
import com.cloudvault.version.dto.CreateVersionRequest;
import com.cloudvault.version.dto.FileVersionResponse;
import com.cloudvault.version.entity.FileVersion;
import com.cloudvault.version.repository.FileVersionRepository;
import com.cloudvault.webhook.service.WebhookService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class VersionService {

    private final FileVersionRepository versionRepository;
    private final FileRepository fileRepository;
    private final StorageService storageService;
    private final QuotaService quotaService;
    private final UserService userService;
    private final WebhookService webhookService;
    private final AuditService auditService;

    @Transactional(readOnly = true)
    public List<FileVersionResponse> listVersions(UUID tenantId, UUID fileId) {
        fileRepository.findByIdAndTenantId(fileId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("File not found: " + fileId));

        List<FileVersion> versions = versionRepository.findByFileIdAndTenantIdOrderByVersionNumberDesc(fileId, tenantId);
        return versions.stream().map(v -> {
            String downloadUrl = null;
            try {
                PresignedUrlResponse presigned = storageService.generatePresignedDownloadUrl(
                        v.getObjectKey(), v.getFile().getOriginalFilename(), v.getContentType());
                downloadUrl = presigned.getUrl();
            } catch (Exception ignored) {}
            return FileVersionResponse.from(v, downloadUrl);
        }).toList();
    }

    @Transactional
    public PresignedUrlResponse initiateNewVersion(UUID tenantId, UUID userId, UUID fileId, CreateVersionRequest request) {
        FileRecord file = fileRepository.findByIdAndTenantId(fileId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("File not found: " + fileId));

        int nextVersion = file.getCurrentVersion() + 1;
        quotaService.reserveQuota(tenantId, request.getFileSize());

        String newObjectKey = String.format("tenants/%s/files/%s/v%d/%s",
                tenantId, file.getId(), nextVersion, file.getSanitizedFilename());

        return storageService.generatePresignedUploadUrl(newObjectKey,
                request.getContentType() != null ? request.getContentType() : file.getContentType(),
                request.getFileSize());
    }

    @Transactional
    public FileVersionResponse commitNewVersion(UUID tenantId, UUID userId, UUID fileId,
                                                String objectKey, long fileSize, String checksum, String contentType) {
        FileRecord file = fileRepository.findByIdAndTenantId(fileId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("File not found: " + fileId));
        User user = userId != null ? userService.getUserById(userId) : null;

        int newVersionNumber = file.getCurrentVersion() + 1;

        FileVersion version = FileVersion.builder()
                .tenant(file.getTenant())
                .file(file)
                .versionNumber(newVersionNumber)
                .objectKey(objectKey)
                .fileSize(fileSize)
                .checksum(checksum != null ? checksum : "v" + newVersionNumber)
                .contentType(contentType != null ? contentType : file.getContentType())
                .createdBy(user)
                .build();
        version = versionRepository.save(version);

        // Commit quota for the new version
        quotaService.commitQuota(tenantId, fileSize);

        // Update file's active version pointer
        file.setCurrentVersion(newVersionNumber);
        file.setObjectKey(objectKey);
        file.setFileSize(fileSize);
        if (checksum != null) {
            file.setChecksum(checksum);
        }
        file = fileRepository.save(file);

        webhookService.dispatchEventAsync(tenantId, "file.version.created", Map.of(
                "fileId", file.getId().toString(),
                "version", newVersionNumber,
                "size", fileSize
        ));

        auditService.recordLog(file.getTenant(), user, "CREATE_VERSION", "FILE",
                file.getId().toString(), "Created version " + newVersionNumber, null);

        log.info("Committed version {} for file: {}", newVersionNumber, file.getOriginalFilename());
        return FileVersionResponse.from(version);
    }

    @Transactional
    public FileVersionResponse restoreVersion(UUID tenantId, UUID userId, UUID fileId, UUID versionId) {
        FileRecord file = fileRepository.findByIdAndTenantId(fileId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("File not found: " + fileId));

        FileVersion versionToRestore = versionRepository.findByIdAndTenantId(versionId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("File version not found: " + versionId));

        User user = userId != null ? userService.getUserById(userId) : null;

        // Restore file properties to match historical version
        file.setObjectKey(versionToRestore.getObjectKey());
        file.setFileSize(versionToRestore.getFileSize());
        file.setChecksum(versionToRestore.getChecksum());
        file.setContentType(versionToRestore.getContentType());
        file = fileRepository.save(file);

        auditService.recordLog(file.getTenant(), user, "RESTORE_VERSION", "FILE",
                file.getId().toString(), "Restored to version " + versionToRestore.getVersionNumber(), null);

        log.info("Restored file {} to version {}", file.getOriginalFilename(), versionToRestore.getVersionNumber());
        return FileVersionResponse.from(versionToRestore);
    }
}
