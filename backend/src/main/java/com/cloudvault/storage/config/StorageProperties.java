package com.cloudvault.storage.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConfigurationProperties(prefix = "cloudvault.storage")
@Data
public class StorageProperties {
    /**
     * Storage provider to use:
     * - "s3" or "aws": Real AWS S3
     * - "minio": Local S3-compatible MinIO
     * - "local": Local filesystem storage
     */
    private String provider = "s3";
    private S3Properties s3 = new S3Properties();
    private MinioProperties minio = new MinioProperties();
    private LocalProperties local = new LocalProperties();
    private long presignedExpirySeconds = 900; // 15 minutes

    @Data
    public static class S3Properties {
        private String endpoint; // null/empty for AWS S3 regional endpoint
        private String region = "ap-south-1";
        private String accessKey;
        private String secretKey;
        private String bucket = "cloudvault-storage-unique-suffix";
        private boolean pathStyleAccess = false; // false for AWS S3 virtual-host addressing
    }

    @Data
    public static class MinioProperties {
        private String endpoint = "http://localhost:9000";
        private String region = "us-east-1";
        private String accessKey = "minioadmin";
        private String secretKey = "minioadmin";
        private String bucket = "cloudvault-bucket";
        private boolean pathStyleAccess = true; // true for MinIO path-style access
    }

    @Data
    public static class LocalProperties {
        private String baseDir = "./storage-data";
    }

    /**
     * Resolves the active S3-compatible configuration based on the selected provider.
     */
    public S3Properties getActiveS3Properties() {
        if ("minio".equalsIgnoreCase(provider)) {
            S3Properties props = new S3Properties();
            props.setEndpoint(minio.getEndpoint());
            props.setRegion(minio.getRegion());
            props.setBucket(minio.getBucket());
            props.setPathStyleAccess(minio.isPathStyleAccess());
            props.setAccessKey(minio.getAccessKey());
            props.setSecretKey(minio.getSecretKey());
            return props;
        } else {
            return s3;
        }
    }
}
