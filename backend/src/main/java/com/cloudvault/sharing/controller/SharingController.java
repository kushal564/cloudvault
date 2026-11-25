package com.cloudvault.sharing.controller;

import com.cloudvault.auth.security.CurrentUser;
import com.cloudvault.auth.security.UserPrincipal;
import com.cloudvault.common.dto.ApiResponse;
import com.cloudvault.sharing.dto.CreateShareRequest;
import com.cloudvault.sharing.dto.PublicShareAccessRequest;
import com.cloudvault.sharing.dto.PublicShareResponse;
import com.cloudvault.sharing.dto.ShareResponse;
import com.cloudvault.sharing.service.SharingService;
import com.cloudvault.storage.dto.PresignedUrlResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@Tag(name = "Sharing", description = "Secure time-bound, password-protected file sharing links and public access")
public class SharingController {

    private final SharingService sharingService;

    @PostMapping("/files/{fileId}/share")
    @Operation(summary = "Create secure share link for a file")
    public ResponseEntity<ApiResponse<ShareResponse>> createShareLink(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID fileId,
            @Valid @RequestBody CreateShareRequest request,
            HttpServletRequest servletRequest) {
        String baseUrl = servletRequest.getScheme() + "://" + servletRequest.getServerName() +
                (servletRequest.getServerPort() == 80 || servletRequest.getServerPort() == 443 ? "" : ":" + servletRequest.getServerPort());

        ShareResponse response = sharingService.createShareLink(
                principal.getTenantId(), principal.getUserId(), fileId, request, baseUrl);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Share link created", response));
    }

    @GetMapping("/shares")
    @Operation(summary = "List all share links for tenant")
    public ResponseEntity<ApiResponse<List<ShareResponse>>> listShares(
            @CurrentUser UserPrincipal principal,
            HttpServletRequest servletRequest) {
        String baseUrl = servletRequest.getScheme() + "://" + servletRequest.getServerName() +
                (servletRequest.getServerPort() == 80 || servletRequest.getServerPort() == 443 ? "" : ":" + servletRequest.getServerPort());

        List<ShareResponse> response = sharingService.listShares(principal.getTenantId(), baseUrl);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @DeleteMapping("/shares/{id}")
    @Operation(summary = "Revoke share link")
    public ResponseEntity<ApiResponse<Void>> revokeShare(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id) {
        sharingService.revokeShare(principal.getTenantId(), id);
        return ResponseEntity.ok(ApiResponse.success("Share link revoked", null));
    }

    @GetMapping("/shares/public/{token}")
    @Operation(summary = "Public access to view shared file details")
    public ResponseEntity<ApiResponse<PublicShareResponse>> getPublicShare(
            @PathVariable String token,
            @RequestParam(required = false) String password,
            HttpServletRequest servletRequest) {
        PublicShareResponse response = sharingService.getPublicShareDetails(
                token, password, servletRequest.getRemoteAddr(), servletRequest.getHeader("User-Agent"));
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/shares/public/{token}/access")
    @Operation(summary = "Verify password and access password-protected public share")
    public ResponseEntity<ApiResponse<PublicShareResponse>> accessProtectedShare(
            @PathVariable String token,
            @RequestBody(required = false) PublicShareAccessRequest request,
            HttpServletRequest servletRequest) {
        String password = request != null ? request.getPassword() : null;
        PublicShareResponse response = sharingService.getPublicShareDetails(
                token, password, servletRequest.getRemoteAddr(), servletRequest.getHeader("User-Agent"));
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/shares/public/{token}/download")
    @Operation(summary = "Public download endpoint for shared file")
    public ResponseEntity<ApiResponse<PresignedUrlResponse>> downloadSharedFile(
            @PathVariable String token,
            @RequestParam(required = false) String password,
            HttpServletRequest servletRequest) {
        PresignedUrlResponse response = sharingService.getPublicDownloadUrl(
                token, password, servletRequest.getRemoteAddr(), servletRequest.getHeader("User-Agent"));
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
