package com.cloudvault.lifecycle.dto;

import com.cloudvault.lifecycle.entity.LifecyclePolicy;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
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
public class LifecyclePolicyDto {
    private UUID id;

    @NotBlank(message = "Policy name is required")
    private String name;

    @Min(value = 1, message = "Archive days must be at least 1")
    @Builder.Default
    private int archiveAfterDays = 90;

    @Min(value = 1, message = "Delete days must be at least 1")
    @Builder.Default
    private int deleteAfterDays = 30;

    @Builder.Default
    private boolean isActive = true;

    private Instant createdAt;

    public static LifecyclePolicyDto from(LifecyclePolicy policy) {
        return LifecyclePolicyDto.builder()
                .id(policy.getId())
                .name(policy.getName())
                .archiveAfterDays(policy.getArchiveAfterDays())
                .deleteAfterDays(policy.getDeleteAfterDays())
                .isActive(policy.isActive())
                .createdAt(policy.getCreatedAt())
                .build();
    }
}
