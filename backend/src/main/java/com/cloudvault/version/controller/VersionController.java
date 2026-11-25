package com.cloudvault.version.controller;

import com.cloudvault.auth.security.CurrentUser;
import com.cloudvault.auth.security.UserPrincipal;
import com.cloudvault.common.dto.ApiResponse;
import com.cloudvault.storage.dto.PresignedUrlResponse;
import com.cloudvault.version.dto.CreateVersionRequest;
import com.cloudvault.version.dto.FileVersionResponse;
import com.cloudvault.version.service.VersionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/files/{fileId}/versions")
@RequiredArgsConstructor
@Tag(name = "File Versions", description = "File version history, immutable version storage, and restoration")
public class VersionController {

    private final VersionService versionService;

    @GetMapping
    @Operation(summary = "List all versions of a file")
    public ResponseEntity<ApiResponse<List<FileVersionResponse>>> listVersions(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID fileId) {
        List<FileVersionResponse> response = versionService.listVersions(principal.getTenantId(), fileId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/initiate")
    @Operation(summary = "Initiate upload for a new version")
    public ResponseEntity<ApiResponse<PresignedUrlResponse>> initiateVersion(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID fileId,
            @Valid @RequestBody CreateVersionRequest request) {
        PresignedUrlResponse response = versionService.initiateNewVersion(
                principal.getTenantId(), principal.getUserId(), fileId, request);
        return ResponseEntity.ok(ApiResponse.success("Version upload initiated", response));
    }

    @PostMapping("/commit")
    @Operation(summary = "Commit new version after upload")
    public ResponseEntity<ApiResponse<FileVersionResponse>> commitVersion(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID fileId,
            @RequestParam String objectKey,
            @RequestParam long fileSize,
            @RequestParam(required = false) String checksum,
            @RequestParam(required = false) String contentType) {
        FileVersionResponse response = versionService.commitNewVersion(
                principal.getTenantId(), principal.getUserId(), fileId, objectKey, fileSize, checksum, contentType);
        return ResponseEntity.ok(ApiResponse.success("Version committed", response));
    }

    @PostMapping("/{versionId}/restore")
    @Operation(summary = "Restore a previous version as the current file version")
    public ResponseEntity<ApiResponse<FileVersionResponse>> restoreVersion(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID fileId,
            @PathVariable UUID versionId) {
        FileVersionResponse response = versionService.restoreVersion(
                principal.getTenantId(), principal.getUserId(), fileId, versionId);
        return ResponseEntity.ok(ApiResponse.success("Version restored", response));
    }
}
