package com.cloudvault.analytics.controller;

import com.cloudvault.analytics.dto.UploadActivityResponse;
import com.cloudvault.auth.security.CurrentUser;
import com.cloudvault.auth.security.UserPrincipal;
import com.cloudvault.common.dto.ApiResponse;
import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.file.repository.FileRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@RequestMapping("/api/v1/analytics")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Analytics", description = "Real-time tenant analytics and upload activity")
public class AnalyticsController {

    private final FileRepository fileRepository;

    @GetMapping("/upload-activity")
    @Operation(summary = "Get real-time daily upload activity for authenticated tenant")
    public ResponseEntity<ApiResponse<UploadActivityResponse>> getUploadActivity(
            @CurrentUser UserPrincipal principal,
            @RequestParam(defaultValue = "7") int days) {

        int validDays = (days == 30) ? 30 : 7;
        UUID tenantId = principal.getTenantId();

        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate startDate = today.minusDays(validDays - 1);
        java.time.Instant since = startDate.atStartOfDay(ZoneOffset.UTC).toInstant();

        List<FileRecord> files = fileRepository.findSuccessfulUploadsSince(tenantId, since);

        // Map files to daily buckets (formatted as YYYY-MM-DD)
        Map<String, long[]> dailyAggregates = new HashMap<>();
        DateTimeFormatter formatter = DateTimeFormatter.ISO_LOCAL_DATE;

        for (FileRecord f : files) {
            if (f.getCreatedAt() != null) {
                LocalDate date = f.getCreatedAt().atZone(ZoneOffset.UTC).toLocalDate();
                String dateStr = date.format(formatter);
                long[] curr = dailyAggregates.computeIfAbsent(dateStr, k -> new long[]{0L, 0L});
                curr[0]++;
                curr[1] += f.getFileSize();
            }
        }

        List<UploadActivityResponse.DailyUploadData> dataList = new ArrayList<>();
        for (int i = 0; i < validDays; i++) {
            LocalDate d = startDate.plusDays(i);
            String dateStr = d.format(formatter);
            long[] agg = dailyAggregates.getOrDefault(dateStr, new long[]{0L, 0L});
            dataList.add(UploadActivityResponse.DailyUploadData.builder()
                    .date(dateStr)
                    .uploadCount(agg[0])
                    .uploadedBytes(agg[1])
                    .build());
        }

        UploadActivityResponse response = UploadActivityResponse.builder()
                .period(validDays + "_days")
                .data(dataList)
                .build();

        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
