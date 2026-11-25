package com.cloudvault.tenant.dto;

import com.cloudvault.tenant.entity.SubscriptionPlan;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SubscriptionResponse {
    private UUID tenantId;
    private String tenantName;
    private SubscriptionPlan plan;
    private String status;
    private long storageQuotaBytes;
    private long storageUsedBytes;
    private long remainingBytes;
    private double usagePercent;
    private int maxFiles;
    private long currentFiles;
    private boolean canManage;
    private List<PlanDetailDto> availablePlans;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PlanDetailDto {
        private SubscriptionPlan plan;
        private String name;
        private String price;
        private long storageBytes;
        private int maxFiles;
        private List<String> features;
        private boolean isCurrent;
    }
}
