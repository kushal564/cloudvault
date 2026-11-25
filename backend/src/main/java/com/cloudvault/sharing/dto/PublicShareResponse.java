package com.cloudvault.sharing.dto;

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
public class PublicShareResponse {
    private UUID shareId;
    private String filename;
    private long fileSize;
    private String contentType;
    private boolean requiresPassword;
    private boolean allowDownload;
    private Instant expiresAt;
    private String downloadUrl; // Presigned S3 download URL once password verified
}
