package com.cloudvault.lifecycle.dto;

import com.cloudvault.file.entity.FileRecord;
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
public class DeletedFileResponse {
    private UUID id;
    private String filename;
    private long fileSize;
    private String contentType;
    private Instant deletedAt;
    private int daysRemainingUntilPurge;

    public static DeletedFileResponse from(FileRecord file, int retentionDays) {
        int daysRemaining = 0;
        if (file.getDeletedAt() != null) {
            long daysPassed = java.time.Duration.between(file.getDeletedAt(), Instant.now()).toDays();
            daysRemaining = (int) Math.max(0, retentionDays - daysPassed);
        }

        return DeletedFileResponse.builder()
                .id(file.getId())
                .filename(file.getOriginalFilename())
                .fileSize(file.getFileSize())
                .contentType(file.getContentType())
                .deletedAt(file.getDeletedAt())
                .daysRemainingUntilPurge(daysRemaining)
                .build();
    }
}
