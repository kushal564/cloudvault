package com.cloudvault.quota.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StorageUsageResponse {
    private UUID tenantId;
    private long maxStorageBytes;
    private long usedStorageBytes;
    private long reservedStorageBytes;
    private long availableStorageBytes;
    private double usagePercentage;
    private long totalFiles;
    private long totalUploads;
    private long totalDownloads;

    // Backward-compatibility aliases for frontend components expecting different field names
    @JsonProperty("storageQuotaBytes")
    public long getStorageQuotaBytes() {
        return maxStorageBytes;
    }

    @JsonProperty("storageUsedBytes")
    public long getStorageUsedBytesAlias() {
        return usedStorageBytes;
    }

    @JsonProperty("fileCount")
    public long getFileCount() {
        return totalFiles;
    }

    @JsonProperty("uploadCount")
    public long getUploadCount() {
        return totalUploads;
    }

    @JsonProperty("downloadCount")
    public long getDownloadCount() {
        return totalDownloads;
    }
}
