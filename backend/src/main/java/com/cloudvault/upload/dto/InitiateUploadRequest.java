package com.cloudvault.upload.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InitiateUploadRequest {

    @NotBlank(message = "Filename is required")
    private String filename;

    @Min(value = 1, message = "File size must be greater than 0")
    private long fileSize;

    private String contentType;

    private String checksum; // Optional pre-calculated SHA-256 for duplicate detection

    private UUID folderId; // Optional folder assignment
}
