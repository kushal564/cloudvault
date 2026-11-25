package com.cloudvault.sharing.service;

import com.cloudvault.audit.service.AuditService;
import com.cloudvault.common.exception.ApiException;
import com.cloudvault.common.exception.ResourceNotFoundException;
import com.cloudvault.common.exception.UnauthorizedException;
import com.cloudvault.common.util.HashUtils;
import com.cloudvault.common.util.TokenGenerator;
import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.quota.service.QuotaService;
import com.cloudvault.sharing.dto.CreateShareRequest;
import com.cloudvault.sharing.dto.PublicShareResponse;
import com.cloudvault.sharing.dto.ShareResponse;
import com.cloudvault.sharing.entity.ShareAccessLog;
import com.cloudvault.sharing.entity.ShareLink;
import com.cloudvault.sharing.repository.ShareAccessLogRepository;
import com.cloudvault.sharing.repository.ShareLinkRepository;
import com.cloudvault.storage.dto.PresignedUrlResponse;
import com.cloudvault.storage.service.StorageService;
import com.cloudvault.user.entity.User;
import com.cloudvault.user.service.UserService;
import com.cloudvault.webhook.service.WebhookService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class SharingService {

    private final ShareLinkRepository shareLinkRepository;
    private final ShareAccessLogRepository accessLogRepository;
    private final FileRepository fileRepository;
    private final UserService userService;
    private final StorageService storageService;
    private final QuotaService quotaService;
    private final PasswordEncoder passwordEncoder;
    private final WebhookService webhookService;
    private final AuditService auditService;

    @Transactional
    public ShareResponse createShareLink(UUID tenantId, UUID userId, UUID fileId, CreateShareRequest request, String baseUrl) {
        FileRecord file = fileRepository.findByIdAndTenantIdAndIsDeletedFalse(fileId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("File not found: " + fileId));
        User user = userId != null ? userService.getUserById(userId) : null;

        String rawToken = TokenGenerator.generateShareToken();
        String tokenHash = HashUtils.sha256Hex(rawToken);
        String prefix = rawToken.substring(0, Math.min(16, rawToken.length())) + "...";

        String passwordHash = null;
        if (request.getPassword() != null && !request.getPassword().isBlank()) {
            passwordHash = passwordEncoder.encode(request.getPassword().trim());
        }

        ShareLink shareLink = ShareLink.builder()
                .tenant(file.getTenant())
                .file(file)
                .createdBy(user)
                .tokenHash(tokenHash)
                .tokenPrefix(prefix)
                .passwordHash(passwordHash)
                .allowDownload(request.isAllowDownload())
                .isRevoked(false)
                .accessCount(0)
                .expiresAt(request.getExpiresAt())
                .build();

        shareLink = shareLinkRepository.save(shareLink);

        webhookService.dispatchEventAsync(tenantId, "file.shared", Map.of(
                "fileId", file.getId().toString(),
                "shareId", shareLink.getId().toString(),
                "expiresAt", shareLink.getExpiresAt().toString()
        ));

        auditService.recordLog(file.getTenant(), user, "SHARE_FILE", "SHARE",
                shareLink.getId().toString(), "Created share link for " + file.getOriginalFilename(), null);

        log.info("Created share link for file {} (expires: {})", file.getOriginalFilename(), shareLink.getExpiresAt());
        return ShareResponse.from(shareLink, rawToken, baseUrl);
    }

    @Transactional(readOnly = true)
    public List<ShareResponse> listShares(UUID tenantId, String baseUrl) {
        return shareLinkRepository.findByTenantIdOrderByCreatedAtDesc(tenantId)
                .stream()
                .map(s -> ShareResponse.from(s, null, baseUrl))
                .toList();
    }

    @Transactional
    public void revokeShare(UUID tenantId, UUID shareId) {
        ShareLink shareLink = shareLinkRepository.findByIdAndTenantId(shareId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Share link not found: " + shareId));
        shareLink.setRevoked(true);
        shareLinkRepository.save(shareLink);
        log.info("Revoked share link: {} for tenant: {}", shareId, tenantId);
    }

    @Transactional
    public PublicShareResponse getPublicShareDetails(String rawToken, String password, String ipAddress, String userAgent) {
        String tokenHash = HashUtils.sha256Hex(rawToken.trim());
        ShareLink shareLink = shareLinkRepository.findActiveByTokenHash(tokenHash)
                .orElseThrow(() -> new ResourceNotFoundException("Share link not found, expired, or revoked"));

        if (!shareLink.isValid()) {
            throw new ApiException("This share link has expired or been revoked");
        }

        boolean requiresPassword = shareLink.isPasswordProtected();
        String downloadUrl = null;

        if (requiresPassword) {
            if (password == null || password.isBlank()) {
                // Return metadata indicating password is required without generating download URL
                return PublicShareResponse.builder()
                        .shareId(shareLink.getId())
                        .filename(shareLink.getFile().getOriginalFilename())
                        .fileSize(shareLink.getFile().getFileSize())
                        .contentType(shareLink.getFile().getContentType())
                        .requiresPassword(true)
                        .allowDownload(shareLink.isAllowDownload())
                        .expiresAt(shareLink.getExpiresAt())
                        .downloadUrl(null)
                        .build();
            }

            if (!passwordEncoder.matches(password.trim(), shareLink.getPasswordHash())) {
                throw new UnauthorizedException("Incorrect password for protected share link");
            }
        }

        // Increment access count
        shareLink.setAccessCount(shareLink.getAccessCount() + 1);
        shareLinkRepository.save(shareLink);

        // Record access log
        ShareAccessLog accessLog = ShareAccessLog.builder()
                .shareLink(shareLink)
                .ipAddress(ipAddress)
                .userAgent(userAgent)
                .action("VIEWED")
                .build();
        accessLogRepository.save(accessLog);

        if (shareLink.isAllowDownload()) {
            PresignedUrlResponse presigned = storageService.generatePresignedDownloadUrl(
                    shareLink.getFile().getObjectKey(),
                    shareLink.getFile().getOriginalFilename(),
                    shareLink.getFile().getContentType());
            downloadUrl = presigned.getUrl();
        }

        return PublicShareResponse.builder()
                .shareId(shareLink.getId())
                .filename(shareLink.getFile().getOriginalFilename())
                .fileSize(shareLink.getFile().getFileSize())
                .contentType(shareLink.getFile().getContentType())
                .requiresPassword(false)
                .allowDownload(shareLink.isAllowDownload())
                .expiresAt(shareLink.getExpiresAt())
                .downloadUrl(downloadUrl)
                .build();
    }

    @Transactional
    public PresignedUrlResponse getPublicDownloadUrl(String rawToken, String password, String ipAddress, String userAgent) {
        String tokenHash = HashUtils.sha256Hex(rawToken.trim());
        ShareLink shareLink = shareLinkRepository.findActiveByTokenHash(tokenHash)
                .orElseThrow(() -> new ResourceNotFoundException("Share link not found, expired, or revoked"));

        if (!shareLink.isValid()) {
            throw new ApiException("This share link has expired or been revoked");
        }
        if (!shareLink.isAllowDownload()) {
            throw new ApiException("Download is not permitted for this share link");
        }

        if (shareLink.isPasswordProtected()) {
            if (password == null || !passwordEncoder.matches(password.trim(), shareLink.getPasswordHash())) {
                throw new UnauthorizedException("Valid password required to download");
            }
        }

        quotaService.incrementDownloads(shareLink.getTenant().getId());

        ShareAccessLog accessLog = ShareAccessLog.builder()
                .shareLink(shareLink)
                .ipAddress(ipAddress)
                .userAgent(userAgent)
                .action("DOWNLOADED")
                .build();
        accessLogRepository.save(accessLog);

        return storageService.generatePresignedDownloadUrl(
                shareLink.getFile().getObjectKey(),
                shareLink.getFile().getOriginalFilename(),
                shareLink.getFile().getContentType());
    }
}
