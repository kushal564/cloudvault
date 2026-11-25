package com.cloudvault.storage.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PresignedUrlResponse {
    private String url;
    private String httpMethod;
    private Instant expiresAt;
    private Map<String, String> headers;

    /**
     * Backward-compatibility helper for frontend clients expecting 'downloadUrl'.
     * Returns the same value as 'url'.
     */
    public String getDownloadUrl() {
        return this.url;
    }
}
