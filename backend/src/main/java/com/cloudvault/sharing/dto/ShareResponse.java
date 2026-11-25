package com.cloudvault.sharing.dto;

import com.cloudvault.sharing.entity.ShareLink;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ShareResponse {
    private UUID id;
    private UUID fileId;
    private String filename;
    private String rawToken; // Only populated on creation!
    private String shareUrl;
    private String tokenPrefix;
    private boolean isPasswordProtected;
    private boolean allowDownload;
    private boolean isRevoked;
    private int accessCount;
    private Instant expiresAt;
    private Instant createdAt;

    public static ShareResponse from(ShareLink share, String rawToken, String baseUrl) {
        String tokenToUse = rawToken != null ? rawToken : share.getTokenPrefix();
        String shareUrl = baseUrl + "/share/" + tokenToUse;

        return ShareResponse.builder()
                .id(share.getId())
                .fileId(share.getFile().getId())
                .filename(share.getFile().getOriginalFilename())
                .rawToken(rawToken)
                .shareUrl(shareUrl)
                .tokenPrefix(share.getTokenPrefix())
                .isPasswordProtected(share.isPasswordProtected())
                .allowDownload(share.isAllowDownload())
                .isRevoked(share.isRevoked())
                .accessCount(share.getAccessCount())
                .expiresAt(share.getExpiresAt())
                .createdAt(share.getCreatedAt())
                .build();
    }
}
