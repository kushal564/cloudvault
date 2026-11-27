package com.cloudvault.file.controller;

import com.cloudvault.auth.security.CurrentUser;
import com.cloudvault.auth.security.UserPrincipal;
import com.cloudvault.common.dto.ApiResponse;
import com.cloudvault.common.dto.PageResponse;
import com.cloudvault.file.dto.FileFilterCriteria;
import com.cloudvault.file.dto.FileResponse;
import com.cloudvault.file.dto.UpdateFileRequest;
import com.cloudvault.file.entity.FileStatus;
import com.cloudvault.file.service.FileService;
import com.cloudvault.storage.dto.PresignedUrlResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/files")
@RequiredArgsConstructor
@Tag(name = "Files", description = "File metadata, operations, searching, and presigned download access")
public class FileController {

    private final FileService fileService;

    @GetMapping
    @Operation(summary = "List and search files with pagination and filters")
    public ResponseEntity<ApiResponse<PageResponse<FileResponse>>> listFiles(
            @CurrentUser UserPrincipal principal,
            @RequestParam(required = false) String query,
            @RequestParam(required = false) UUID folderId,
            @RequestParam(required = false, defaultValue = "false") boolean rootOnly,
            @RequestParam(required = false) String contentType,
            @RequestParam(required = false) FileStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDirection) {

        FileFilterCriteria criteria = FileFilterCriteria.builder()
                .query(query)
                .folderId(folderId)
                .rootOnly(rootOnly)
                .contentType(contentType)
                .status(status)
                .page(page)
                .size(size)
                .sortBy(sortBy)
                .sortDirection(sortDirection)
                .build();

        Page<FileResponse> files = fileService.listFiles(principal.getTenantId(), criteria);
        return ResponseEntity.ok(ApiResponse.success(PageResponse.from(files)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get file details and metadata")
    public ResponseEntity<ApiResponse<FileResponse>> getFile(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id) {
        FileResponse response = fileService.getFile(principal.getTenantId(), id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{id}/download")
    @Operation(summary = "Generate short-lived presigned download URL for file")
    public ResponseEntity<ApiResponse<PresignedUrlResponse>> getDownloadUrl(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id) {
        PresignedUrlResponse response = fileService.getDownloadPresignedUrl(principal.getTenantId(), id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{id}/preview")
    @Operation(summary = "Generate short-lived presigned inline preview URL for file")
    public ResponseEntity<ApiResponse<PresignedUrlResponse>> getPreviewUrl(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id) {
        PresignedUrlResponse response = fileService.getPreviewPresignedUrl(principal.getTenantId(), id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Rename file or move to folder")
    public ResponseEntity<ApiResponse<FileResponse>> updateFile(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateFileRequest request) {
        FileResponse response = fileService.updateFile(principal.getTenantId(), id, request);
        return ResponseEntity.ok(ApiResponse.success("File updated", response));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Move file to trash (soft delete)")
    public ResponseEntity<ApiResponse<Void>> deleteFile(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id) {
        fileService.softDeleteFile(principal.getTenantId(), id);
        return ResponseEntity.ok(ApiResponse.success("File moved to trash", null));
    }
}
