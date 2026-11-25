package com.cloudvault.storage.service;

import com.cloudvault.storage.dto.CompletedPartDto;
import com.cloudvault.storage.dto.MultipartUploadInitResponse;
import com.cloudvault.storage.dto.PresignedUrlResponse;
import com.cloudvault.storage.dto.StorageObjectMetadata;

import java.io.InputStream;
import java.util.List;

public interface StorageService {

    PresignedUrlResponse generatePresignedUploadUrl(String objectKey, String contentType, long contentLength);

    PresignedUrlResponse generatePresignedDownloadUrl(String objectKey, String filename, String contentType);

    MultipartUploadInitResponse initiateMultipartUpload(String objectKey, String contentType);

    PresignedUrlResponse generatePresignedPartUploadUrl(String objectKey, String uploadId, int partNumber);

    void completeMultipartUpload(String objectKey, String uploadId, List<CompletedPartDto> parts);

    void abortMultipartUpload(String objectKey, String uploadId);

    StorageObjectMetadata getObjectMetadata(String objectKey);

    InputStream getObjectInputStream(String objectKey);

    void deleteObject(String objectKey);

    void putObject(String objectKey, byte[] data, String contentType);

    boolean isHealthy();
}
