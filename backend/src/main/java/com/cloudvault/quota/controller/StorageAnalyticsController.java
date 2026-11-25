package com.cloudvault.quota.controller;

import com.cloudvault.auth.security.CurrentUser;
import com.cloudvault.auth.security.UserPrincipal;
import com.cloudvault.common.dto.ApiResponse;
import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.quota.dto.StorageAnalyticsResponse;
import com.cloudvault.quota.dto.StorageUsageResponse;
import com.cloudvault.quota.service.QuotaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/v1/storage")
@RequiredArgsConstructor
@Tag(name = "Storage Analytics", description = "Tenant storage usage, quotas, file distribution and analytics")
public class StorageAnalyticsController {

    private final QuotaService quotaService;
    private final FileRepository fileRepository;

    @GetMapping("/usage")
    @Operation(summary = "Get current storage quota and usage summary")
    public ResponseEntity<ApiResponse<StorageUsageResponse>> getUsage(@CurrentUser UserPrincipal principal) {
        StorageUsageResponse response = quotaService.getStorageUsage(principal.getTenantId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/analytics")
    @Operation(summary = "Get detailed storage analytics, file type distributions and growth")
    public ResponseEntity<ApiResponse<StorageAnalyticsResponse>> getAnalytics(@CurrentUser UserPrincipal principal) {
        UUID tenantId = principal.getTenantId();
        StorageUsageResponse usage = quotaService.getStorageUsage(tenantId);

        // Group by content type
        List<Object[]> typeStats = fileRepository.getFileStatsByContentType(tenantId);
        Map<String, Long> storageByType = new LinkedHashMap<>();
        Map<String, Long> filesByType = new LinkedHashMap<>();

        for (Object[] row : typeStats) {
            String type = (String) row[0];
            Long count = ((Number) row[1]).longValue();
            Long bytes = row[2] != null ? ((Number) row[2]).longValue() : 0L;

            String label = simplifyContentType(type);
            storageByType.merge(label, bytes, Long::sum);
            filesByType.merge(label, count, Long::sum);
        }

        // Top largest files
        List<FileRecord> largest = fileRepository.findTop10ByTenantIdAndIsDeletedFalseOrderByFileSizeDesc(tenantId);
        List<StorageAnalyticsResponse.TopFileDto> topFiles = largest.stream().map(f ->
                StorageAnalyticsResponse.TopFileDto.builder()
                        .id(f.getId().toString())
                        .name(f.getOriginalFilename())
                        .contentType(f.getContentType())
                        .size(f.getFileSize())
                        .createdAt(f.getCreatedAt().toString())
                        .build()
        ).toList();

        // Real recent activity data (last 7 days aggregate from actual file records)
        List<StorageAnalyticsResponse.DailyActivityDto> activity = new ArrayList<>();
        LocalDate today = LocalDate.now(java.time.ZoneOffset.UTC);
        LocalDate startDate = today.minusDays(6);
        java.time.Instant since = startDate.atStartOfDay(java.time.ZoneOffset.UTC).toInstant();

        List<FileRecord> recentCreated = fileRepository.findSuccessfulUploadsSince(tenantId, since);
        Map<String, long[]> dailyAggregates = new HashMap<>();
        java.time.format.DateTimeFormatter formatter = java.time.format.DateTimeFormatter.ISO_LOCAL_DATE;

        for (FileRecord f : recentCreated) {
            if (f.getCreatedAt() != null) {
                String dStr = f.getCreatedAt().atZone(java.time.ZoneOffset.UTC).toLocalDate().format(formatter);
                long[] curr = dailyAggregates.computeIfAbsent(dStr, k -> new long[]{0L, 0L});
                curr[0]++;
                curr[1] += f.getFileSize();
            }
        }

        for (int i = 0; i < 7; i++) {
            LocalDate d = startDate.plusDays(i);
            String dateStr = d.format(formatter);
            long[] agg = dailyAggregates.getOrDefault(dateStr, new long[]{0L, 0L});
            activity.add(StorageAnalyticsResponse.DailyActivityDto.builder()
                    .date(dateStr)
                    .uploads(agg[0])
                    .bytesUploaded(agg[1])
                    .build());
        }

        StorageAnalyticsResponse response = StorageAnalyticsResponse.builder()
                .quota(usage)
                .storageByType(storageByType)
                .filesByType(filesByType)
                .recentActivity(activity)
                .topFiles(topFiles)
                .build();

        return ResponseEntity.ok(ApiResponse.success(response));
    }

    private String simplifyContentType(String raw) {
        if (raw == null) return "Other";
        raw = raw.toLowerCase();
        if (raw.contains("pdf")) return "PDF Documents";
        if (raw.contains("image")) return "Images";
        if (raw.contains("text") || raw.contains("markdown")) return "Text & Markdown";
        if (raw.contains("json") || raw.contains("xml")) return "Data / JSON";
        if (raw.contains("zip") || raw.contains("tar") || raw.contains("compressed")) return "Archives";
        if (raw.contains("video")) return "Videos";
        if (raw.contains("audio")) return "Audio";
        return "Other";
    }
}
