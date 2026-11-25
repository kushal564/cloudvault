package com.cloudvault.version.dto;

import com.cloudvault.version.entity.FileVersion;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FileVersionResponse {
    private UUID id;
    private UUID fileId;
    private int versionNumber;
    private String objectKey;
    private long fileSize;
    private String checksum;
    private String contentType;
    private Instant createdAt;
    private String downloadUrl;

    public static FileVersionResponse from(FileVersion version) {
        return from(version, null);
    }

    public static FileVersionResponse from(FileVersion version, String downloadUrl) {
        return FileVersionResponse.builder()
                .id(version.getId())
                .fileId(version.getFile().getId())
                .versionNumber(version.getVersionNumber())
                .objectKey(version.getObjectKey())
                .fileSize(version.getFileSize())
                .checksum(version.getChecksum())
                .contentType(version.getContentType())
                .createdAt(version.getCreatedAt())
                .downloadUrl(downloadUrl)
                .build();
    }
}
