package com.cloudvault.apikey.service;

import com.cloudvault.apikey.dto.ApiKeyCreatedResponse;
import com.cloudvault.apikey.dto.ApiKeyResponse;
import com.cloudvault.apikey.dto.CreateApiKeyRequest;
import com.cloudvault.apikey.entity.ApiKey;
import com.cloudvault.apikey.repository.ApiKeyRepository;
import com.cloudvault.common.exception.ResourceNotFoundException;
import com.cloudvault.common.util.HashUtils;
import com.cloudvault.common.util.TokenGenerator;
import com.cloudvault.tenant.entity.Tenant;
import com.cloudvault.tenant.service.TenantService;
import com.cloudvault.user.entity.User;
import com.cloudvault.user.service.UserService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class ApiKeyService {

    private final ApiKeyRepository apiKeyRepository;
    private final TenantService tenantService;
    private final UserService userService;

    @Transactional
    public ApiKeyCreatedResponse createApiKey(UUID tenantId, UUID userId, CreateApiKeyRequest request) {
        Tenant tenant = tenantService.getTenant(tenantId);
        User user = userId != null ? userService.getUserById(userId) : null;

        String rawKey = TokenGenerator.generateApiKey();
        String keyHash = HashUtils.sha256Hex(rawKey);
        String prefix = rawKey.substring(0, Math.min(14, rawKey.length())) + "...";

        ApiKey apiKey = ApiKey.builder()
                .tenant(tenant)
                .user(user)
                .name(request.getName().trim())
                .keyPrefix(prefix)
                .keyHash(keyHash)
                .expiresAt(request.getExpiresAt())
                .isRevoked(false)
                .build();

        apiKey = apiKeyRepository.save(apiKey);
        log.info("Created API Key '{}' ({}) for tenant: {}", apiKey.getName(), apiKey.getId(), tenant.getName());

        return ApiKeyCreatedResponse.builder()
                .id(apiKey.getId())
                .name(apiKey.getName())
                .keyPrefix(apiKey.getKeyPrefix())
                .rawApiKey(rawKey)
                .expiresAt(apiKey.getExpiresAt())
                .createdAt(apiKey.getCreatedAt())
                .message("Please store this API key safely. You will not be able to view it again.")
                .build();
    }

    @Transactional(readOnly = true)
    public List<ApiKeyResponse> listApiKeys(UUID tenantId) {
        return apiKeyRepository.findByTenantIdOrderByCreatedAtDesc(tenantId)
                .stream()
                .map(ApiKeyResponse::from)
                .toList();
    }

    @Transactional
    public void revokeApiKey(UUID tenantId, UUID apiKeyId) {
        ApiKey apiKey = apiKeyRepository.findByIdAndTenantId(apiKeyId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("API key not found: " + apiKeyId));
        apiKey.setRevoked(true);
        apiKeyRepository.save(apiKey);
        log.info("Revoked API Key '{}' ({}) for tenant: {}", apiKey.getName(), apiKey.getId(), tenantId);
    }

    @Transactional
    public void deleteApiKey(UUID tenantId, UUID apiKeyId) {
        ApiKey apiKey = apiKeyRepository.findByIdAndTenantId(apiKeyId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("API key not found: " + apiKeyId));
        apiKeyRepository.delete(apiKey);
        log.info("Deleted API Key '{}' ({}) for tenant: {}", apiKey.getName(), apiKey.getId(), tenantId);
    }
}
