package com.cloudvault.quota.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StorageAnalyticsResponse {
    private StorageUsageResponse quota;
    private Map<String, Long> storageByType;
    private Map<String, Long> filesByType;
    private List<DailyActivityDto> recentActivity;
    private List<TopFileDto> topFiles;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DailyActivityDto {
        private String date;
        private long uploads;
        private long bytesUploaded;
        private long deletes;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TopFileDto {
        private String id;
        private String name;
        private String contentType;
        private long size;
        private String createdAt;
    }
}
