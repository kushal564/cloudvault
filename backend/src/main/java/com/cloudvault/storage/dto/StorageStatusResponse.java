package com.cloudvault.storage.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StorageStatusResponse {
    private String provider; // "s3" or "local"
    private String engineName; // "AWS S3", "MinIO (S3-Compatible)", or "Local Filesystem"
    private String bucket; // bucket name or base directory path
    private String region; // "ap-south-1", "us-east-1", "local"
    private boolean healthy;
    private boolean configured;
    private String statusMessage;
}
