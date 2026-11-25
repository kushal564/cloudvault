package com.cloudvault.folder.controller;

import com.cloudvault.auth.security.CurrentUser;
import com.cloudvault.auth.security.UserPrincipal;
import com.cloudvault.common.dto.ApiResponse;
import com.cloudvault.folder.dto.CreateFolderRequest;
import com.cloudvault.folder.dto.FolderResponse;
import com.cloudvault.folder.dto.UpdateFolderRequest;
import com.cloudvault.folder.service.FolderService;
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
@RequestMapping("/api/v1/folders")
@RequiredArgsConstructor
@Tag(name = "Folders", description = "Folder hierarchy and organizational management")
public class FolderController {

    private final FolderService folderService;

    @PostMapping
    @Operation(summary = "Create folder")
    public ResponseEntity<ApiResponse<FolderResponse>> createFolder(
            @CurrentUser UserPrincipal principal,
            @Valid @RequestBody CreateFolderRequest request) {
        FolderResponse response = folderService.createFolder(
                principal.getTenantId(), principal.getUserId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Folder created", response));
    }

    @GetMapping
    @Operation(summary = "List folders (root or by parent folder ID)")
    public ResponseEntity<ApiResponse<List<FolderResponse>>> listFolders(
            @CurrentUser UserPrincipal principal,
            @RequestParam(required = false) UUID parentFolderId) {
        List<FolderResponse> response = folderService.listFolders(principal.getTenantId(), parentFolderId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/all")
    @Operation(summary = "List all folders for tenant")
    public ResponseEntity<ApiResponse<List<FolderResponse>>> listAllFolders(
            @CurrentUser UserPrincipal principal) {
        List<FolderResponse> response = folderService.listAllFolders(principal.getTenantId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get folder details")
    public ResponseEntity<ApiResponse<FolderResponse>> getFolder(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id) {
        FolderResponse response = folderService.getFolder(principal.getTenantId(), id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Update folder name or path")
    public ResponseEntity<ApiResponse<FolderResponse>> updateFolder(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateFolderRequest request) {
        FolderResponse response = folderService.updateFolder(principal.getTenantId(), id, request);
        return ResponseEntity.ok(ApiResponse.success("Folder updated", response));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete folder")
    public ResponseEntity<ApiResponse<Void>> deleteFolder(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id) {
        folderService.deleteFolder(principal.getTenantId(), id);
        return ResponseEntity.ok(ApiResponse.success("Folder deleted", null));
    }
}
