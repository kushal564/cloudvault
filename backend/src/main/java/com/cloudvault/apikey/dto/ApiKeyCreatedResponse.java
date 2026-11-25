package com.cloudvault.apikey.dto;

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
public class ApiKeyCreatedResponse {
    private UUID id;
    private String name;
    private String keyPrefix;
    private String rawApiKey; // Displayed ONLY once!
    private Instant expiresAt;
    private Instant createdAt;
    private String message;
}
