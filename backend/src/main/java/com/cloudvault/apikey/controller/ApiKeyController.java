package com.cloudvault.apikey.controller;

import com.cloudvault.apikey.dto.ApiKeyCreatedResponse;
import com.cloudvault.apikey.dto.ApiKeyResponse;
import com.cloudvault.apikey.dto.CreateApiKeyRequest;
import com.cloudvault.apikey.service.ApiKeyService;
import com.cloudvault.auth.security.CurrentUser;
import com.cloudvault.auth.security.UserPrincipal;
import com.cloudvault.common.dto.ApiResponse;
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
@RequestMapping("/api/v1/api-keys")
@RequiredArgsConstructor
@Tag(name = "Developer API Keys", description = "Manage programmatic API access keys")
public class ApiKeyController {

    private final ApiKeyService apiKeyService;

    @PostMapping
    @Operation(summary = "Create developer API key (displayed once)")
    public ResponseEntity<ApiResponse<ApiKeyCreatedResponse>> createApiKey(
            @CurrentUser UserPrincipal principal,
            @Valid @RequestBody CreateApiKeyRequest request) {
        ApiKeyCreatedResponse response = apiKeyService.createApiKey(
                principal.getTenantId(), principal.getUserId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("API key created successfully", response));
    }

    @GetMapping
    @Operation(summary = "List all API keys for tenant")
    public ResponseEntity<ApiResponse<List<ApiKeyResponse>>> listApiKeys(@CurrentUser UserPrincipal principal) {
        List<ApiKeyResponse> response = apiKeyService.listApiKeys(principal.getTenantId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PatchMapping("/{id}/revoke")
    @Operation(summary = "Revoke API key")
    public ResponseEntity<ApiResponse<Void>> revokeApiKey(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id) {
        apiKeyService.revokeApiKey(principal.getTenantId(), id);
        return ResponseEntity.ok(ApiResponse.success("API key revoked", null));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete API key")
    public ResponseEntity<ApiResponse<Void>> deleteApiKey(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id) {
        apiKeyService.deleteApiKey(principal.getTenantId(), id);
        return ResponseEntity.ok(ApiResponse.success("API key deleted", null));
    }
}
