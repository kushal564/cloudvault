package com.cloudvault.upload.controller;

import com.cloudvault.auth.security.CurrentUser;
import com.cloudvault.auth.security.UserPrincipal;
import com.cloudvault.common.dto.ApiResponse;
import com.cloudvault.file.dto.FileResponse;
import com.cloudvault.upload.dto.*;
import com.cloudvault.upload.service.UploadService;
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
@RequestMapping("/api/v1/uploads")
@RequiredArgsConstructor
@Tag(name = "Uploads", description = "Direct S3 presigned single and multipart upload lifecycle")
public class UploadController {

    private final UploadService uploadService;

    @PostMapping("/initiate")
    @Operation(summary = "Initiate single or multipart upload session")
    public ResponseEntity<ApiResponse<InitiateUploadResponse>> initiateUpload(
            @CurrentUser UserPrincipal principal,
            @Valid @RequestBody InitiateUploadRequest request) {
        InitiateUploadResponse response = uploadService.initiateUpload(
                principal.getTenantId(), principal.getUserId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Upload session initiated", response));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get upload session state and part progress for resumable uploads")
    public ResponseEntity<ApiResponse<UploadSessionResponse>> getSession(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id) {
        UploadSessionResponse response = uploadService.getSession(principal.getTenantId(), id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping
    @Operation(summary = "List recent upload sessions for tenant")
    public ResponseEntity<ApiResponse<List<UploadSessionResponse>>> listSessions(
            @CurrentUser UserPrincipal principal) {
        List<UploadSessionResponse> response = uploadService.listSessions(principal.getTenantId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{id}/parts/{partNumber}/url")
    @Operation(summary = "Generate fresh presigned part URL for multipart upload")
    public ResponseEntity<ApiResponse<UploadPartUrlResponse>> getPartUrl(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id,
            @PathVariable int partNumber) {
        UploadPartUrlResponse response = uploadService.getPartUploadUrl(principal.getTenantId(), id, partNumber);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/{id}/parts")
    @Operation(summary = "Record completed part for resumability")
    public ResponseEntity<ApiResponse<Void>> recordPart(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id,
            @RequestParam int partNumber,
            @RequestParam(required = false) String etag) {
        uploadService.recordPartUploaded(principal.getTenantId(), id, partNumber, etag);
        return ResponseEntity.ok(ApiResponse.success("Part recorded", null));
    }

    @PostMapping("/{id}/complete")
    @Operation(summary = "Complete multipart or single upload and trigger document processing")
    public ResponseEntity<ApiResponse<FileResponse>> completeUpload(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody(required = false) CompleteUploadRequest request) {
        CompleteUploadRequest req = request != null ? request : new CompleteUploadRequest();
        FileResponse response = uploadService.completeUpload(principal.getTenantId(), id, req);
        return ResponseEntity.ok(ApiResponse.success("Upload completed and queued for processing", response));
    }

    @PostMapping("/{id}/cancel")
    @Operation(summary = "Cancel upload session and release reserved quota")
    public ResponseEntity<ApiResponse<Void>> cancelUpload(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id) {
        uploadService.cancelUpload(principal.getTenantId(), id);
        return ResponseEntity.ok(ApiResponse.success("Upload session cancelled", null));
    }
}
