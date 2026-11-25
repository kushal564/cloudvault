package com.cloudvault.storage.service;

import com.cloudvault.common.exception.StorageException;
import com.cloudvault.storage.config.StorageProperties;
import com.cloudvault.storage.dto.CompletedPartDto;
import com.cloudvault.storage.dto.MultipartUploadInitResponse;
import com.cloudvault.storage.dto.PresignedUrlResponse;
import com.cloudvault.storage.dto.StorageObjectMetadata;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.AwsCredentialsProvider;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.*;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;
import software.amazon.awssdk.services.s3.presigner.model.UploadPartPresignRequest;

import java.io.InputStream;
import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

@Slf4j
public class S3StorageService implements StorageService {

    private final StorageProperties properties;
    private final S3Client s3Client;
    private final S3Presigner s3Presigner;
    private final AwsCredentialsProvider credentialsProvider;
    private final String bucket;

    public S3StorageService(StorageProperties properties) {
        this.properties = properties;
        this.bucket = properties.getS3().getBucket();

        StorageProperties.S3Properties s3Props = properties.getS3();

        // 1. Configure Credentials Provider: Use Static if explicit keys configured, otherwise Default Credentials Provider Chain
        if (s3Props.getAccessKey() != null && !s3Props.getAccessKey().isBlank()
                && s3Props.getSecretKey() != null && !s3Props.getSecretKey().isBlank()) {
            log.info("Configuring S3 storage using static AWS credentials for access key id: [PROTECTED]");
            this.credentialsProvider = StaticCredentialsProvider.create(
                    AwsBasicCredentials.create(s3Props.getAccessKey().trim(), s3Props.getSecretKey().trim()));
        } else {
            log.info("Configuring S3 storage using AWS default credentials provider chain (environment/IAM/CLI profile)");
            this.credentialsProvider = DefaultCredentialsProvider.create();
        }

        S3Configuration s3Config = S3Configuration.builder()
                .pathStyleAccessEnabled(s3Props.isPathStyleAccess())
                .build();

        Region region = Region.of(s3Props.getRegion() != null && !s3Props.getRegion().isBlank()
                ? s3Props.getRegion().trim() : "ap-south-1");

        var clientBuilder = S3Client.builder()
                .region(region)
                .credentialsProvider(this.credentialsProvider)
                .serviceConfiguration(s3Config);

        var presignerBuilder = S3Presigner.builder()
                .region(region)
                .credentialsProvider(this.credentialsProvider)
                .serviceConfiguration(s3Config);

        // 2. Custom endpoint only if explicitly provided (e.g., MinIO or LocalStack); absent for AWS S3
        if (s3Props.getEndpoint() != null && !s3Props.getEndpoint().isBlank()) {
            try {
                URI endpointUri = URI.create(s3Props.getEndpoint().trim());
                clientBuilder.endpointOverride(endpointUri);
                presignerBuilder.endpointOverride(endpointUri);
                log.info("S3 custom endpoint override configured: {}", endpointUri);
            } catch (Exception ex) {
                log.warn("Invalid S3 endpoint URI '{}', using default AWS regional endpoint: {}", s3Props.getEndpoint(), ex.getMessage());
            }
        }

        this.s3Client = clientBuilder.build();
        this.s3Presigner = presignerBuilder.build();
    }

    @PreDestroy
    public void cleanup() {
        log.info("Closing S3 client and presigner resources");
        try {
            if (s3Presigner != null) {
                s3Presigner.close();
            }
        } catch (Exception e) {
            log.warn("Error closing S3Presigner: {}", e.getMessage());
        }
        try {
            if (s3Client != null) {
                s3Client.close();
            }
        } catch (Exception e) {
            log.warn("Error closing S3Client: {}", e.getMessage());
        }
        try {
            if (credentialsProvider instanceof AutoCloseable autoCloseable) {
                autoCloseable.close();
            }
        } catch (Exception e) {
            log.warn("Error closing credentials provider: {}", e.getMessage());
        }
    }

    @PostConstruct
    public void initBucket() {
        try {
            s3Client.headBucket(HeadBucketRequest.builder().bucket(bucket).build());
            log.info("S3 Bucket '{}' is ready", bucket);
        } catch (NoSuchBucketException e) {
            log.info("S3 Bucket '{}' does not exist. Creating...", bucket);
            try {
                s3Client.createBucket(CreateBucketRequest.builder().bucket(bucket).build());
                log.info("S3 Bucket '{}' created successfully", bucket);
            } catch (Exception ex) {
                log.warn("Failed to automatically create S3 bucket '{}': {}", bucket, ex.getMessage());
            }
        } catch (Exception e) {
            log.warn("Unable to verify S3 bucket '{}' on startup (MinIO/S3 might be offline): {}", bucket, e.getMessage());
        }
    }

    @Override
    public PresignedUrlResponse generatePresignedUploadUrl(String objectKey, String contentType, long contentLength) {
        try {
            Duration duration = Duration.ofSeconds(properties.getPresignedExpirySeconds());
            PutObjectRequest putRequest = PutObjectRequest.builder()
                    .bucket(bucket)
                    .key(objectKey)
                    .contentType(contentType)
                    .build();

            PutObjectPresignRequest presignRequest = PutObjectPresignRequest.builder()
                    .signatureDuration(duration)
                    .putObjectRequest(putRequest)
                    .build();

            var presigned = s3Presigner.presignPutObject(presignRequest);
            return PresignedUrlResponse.builder()
                    .url(presigned.url().toString())
                    .httpMethod("PUT")
                    .expiresAt(Instant.now().plus(duration))
                    .headers(Map.of("Content-Type", contentType))
                    .build();
        } catch (Exception e) {
            throw new StorageException("Failed to generate presigned upload URL: " + e.getMessage(), e);
        }
    }

    @Override
    public PresignedUrlResponse generatePresignedDownloadUrl(String objectKey, String filename, String contentType) {
        try {
            Duration duration = Duration.ofSeconds(properties.getPresignedExpirySeconds());
            String disposition = "attachment; filename=\"" + (filename != null ? filename : "download") + "\"";

            GetObjectRequest getRequest = GetObjectRequest.builder()
                    .bucket(bucket)
                    .key(objectKey)
                    .responseContentDisposition(disposition)
                    .responseContentType(contentType)
                    .build();

            GetObjectPresignRequest presignRequest = GetObjectPresignRequest.builder()
                    .signatureDuration(duration)
                    .getObjectRequest(getRequest)
                    .build();

            var presigned = s3Presigner.presignGetObject(presignRequest);
            return PresignedUrlResponse.builder()
                    .url(presigned.url().toString())
                    .httpMethod("GET")
                    .expiresAt(Instant.now().plus(duration))
                    .build();
        } catch (Exception e) {
            throw new StorageException("Failed to generate presigned download URL: " + e.getMessage(), e);
        }
    }

    @Override
    public MultipartUploadInitResponse initiateMultipartUpload(String objectKey, String contentType) {
        try {
            CreateMultipartUploadRequest createRequest = CreateMultipartUploadRequest.builder()
                    .bucket(bucket)
                    .key(objectKey)
                    .contentType(contentType)
                    .build();

            CreateMultipartUploadResponse response = s3Client.createMultipartUpload(createRequest);
            return MultipartUploadInitResponse.builder()
                    .uploadId(response.uploadId())
                    .objectKey(objectKey)
                    .bucket(bucket)
                    .build();
        } catch (Exception e) {
            throw new StorageException("Failed to initiate multipart upload: " + e.getMessage(), e);
        }
    }

    @Override
    public PresignedUrlResponse generatePresignedPartUploadUrl(String objectKey, String uploadId, int partNumber) {
        try {
            Duration duration = Duration.ofSeconds(properties.getPresignedExpirySeconds());
            UploadPartRequest partRequest = UploadPartRequest.builder()
                    .bucket(bucket)
                    .key(objectKey)
                    .uploadId(uploadId)
                    .partNumber(partNumber)
                    .build();

            UploadPartPresignRequest presignRequest = UploadPartPresignRequest.builder()
                    .signatureDuration(duration)
                    .uploadPartRequest(partRequest)
                    .build();

            var presigned = s3Presigner.presignUploadPart(presignRequest);
            return PresignedUrlResponse.builder()
                    .url(presigned.url().toString())
                    .httpMethod("PUT")
                    .expiresAt(Instant.now().plus(duration))
                    .build();
        } catch (Exception e) {
            throw new StorageException("Failed to generate part upload URL: " + e.getMessage(), e);
        }
    }

    @Override
    public void completeMultipartUpload(String objectKey, String uploadId, List<CompletedPartDto> parts) {
        try {
            List<CompletedPart> completedParts = parts.stream()
                    .sorted(Comparator.comparingInt(CompletedPartDto::getPartNumber))
                    .map(p -> CompletedPart.builder()
                            .partNumber(p.getPartNumber())
                            .eTag(p.getETag())
                            .build())
                    .toList();

            CompletedMultipartUpload multipartUpload = CompletedMultipartUpload.builder()
                    .parts(completedParts)
                    .build();

            CompleteMultipartUploadRequest completeRequest = CompleteMultipartUploadRequest.builder()
                    .bucket(bucket)
                    .key(objectKey)
                    .uploadId(uploadId)
                    .multipartUpload(multipartUpload)
                    .build();

            s3Client.completeMultipartUpload(completeRequest);
            log.info("Completed multipart upload for object: {}", objectKey);
        } catch (Exception e) {
            throw new StorageException("Failed to complete multipart upload: " + e.getMessage(), e);
        }
    }

    @Override
    public void abortMultipartUpload(String objectKey, String uploadId) {
        try {
            AbortMultipartUploadRequest abortRequest = AbortMultipartUploadRequest.builder()
                    .bucket(bucket)
                    .key(objectKey)
                    .uploadId(uploadId)
                    .build();
            s3Client.abortMultipartUpload(abortRequest);
            log.info("Aborted multipart upload: {} for object: {}", uploadId, objectKey);
        } catch (Exception e) {
            log.warn("Failed to abort multipart upload: {}", e.getMessage());
        }
    }

    @Override
    public StorageObjectMetadata getObjectMetadata(String objectKey) {
        try {
            HeadObjectRequest headRequest = HeadObjectRequest.builder()
                    .bucket(bucket)
                    .key(objectKey)
                    .build();
            HeadObjectResponse response = s3Client.headObject(headRequest);
            return StorageObjectMetadata.builder()
                    .objectKey(objectKey)
                    .contentLength(response.contentLength())
                    .contentType(response.contentType())
                    .eTag(response.eTag())
                    .lastModified(response.lastModified())
                    .userMetadata(response.metadata())
                    .build();
        } catch (Exception e) {
            throw new StorageException("Failed to fetch object metadata: " + e.getMessage(), e);
        }
    }

    @Override
    public InputStream getObjectInputStream(String objectKey) {
        try {
            GetObjectRequest getRequest = GetObjectRequest.builder()
                    .bucket(bucket)
                    .key(objectKey)
                    .build();
            return s3Client.getObject(getRequest);
        } catch (Exception e) {
            throw new StorageException("Failed to fetch object stream: " + e.getMessage(), e);
        }
    }

    @Override
    public void deleteObject(String objectKey) {
        try {
            DeleteObjectRequest deleteRequest = DeleteObjectRequest.builder()
                    .bucket(bucket)
                    .key(objectKey)
                    .build();
            s3Client.deleteObject(deleteRequest);
            log.info("Deleted object from S3: {}", objectKey);
        } catch (Exception e) {
            throw new StorageException("Failed to delete object from S3: " + e.getMessage(), e);
        }
    }

    @Override
    public void putObject(String objectKey, byte[] data, String contentType) {
        try {
            PutObjectRequest putRequest = PutObjectRequest.builder()
                    .bucket(bucket)
                    .key(objectKey)
                    .contentType(contentType)
                    .contentLength((long) data.length)
                    .build();
            s3Client.putObject(putRequest, RequestBody.fromBytes(data));
        } catch (Exception e) {
            throw new StorageException("Failed to upload object to S3: " + e.getMessage(), e);
        }
    }

    @Override
    public boolean isHealthy() {
        try {
            s3Client.headBucket(HeadBucketRequest.builder().bucket(bucket).build());
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
