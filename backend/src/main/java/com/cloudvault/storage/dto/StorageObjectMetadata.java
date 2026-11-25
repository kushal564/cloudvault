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
public class StorageObjectMetadata {
    private String objectKey;
    private long contentLength;
    private String contentType;
    private String eTag;
    private Instant lastModified;
    private Map<String, String> userMetadata;
}
