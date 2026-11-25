package com.cloudvault.upload.dto;

import com.cloudvault.storage.dto.PresignedUrlResponse;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InitiateUploadResponse {
    private UUID sessionId;
    private UUID fileId;
    private String objectKey;
    private boolean isMultipart;
    private long partSize;
    private int totalParts;
    private PresignedUrlResponse singleUploadUrl; // Present if single presigned PUT
    private String presignedUrl; // Convenience direct upload URL for single uploads
    private List<PartUrlDto> partUrls; // Available if multipart
    private Instant expiresAt;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PartUrlDto {
        private int partNumber;
        private String uploadUrl;
    }
}
