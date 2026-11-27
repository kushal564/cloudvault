package com.cloudvault.storage.service;

import com.cloudvault.common.exception.StorageException;
import com.cloudvault.storage.config.StorageProperties;
import com.cloudvault.storage.dto.CompletedPartDto;
import com.cloudvault.storage.dto.MultipartUploadInitResponse;
import com.cloudvault.storage.dto.PresignedUrlResponse;
import com.cloudvault.storage.dto.StorageObjectMetadata;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;

import java.io.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
public class LocalStorageService implements StorageService {

    private final Path basePath;

    public LocalStorageService(StorageProperties properties) {
        this.basePath = Paths.get(properties.getLocal().getBaseDir()).toAbsolutePath().normalize();
    }

    @PostConstruct
    public void init() {
        try {
            Files.createDirectories(basePath);
            Files.createDirectories(basePath.resolve("multipart"));
            log.info("Initialized local file storage at: {}", basePath);
        } catch (IOException e) {
            log.error("Failed to create local storage directory: {}", e.getMessage());
        }
    }

    @Override
    public PresignedUrlResponse generatePresignedUploadUrl(String objectKey, String contentType, long contentLength) {
        String url = "/api/v1/storage/local-file/upload?key=" + objectKey;
        return PresignedUrlResponse.builder()
                .url(url)
                .httpMethod("PUT")
                .expiresAt(Instant.now().plusSeconds(900))
                .headers(Map.of("Content-Type", contentType))
                .build();
    }

    @Override
    public PresignedUrlResponse generatePresignedDownloadUrl(String objectKey, String filename, String contentType, boolean inline) {
        String encodedName = java.net.URLEncoder.encode(filename != null ? filename : "file", java.nio.charset.StandardCharsets.UTF_8);
        String url = "/api/v1/storage/local-file/download?key=" + objectKey + "&filename=" + encodedName + "&inline=" + inline;
        return PresignedUrlResponse.builder()
                .url(url)
                .httpMethod("GET")
                .expiresAt(Instant.now().plusSeconds(900))
                .build();
    }

    @Override
    public MultipartUploadInitResponse initiateMultipartUpload(String objectKey, String contentType) {
        String uploadId = UUID.randomUUID().toString();
        try {
            Files.createDirectories(basePath.resolve("multipart").resolve(uploadId));
        } catch (IOException e) {
            throw new StorageException("Failed to initialize multipart directory: " + e.getMessage(), e);
        }
        return MultipartUploadInitResponse.builder()
                .uploadId(uploadId)
                .objectKey(objectKey)
                .bucket("local-storage")
                .build();
    }

    @Override
    public PresignedUrlResponse generatePresignedPartUploadUrl(String objectKey, String uploadId, int partNumber) {
        String url = "/api/v1/storage/local-file/part?uploadId=" + uploadId + "&partNumber=" + partNumber;
        return PresignedUrlResponse.builder()
                .url(url)
                .httpMethod("PUT")
                .expiresAt(Instant.now().plusSeconds(900))
                .build();
    }

    @Override
    public void completeMultipartUpload(String objectKey, String uploadId, List<CompletedPartDto> parts) {
        Path targetFile = resolveObjectPath(objectKey);
        Path uploadDir = basePath.resolve("multipart").resolve(uploadId);

        try {
            Files.createDirectories(targetFile.getParent());
            try (OutputStream out = Files.newOutputStream(targetFile, StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING)) {
                List<CompletedPartDto> sorted = parts.stream()
                        .sorted(Comparator.comparingInt(CompletedPartDto::getPartNumber))
                        .toList();

                for (CompletedPartDto part : sorted) {
                    Path partFile = uploadDir.resolve("part_" + part.getPartNumber());
                    if (Files.exists(partFile)) {
                        Files.copy(partFile, out);
                        Files.deleteIfExists(partFile);
                    }
                }
            }
            Files.deleteIfExists(uploadDir);
            log.info("Completed local multipart assemble for object: {}", objectKey);
        } catch (IOException e) {
            throw new StorageException("Failed to assemble multipart file: " + e.getMessage(), e);
        }
    }

    @Override
    public void abortMultipartUpload(String objectKey, String uploadId) {
        Path uploadDir = basePath.resolve("multipart").resolve(uploadId);
        try {
            if (Files.exists(uploadDir)) {
                try (var stream = Files.walk(uploadDir)) {
                    stream.sorted(Comparator.reverseOrder()).forEach(p -> {
                        try {
                            Files.deleteIfExists(p);
                        } catch (IOException ignored) {}
                    });
                }
            }
        } catch (Exception e) {
            log.warn("Failed to clean up aborted multipart upload: {}", e.getMessage());
        }
    }

    @Override
    public StorageObjectMetadata getObjectMetadata(String objectKey) {
        Path path = resolveObjectPath(objectKey);
        if (!Files.exists(path)) {
            throw new StorageException("Local file not found: " + objectKey);
        }
        try {
            long size = Files.size(path);
            String probe = Files.probeContentType(path);
            return StorageObjectMetadata.builder()
                    .objectKey(objectKey)
                    .contentLength(size)
                    .contentType(probe != null ? probe : "application/octet-stream")
                    .lastModified(Files.getLastModifiedTime(path).toInstant())
                    .build();
        } catch (IOException e) {
            throw new StorageException("Failed to read metadata for: " + objectKey, e);
        }
    }

    @Override
    public InputStream getObjectInputStream(String objectKey) {
        Path path = resolveObjectPath(objectKey);
        try {
            return Files.newInputStream(path);
        } catch (IOException e) {
            throw new StorageException("Failed to open input stream for: " + objectKey, e);
        }
    }

    @Override
    public void deleteObject(String objectKey) {
        Path path = resolveObjectPath(objectKey);
        try {
            Files.deleteIfExists(path);
        } catch (IOException e) {
            throw new StorageException("Failed to delete local file: " + objectKey, e);
        }
    }

    @Override
    public void putObject(String objectKey, byte[] data, String contentType) {
        Path path = resolveObjectPath(objectKey);
        try {
            Files.createDirectories(path.getParent());
            Files.write(path, data, StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING);
        } catch (IOException e) {
            throw new StorageException("Failed to write local file: " + objectKey, e);
        }
    }

    public void putPart(String uploadId, int partNumber, InputStream inputStream) {
        Path uploadDir = basePath.resolve("multipart").resolve(uploadId);
        try {
            Files.createDirectories(uploadDir);
            Path partFile = uploadDir.resolve("part_" + partNumber);
            Files.copy(inputStream, partFile, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new StorageException("Failed to write local part: " + partNumber, e);
        }
    }

    @Override
    public boolean isHealthy() {
        return Files.isDirectory(basePath);
    }

    @Override
    public com.cloudvault.storage.dto.StorageStatusResponse getStorageStatus() {
        boolean healthy = isHealthy();
        return com.cloudvault.storage.dto.StorageStatusResponse.builder()
                .provider("local")
                .engineName("Local Filesystem")
                .bucket(basePath.toString())
                .region("local")
                .healthy(healthy)
                .configured(true)
                .statusMessage(healthy ? "Local storage online at " + basePath : "Local storage directory unreachable")
                .build();
    }

    private Path resolveObjectPath(String objectKey) {
        // Prevent path traversal
        String safeKey = objectKey.replaceAll("\\.\\.", "_");
        return basePath.resolve(safeKey).normalize();
    }
}
