package com.cloudvault.tenant.dto;

import com.cloudvault.tenant.entity.SubscriptionPlan;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdatePlanRequest {

    @NotNull(message = "Plan is required")
    private SubscriptionPlan plan;
}
