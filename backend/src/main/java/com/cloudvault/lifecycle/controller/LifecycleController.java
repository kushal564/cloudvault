package com.cloudvault.lifecycle.controller;

import com.cloudvault.auth.security.CurrentUser;
import com.cloudvault.auth.security.UserPrincipal;
import com.cloudvault.common.dto.ApiResponse;
import com.cloudvault.lifecycle.dto.DeletedFileResponse;
import com.cloudvault.lifecycle.dto.LifecyclePolicyDto;
import com.cloudvault.lifecycle.service.LifecycleService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/lifecycle")
@RequiredArgsConstructor
@Tag(name = "Lifecycle Policies", description = "Retention rules, recycle bin, file restoration, and permanent purge")
public class LifecycleController {

    private final LifecycleService lifecycleService;

    @PostMapping("/policies")
    @Operation(summary = "Create lifecycle retention and archival policy")
    public ResponseEntity<ApiResponse<LifecyclePolicyDto>> createPolicy(
            @CurrentUser UserPrincipal principal,
            @Valid @RequestBody LifecyclePolicyDto dto) {
        LifecyclePolicyDto response = lifecycleService.createPolicy(principal.getTenantId(), dto);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Lifecycle policy created", response));
    }

    @GetMapping("/policies")
    @Operation(summary = "List lifecycle policies for tenant")
    public ResponseEntity<ApiResponse<List<LifecyclePolicyDto>>> listPolicies(
            @CurrentUser UserPrincipal principal) {
        List<LifecyclePolicyDto> response = lifecycleService.listPolicies(principal.getTenantId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @DeleteMapping("/policies/{id}")
    @Operation(summary = "Delete lifecycle policy")
    public ResponseEntity<ApiResponse<Void>> deletePolicy(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id) {
        lifecycleService.deletePolicy(principal.getTenantId(), id);
        return ResponseEntity.ok(ApiResponse.success("Policy deleted", null));
    }

    @GetMapping("/recycle-bin")
    @Operation(summary = "List soft-deleted files in recycle bin")
    public ResponseEntity<ApiResponse<List<DeletedFileResponse>>> getRecycleBin(
            @CurrentUser UserPrincipal principal) {
        List<DeletedFileResponse> response = lifecycleService.getRecycleBinFiles(principal.getTenantId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/recycle-bin/{fileId}/restore")
    @Operation(summary = "Restore file from recycle bin")
    public ResponseEntity<ApiResponse<Void>> restoreFile(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID fileId) {
        lifecycleService.restoreFile(principal.getTenantId(), fileId);
        return ResponseEntity.ok(ApiResponse.success("File restored from trash", null));
    }

    @DeleteMapping("/recycle-bin/{fileId}")
    @Operation(summary = "Permanently purge file from recycle bin and storage")
    public ResponseEntity<ApiResponse<Void>> purgeFile(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID fileId) {
        lifecycleService.purgeFile(principal.getTenantId(), fileId);
        return ResponseEntity.ok(ApiResponse.success("File permanently purged", null));
    }
}
