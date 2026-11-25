package com.cloudvault.file.dto;

import com.cloudvault.file.entity.FileStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FileFilterCriteria {
    private String query;
    private UUID folderId;
    @Builder.Default
    private boolean rootOnly = false;
    private String contentType;
    private FileStatus status;
    @Builder.Default
    private int page = 0;
    @Builder.Default
    private int size = 20;
    @Builder.Default
    private String sortBy = "createdAt";
    @Builder.Default
    private String sortDirection = "desc";
}
