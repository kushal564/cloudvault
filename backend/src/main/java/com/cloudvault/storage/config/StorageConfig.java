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
            log.info("Configuring StorageService with Local file system provider (directory: {})",
                    properties.getLocal().getBaseDir());
            return new LocalStorageService(properties);
        } else {
            log.info("Configuring StorageService with S3 / MinIO provider (endpoint: {}, bucket: {})",
                    properties.getS3().getEndpoint(), properties.getS3().getBucket());
            return new S3StorageService(properties);
        }
    }
}
