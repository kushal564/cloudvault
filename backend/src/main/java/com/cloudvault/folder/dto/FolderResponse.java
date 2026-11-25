package com.cloudvault.folder.dto;

import com.cloudvault.folder.entity.Folder;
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
public class FolderResponse {
    private UUID id;
    private String name;
    private String path;
    private UUID parentFolderId;
    private Instant createdAt;
    private Instant updatedAt;
    @Builder.Default
    private long fileCount = 0L;
    @Builder.Default
    private long totalSizeBytes = 0L;

    public static FolderResponse from(Folder folder) {
        return FolderResponse.builder()
                .id(folder.getId())
                .name(folder.getName())
                .path(folder.getPath())
                .parentFolderId(folder.getParentFolder() != null ? folder.getParentFolder().getId() : null)
                .createdAt(folder.getCreatedAt())
                .updatedAt(folder.getUpdatedAt())
                .fileCount(0L)
                .totalSizeBytes(0L)
                .build();
    }

    public static FolderResponse from(Folder folder, long fileCount, long totalSizeBytes) {
        return FolderResponse.builder()
                .id(folder.getId())
                .name(folder.getName())
                .path(folder.getPath())
                .parentFolderId(folder.getParentFolder() != null ? folder.getParentFolder().getId() : null)
                .createdAt(folder.getCreatedAt())
                .updatedAt(folder.getUpdatedAt())
                .fileCount(fileCount)
                .totalSizeBytes(totalSizeBytes)
                .build();
    }
}
