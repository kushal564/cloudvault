package com.cloudvault.tenant.dto;

import com.cloudvault.quota.entity.StorageQuota;
import com.cloudvault.tenant.entity.SubscriptionPlan;
import com.cloudvault.tenant.entity.Tenant;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TenantDto {
    private UUID id;
    private String name;
    private String slug;
    private SubscriptionPlan plan;
    private Instant createdAt;
    private long storageQuotaBytes;
    private long storageUsedBytes;

    public static TenantDto from(Tenant tenant) {
        return TenantDto.builder()
                .id(tenant.getId())
                .name(tenant.getName())
                .slug(tenant.getSlug())
                .plan(tenant.getPlan())
                .createdAt(tenant.getCreatedAt())
                .storageQuotaBytes(0L)
                .storageUsedBytes(0L)
                .build();
    }

    public static TenantDto from(Tenant tenant, StorageQuota quota) {
        return TenantDto.builder()
                .id(tenant.getId())
                .name(tenant.getName())
                .slug(tenant.getSlug())
                .plan(tenant.getPlan())
                .createdAt(tenant.getCreatedAt())
                .storageQuotaBytes(quota != null ? quota.getMaxStorageBytes() : 0L)
                .storageUsedBytes(quota != null ? quota.getUsedStorageBytes() : 0L)
                .build();
    }
}
