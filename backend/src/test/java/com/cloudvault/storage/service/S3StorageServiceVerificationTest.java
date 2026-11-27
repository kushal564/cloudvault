package com.cloudvault.storage.service;

import com.cloudvault.storage.config.StorageProperties;
import com.cloudvault.storage.dto.StorageObjectMetadata;
import com.cloudvault.storage.dto.StorageStatusResponse;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class S3StorageServiceVerificationTest {

    @Test
    @DisplayName("Verify Spring Boot S3StorageService operations against AWS S3")
    void testS3StorageServiceOperations() throws Exception {
        StorageProperties properties = new StorageProperties();
        properties.setProvider("s3");
        properties.getS3().setBucket("cloudvault-storage-unique-suffix");
        properties.getS3().setRegion("ap-south-1");
        properties.getS3().setEndpoint(null);
        properties.getS3().setPathStyleAccess(false);

        S3StorageService s3Service = new S3StorageService(properties);

        try {
            // 1. HeadBucket / Health
            boolean healthy = s3Service.isHealthy();
            System.out.println("[VERIFY] 1. HeadBucket isHealthy: " + healthy);
            assertTrue(healthy, "S3StorageService.isHealthy() should return true for valid AWS bucket");

            // 2. StorageStatus API
            StorageStatusResponse status = s3Service.getStorageStatus();
            System.out.println("[VERIFY] 2. Storage status: " + status.getStatusMessage() + " | Healthy: " + status.isHealthy());
            assertTrue(status.isHealthy());
            assertEquals("AWS S3", status.getEngineName());
            assertEquals("cloudvault-storage-unique-suffix", status.getBucket());
            assertEquals("ap-south-1", status.getRegion());

            // 3. ListObjectsV2
            List<String> initialKeys = s3Service.listObjectKeys("cloudvault-diagnostics/");
            System.out.println("[VERIFY] 3. ListObjectsV2 count in diagnostic prefix: " + initialKeys.size());
            assertNotNull(initialKeys);

            // 4. PutObject
            String testKey = "cloudvault-diagnostics/spring-boot-s3-test-" + System.currentTimeMillis() + ".txt";
            byte[] testPayload = ("CloudVault S3 Verification at " + System.currentTimeMillis()).getBytes(StandardCharsets.UTF_8);
            s3Service.putObject(testKey, testPayload, "text/plain");
            System.out.println("[VERIFY] 4. PutObject uploaded: " + testKey + " (" + testPayload.length + " bytes)");

            // 5. HeadObject
            StorageObjectMetadata metadata = s3Service.getObjectMetadata(testKey);
            System.out.println("[VERIFY] 5. HeadObject verified: " + metadata.getObjectKey() + " | Size: " + metadata.getContentLength() + " bytes | ETag: " + metadata.getETag());
            assertEquals(testPayload.length, metadata.getContentLength());
            assertNotNull(metadata.getETag());

            // 6. GetObject
            try (InputStream stream = s3Service.getObjectInputStream(testKey)) {
                byte[] downloaded = stream.readAllBytes();
                System.out.println("[VERIFY] 6. GetObject downloaded: " + downloaded.length + " bytes");
                assertArrayEquals(testPayload, downloaded, "Downloaded payload must match uploaded payload");
            }

            // 7. DeleteObject
            s3Service.deleteObject(testKey);
            System.out.println("[VERIFY] 7. DeleteObject executed: " + testKey);

            // Verify clean up
            assertFalse(s3Service.objectExists(testKey), "Test object should no longer exist after DeleteObject");
            System.out.println("[VERIFY] All 6 S3StorageService operations completed successfully!");

        } finally {
            s3Service.cleanup();
        }
    }
}
