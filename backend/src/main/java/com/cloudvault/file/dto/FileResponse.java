package com.cloudvault.file.dto;

import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.file.entity.FileStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.Hibernate;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FileResponse {
    private UUID id;
    private UUID tenantId;
    private UUID ownerId;
    private UUID folderId;
    private String folderName;
    private String originalFilename;
    private String sanitizedFilename;
    private String objectKey;
    private String contentType;
    private long fileSize;
    private String checksum;
    private FileStatus fileStatus;
    private int currentVersion;
    private boolean isDeleted;
    private Instant deletedAt;
    private boolean isArchived;
    private Instant archivedAt;
    private Instant createdAt;
    private Instant updatedAt;
    private String downloadUrl;

    public static FileResponse from(FileRecord file) {
        return from(file, null);
    }

    public static FileResponse from(FileRecord file, String downloadUrl) {
        if (file == null) {
            return null;
        }

        UUID folderId = null;
        String folderName = null;
        if (file.getFolder() != null) {
            try {
                folderId = file.getFolder().getId();
                if (Hibernate.isInitialized(file.getFolder())) {
                    folderName = file.getFolder().getName();
                }
            } catch (Exception ignored) {
                // Prevent LazyInitializationException from breaking response serialization
            }
        }

        UUID ownerId = null;
        if (file.getOwner() != null) {
            try {
                ownerId = file.getOwner().getId();
            } catch (Exception ignored) {
            }
        }

        UUID tenantId = null;
        if (file.getTenant() != null) {
            try {
                tenantId = file.getTenant().getId();
            } catch (Exception ignored) {
            }
        }

        return FileResponse.builder()
                .id(file.getId())
                .tenantId(tenantId)
                .ownerId(ownerId)
                .folderId(folderId)
                .folderName(folderName)
                .originalFilename(file.getOriginalFilename())
                .sanitizedFilename(file.getSanitizedFilename())
                .objectKey(file.getObjectKey())
                .contentType(file.getContentType())
                .fileSize(file.getFileSize())
                .checksum(file.getChecksum())
                .fileStatus(file.getFileStatus())
                .currentVersion(file.getCurrentVersion())
                .isDeleted(file.isDeleted())
                .deletedAt(file.getDeletedAt())
                .isArchived(file.isArchived())
                .archivedAt(file.getArchivedAt())
                .createdAt(file.getCreatedAt())
                .updatedAt(file.getUpdatedAt())
                .downloadUrl(downloadUrl)
                .build();
    }
}
