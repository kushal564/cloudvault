package com.cloudvault.tenant.controller;

import com.cloudvault.auth.security.CurrentUser;
import com.cloudvault.auth.security.UserPrincipal;
import com.cloudvault.common.dto.ApiResponse;
import com.cloudvault.quota.dto.StorageUsageResponse;
import com.cloudvault.quota.service.QuotaService;
import com.cloudvault.tenant.dto.SubscriptionResponse;
import com.cloudvault.tenant.dto.TenantDto;
import com.cloudvault.tenant.dto.UpdatePlanRequest;
import com.cloudvault.tenant.entity.SubscriptionPlan;
import com.cloudvault.tenant.entity.Tenant;
import com.cloudvault.tenant.service.TenantService;
import com.cloudvault.user.dto.InviteUserRequest;
import com.cloudvault.user.dto.TenantUserDto;
import com.cloudvault.user.dto.UpdateUserRoleRequest;
import com.cloudvault.user.dto.UpdateUserStatusRequest;
import com.cloudvault.user.entity.Role;
import com.cloudvault.user.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/tenant")
@RequiredArgsConstructor
@Tag(name = "Tenant Management", description = "Tenant administration, access control, user roles, and subscription billing")
public class TenantManagementController {

    private final UserService userService;
    private final TenantService tenantService;
    private final QuotaService quotaService;

    // ============================================================
    // User & Access Management (Admin only)
    // ============================================================

    @GetMapping("/users")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "List all users belonging to the current organization tenant")
    public ResponseEntity<ApiResponse<List<TenantUserDto>>> listTenantUsers(@CurrentUser UserPrincipal principal) {
        List<TenantUserDto> users = userService.listTenantUsers(principal.getTenantId());
        return ResponseEntity.ok(ApiResponse.success(users));
    }

    @PostMapping("/users/invite")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Invite or add a user to the organization with a designated role")
    public ResponseEntity<ApiResponse<TenantUserDto>> inviteUser(
            @CurrentUser UserPrincipal principal,
            @Valid @RequestBody InviteUserRequest request) {
        TenantUserDto created = userService.inviteUser(principal.getTenantId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("User successfully added to organization", created));
    }

    @PatchMapping("/users/{userId}/role")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Change a user's role within the organization (Admin only)")
    public ResponseEntity<ApiResponse<TenantUserDto>> updateUserRole(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID userId,
            @Valid @RequestBody UpdateUserRoleRequest request) {
        TenantUserDto updated = userService.updateUserRole(
                principal.getTenantId(), userId, request.getRole(), principal.getUserId());
        return ResponseEntity.ok(ApiResponse.success("User role updated successfully", updated));
    }

    @PatchMapping("/users/{userId}/status")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Activate or suspend a user's access to the organization (Admin only)")
    public ResponseEntity<ApiResponse<TenantUserDto>> updateUserStatus(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID userId,
            @Valid @RequestBody UpdateUserStatusRequest request) {
        TenantUserDto updated = userService.updateUserStatus(
                principal.getTenantId(), userId, request.getStatus(), principal.getUserId());
        return ResponseEntity.ok(ApiResponse.success("User status updated successfully", updated));
    }

    @DeleteMapping("/users/{userId}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Remove a user's membership and access to the organization (Admin only)")
    public ResponseEntity<ApiResponse<Void>> removeUser(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID userId) {
        userService.removeUserFromTenant(principal.getTenantId(), userId, principal.getUserId());
        return ResponseEntity.ok(ApiResponse.success("User successfully removed from organization", null));
    }

    // ============================================================
    // Subscription & Billing Management
    // ============================================================

    @GetMapping("/subscription")
    @Operation(summary = "Get current organization subscription plan, limits, and usage")
    public ResponseEntity<ApiResponse<SubscriptionResponse>> getSubscription(@CurrentUser UserPrincipal principal) {
        Tenant tenant = tenantService.getTenant(principal.getTenantId());
        StorageUsageResponse usage = quotaService.getStorageUsage(principal.getTenantId());

        long quotaBytes = usage.getMaxStorageBytes() > 0 ? usage.getMaxStorageBytes() : tenant.getPlan().getMaxStorageBytes();
        long usedBytes = usage.getUsedStorageBytes();
        long remainingBytes = Math.max(0, quotaBytes - usedBytes);
        double usagePercent = usage.getUsagePercentage();
        long fileCount = usage.getTotalFiles();

        boolean canManage = principal.getRole() == Role.ADMIN;

        List<SubscriptionResponse.PlanDetailDto> availablePlans = Arrays.asList(
                SubscriptionResponse.PlanDetailDto.builder()
                        .plan(SubscriptionPlan.FREE)
                        .name("Free Tier")
                        .price("$0 / month")
                        .storageBytes(SubscriptionPlan.FREE.getMaxStorageBytes())
                        .maxFiles(SubscriptionPlan.FREE.getMaxFiles())
                        .features(List.of("10 GB S3 Object Storage", "Direct Presigned Uploads", "SHA-256 Duplicate Check", "Community Support"))
                        .isCurrent(tenant.getPlan() == SubscriptionPlan.FREE)
                        .build(),
                SubscriptionResponse.PlanDetailDto.builder()
                        .plan(SubscriptionPlan.PRO)
                        .name("Pro Tier")
                        .price("$49 / month")
                        .storageBytes(SubscriptionPlan.PRO.getMaxStorageBytes())
                        .maxFiles(SubscriptionPlan.PRO.getMaxFiles())
                        .features(List.of("100 GB S3 Object Storage", "S3 Multipart Uploads (up to 5GB)", "Full RAG AI Document Search", "Custom Webhook Retries", "Priority Email Support"))
                        .isCurrent(tenant.getPlan() == SubscriptionPlan.PRO)
                        .build(),
                SubscriptionResponse.PlanDetailDto.builder()
                        .plan(SubscriptionPlan.ENTERPRISE)
                        .name("Business / Enterprise")
                        .price("$199 / month")
                        .storageBytes(SubscriptionPlan.ENTERPRISE.getMaxStorageBytes())
                        .maxFiles(SubscriptionPlan.ENTERPRISE.getMaxFiles())
                        .features(List.of("1 TB S3 High-Performance Storage", "Unlimited Team Members & RBAC", "Dedicated Vector Search Store", "Automated Retention Archival", "24/7 Dedicated SLA"))
                        .isCurrent(tenant.getPlan() == SubscriptionPlan.ENTERPRISE)
                        .build()
        );

        SubscriptionResponse response = SubscriptionResponse.builder()
                .tenantId(tenant.getId())
                .tenantName(tenant.getName())
                .plan(tenant.getPlan())
                .status("ACTIVE")
                .storageQuotaBytes(quotaBytes)
                .storageUsedBytes(usedBytes)
                .remainingBytes(remainingBytes)
                .usagePercent(usagePercent)
                .maxFiles(tenant.getPlan().getMaxFiles())
                .currentFiles(fileCount)
                .canManage(canManage)
                .availablePlans(availablePlans)
                .build();

        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PatchMapping("/subscription")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update organization subscription plan (Admin only)")
    public ResponseEntity<ApiResponse<TenantDto>> updateSubscription(
            @CurrentUser UserPrincipal principal,
            @Valid @RequestBody UpdatePlanRequest request) {
        TenantDto updated = tenantService.updatePlan(principal.getTenantId(), request.getPlan());
        return ResponseEntity.ok(ApiResponse.success("Subscription plan updated successfully", updated));
    }

    @GetMapping("/details")
    @Operation(summary = "Get current organization details")
    public ResponseEntity<ApiResponse<TenantDto>> getTenantDetails(@CurrentUser UserPrincipal principal) {
        TenantDto dto = tenantService.getTenantDto(principal.getTenantId());
        return ResponseEntity.ok(ApiResponse.success(dto));
    }

    @PatchMapping("/details")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update organization company name (Admin only)")
    public ResponseEntity<ApiResponse<TenantDto>> updateTenantDetails(
            @CurrentUser UserPrincipal principal,
            @RequestBody java.util.Map<String, String> body) {
        String name = body.get("name");
        if (name == null || name.isBlank()) {
            throw new com.cloudvault.common.exception.ApiException("Organization name cannot be blank");
        }
        TenantDto updated = tenantService.updateTenantName(principal.getTenantId(), name);
        return ResponseEntity.ok(ApiResponse.success("Organization details updated successfully", updated));
    }
}
