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

    private final StorageProperties.S3Properties s3Props;
    private final long presignedExpirySeconds;
    private final String engineName;
    private final S3Client s3Client;
    private final S3Presigner s3Presigner;
    private final AwsCredentialsProvider credentialsProvider;
    private final String bucket;
    private volatile boolean healthy = false;
    private volatile String lastErrorMessage = null;

    public S3StorageService(StorageProperties properties) {
        this(properties.getActiveS3Properties(),
             properties.getPresignedExpirySeconds(),
             "minio".equalsIgnoreCase(properties.getProvider()) ? "MinIO (S3-Compatible)" : "AWS S3");
    }

    public S3StorageService(StorageProperties.S3Properties s3Props, long presignedExpirySeconds, String engineName) {
        this.s3Props = s3Props;
        this.presignedExpirySeconds = presignedExpirySeconds > 0 ? presignedExpirySeconds : 900;
        this.engineName = engineName != null ? engineName : "AWS S3";
        this.bucket = s3Props.getBucket();

        if (this.bucket == null || this.bucket.isBlank()) {
            throw new StorageException("S3 bucket name is not configured for provider '" + this.engineName + "'. Please specify a valid bucket name.");
        }

        // 1. Configure Credentials Provider: Use Static if explicit keys configured, otherwise Default Credentials Provider Chain
        if (s3Props.getAccessKey() != null && !s3Props.getAccessKey().isBlank()
                && s3Props.getSecretKey() != null && !s3Props.getSecretKey().isBlank()) {
            log.info("[STORAGE INIT] Configuring {} using static credentials for access key id: [PROTECTED]", this.engineName);
            this.credentialsProvider = StaticCredentialsProvider.create(
                    AwsBasicCredentials.create(s3Props.getAccessKey().trim(), s3Props.getSecretKey().trim()));
        } else {
            log.info("[STORAGE INIT] Configuring {} using AWS default credentials provider chain (IAM / environment / CLI)", this.engineName);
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

        // 2. Custom endpoint only if explicitly provided (e.g., MinIO or LocalStack); absent for real AWS S3
        if (s3Props.getEndpoint() != null && !s3Props.getEndpoint().isBlank()) {
            try {
                URI endpointUri = URI.create(s3Props.getEndpoint().trim());
                clientBuilder.endpointOverride(endpointUri);
                presignerBuilder.endpointOverride(endpointUri);
                log.info("[STORAGE INIT] {} custom endpoint override: {}", this.engineName, endpointUri);
            } catch (Exception ex) {
                log.warn("[STORAGE INIT] Invalid S3 endpoint URI '{}', using default AWS regional endpoint: {}", s3Props.getEndpoint(), ex.getMessage());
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
            // Validate credentials resolve
            try {
                this.credentialsProvider.resolveCredentials();
                log.info("[STORAGE INIT] Credentials resolved successfully for {} storage provider", engineName);
            } catch (Exception credEx) {
                log.error("[STORAGE INIT] Failed to resolve credentials for {}: {}", engineName, credEx.getMessage());
                this.healthy = false;
                this.lastErrorMessage = "Credentials failed to resolve: " + credEx.getMessage();
                return;
            }

            s3Client.headBucket(HeadBucketRequest.builder().bucket(bucket).build());
            this.healthy = true;
            this.lastErrorMessage = null;
            log.info("[STORAGE INIT] {} Bucket '{}' is ready and operational in region {}", engineName, bucket, s3Props.getRegion());
        } catch (NoSuchBucketException e) {
            log.info("[STORAGE INIT] {} Bucket '{}' does not exist. Creating...", engineName, bucket);
            try {
                s3Client.createBucket(CreateBucketRequest.builder().bucket(bucket).build());
                this.healthy = true;
                this.lastErrorMessage = null;
                log.info("[STORAGE INIT] {} Bucket '{}' created successfully", engineName, bucket);
            } catch (Exception ex) {
                this.healthy = false;
                this.lastErrorMessage = "Failed to create S3 bucket: " + ex.getMessage();
                log.error("[STORAGE INIT] Failed to automatically create S3 bucket '{}': {}", bucket, ex.getMessage());
            }
        } catch (Exception e) {
            this.healthy = false;
            this.lastErrorMessage = "Bucket verification failed: " + e.getMessage();
            log.warn("[STORAGE INIT] Unable to verify {} bucket '{}' on startup: {}", engineName, bucket, e.getMessage());
        }
    }

    @Override
    public PresignedUrlResponse generatePresignedUploadUrl(String objectKey, String contentType, long contentLength) {
        try {
            Duration duration = Duration.ofSeconds(this.presignedExpirySeconds);
            // Omit contentType from the PutObjectRequest signature to prevent strict header
            // signing mismatches (e.g. browser charset additions) that trigger S3 403 / CORS failures.
            PutObjectRequest putRequest = PutObjectRequest.builder()
                    .bucket(bucket)
                    .key(objectKey)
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
    public PresignedUrlResponse generatePresignedDownloadUrl(String objectKey, String filename, String contentType, boolean inline) {
        try {
            Duration duration = Duration.ofSeconds(this.presignedExpirySeconds);
            String safeFilename = (filename != null ? filename : "download").replace("\"", "");
            String disposition = (inline ? "inline" : "attachment") + "; filename=\"" + safeFilename + "\"";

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
            Duration duration = Duration.ofSeconds(this.presignedExpirySeconds);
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

    public List<String> listObjectKeys(String prefix) {
        try {
            ListObjectsV2Request request = ListObjectsV2Request.builder()
                    .bucket(bucket)
                    .prefix(prefix != null ? prefix : "")
                    .build();
            ListObjectsV2Response response = s3Client.listObjectsV2(request);
            return response.contents().stream()
                    .map(S3Object::key)
                    .toList();
        } catch (Exception e) {
            throw new StorageException("Failed to list objects in S3: " + e.getMessage(), e);
        }
    }

    public boolean objectExists(String objectKey) {
        try {
            s3Client.headObject(HeadObjectRequest.builder().bucket(bucket).key(objectKey).build());
            return true;
        } catch (NoSuchKeyException e) {
            return false;
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    public boolean isHealthy() {
        try {
            s3Client.headBucket(HeadBucketRequest.builder().bucket(bucket).build());
            this.healthy = true;
            this.lastErrorMessage = null;
            return true;
        } catch (Exception e) {
            this.healthy = false;
            this.lastErrorMessage = e.getMessage();
            return false;
        }
    }

    @Override
    public com.cloudvault.storage.dto.StorageStatusResponse getStorageStatus() {
        boolean credentialsResolved = false;
        try {
            this.credentialsProvider.resolveCredentials();
            credentialsResolved = true;
        } catch (Exception e) {
            // credentials could not be resolved
        }

        boolean currentHealthy = isHealthy();
        String statusMsg;
        if (currentHealthy) {
            statusMsg = String.format("%s connected to bucket '%s' (%s)", engineName, bucket, s3Props.getRegion());
        } else if (!credentialsResolved) {
            statusMsg = String.format("%s credentials not configured or failed to resolve. Please supply valid credentials.", engineName);
        } else {
            statusMsg = String.format("%s bucket '%s' unreachable or offline (%s)", engineName, bucket,
                    lastErrorMessage != null ? lastErrorMessage : "Check bucket permissions and network connectivity");
        }

        return com.cloudvault.storage.dto.StorageStatusResponse.builder()
                .provider("s3")
                .engineName(engineName)
                .bucket(bucket)
                .region(s3Props.getRegion())
                .healthy(currentHealthy)
                .configured(credentialsResolved)
                .statusMessage(statusMsg)
                .build();
    }
}
