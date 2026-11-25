package com.cloudvault.storage.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConfigurationProperties(prefix = "cloudvault.storage")
@Data
public class StorageProperties {
    private String provider = "local"; // local or s3
    private S3Properties s3 = new S3Properties();
    private LocalProperties local = new LocalProperties();
    private long presignedExpirySeconds = 900; // 15 minutes

    @Data
    public static class S3Properties {
        private String endpoint; // null by default for AWS S3; set for MinIO/LocalStack
        private String region = "ap-south-1";
        private String accessKey;
        private String secretKey;
        private String bucket = "cloudvault-storage-unique-suffix";
        private boolean pathStyleAccess = false; // false for AWS S3 virtual-host addressing
    }

    @Data
    public static class LocalProperties {
        private String baseDir = "./storage-data";
    }
}
