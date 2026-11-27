package com.cloudvault.analytics.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UploadActivityResponse {
    private String period; // "7_days" or "30_days"
    private String timezone; // Resolved IANA reporting timezone
    private List<DailyUploadData> data;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DailyUploadData {
        private String date; // "YYYY-MM-DD"
        private long uploadCount;
        private long uploadedBytes;
        private long deleteCount;
    }
}
