package com.cloudvault.storage.config;

import com.cloudvault.storage.service.LocalStorageService;
import com.cloudvault.storage.service.S3StorageService;
import com.cloudvault.storage.service.StorageService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;

@Configuration
@Slf4j
public class StorageConfig {

    @Bean
    @Primary
    public StorageService storageService(StorageProperties properties) {
        String provider = properties.getProvider();
        if ("local".equalsIgnoreCase(provider)) {
            log.info("[STORAGE INIT] Active Provider: LOCAL FILESYSTEM (Directory: {})", properties.getLocal().getBaseDir());
            return new LocalStorageService(properties);
        } else if ("minio".equalsIgnoreCase(provider)) {
            var minioProps = properties.getActiveS3Properties();
            log.info("[STORAGE INIT] Active Provider: MINIO S3-COMPATIBLE (Endpoint: {}, Bucket: {}, Region: {})",
                    minioProps.getEndpoint(), minioProps.getBucket(), minioProps.getRegion());
            return new S3StorageService(minioProps, properties.getPresignedExpirySeconds(), "MinIO (S3-Compatible)");
        } else if ("s3".equalsIgnoreCase(provider) || "aws".equalsIgnoreCase(provider)) {
            var s3Props = properties.getActiveS3Properties();
            log.info("[STORAGE INIT] Active Provider: AWS S3 (Bucket: {}, Region: {}, Virtual-Host: {})",
                    s3Props.getBucket(), s3Props.getRegion(), !s3Props.isPathStyleAccess());
            return new S3StorageService(s3Props, properties.getPresignedExpirySeconds(), "AWS S3");
        } else {
            throw new IllegalStateException("Unknown storage provider: '" + provider +
                    "'. Supported providers are 's3' (AWS S3), 'minio' (Local MinIO), and 'local' (Filesystem).");
        }
    }
}
