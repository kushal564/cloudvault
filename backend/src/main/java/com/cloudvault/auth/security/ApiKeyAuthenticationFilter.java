package com.cloudvault.auth.security;

import com.cloudvault.apikey.entity.ApiKey;
import com.cloudvault.apikey.repository.ApiKeyRepository;
import com.cloudvault.common.util.HashUtils;
import com.cloudvault.tenant.context.TenantContext;
import com.cloudvault.user.entity.Role;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Optional;

@Component
@RequiredArgsConstructor
@Slf4j
public class ApiKeyAuthenticationFilter extends OncePerRequestFilter {

    private final ApiKeyRepository apiKeyRepository;

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain) throws ServletException, IOException {

        // If user is already authenticated via JWT, skip API key check
        if (SecurityContextHolder.getContext().getAuthentication() != null &&
            SecurityContextHolder.getContext().getAuthentication().isAuthenticated()) {
            filterChain.doFilter(request, response);
            return;
        }

        String rawApiKey = request.getHeader("X-API-Key");
        if (rawApiKey == null || rawApiKey.isBlank()) {
            filterChain.doFilter(request, response);
            return;
        }

        try {
            String keyHash = HashUtils.sha256Hex(rawApiKey.trim());
            Optional<ApiKey> apiKeyOpt = apiKeyRepository.findActiveByKeyHash(keyHash);

            if (apiKeyOpt.isPresent()) {
                ApiKey apiKey = apiKeyOpt.get();
                if (apiKey.isValid()) {
                    apiKey.setLastUsedAt(Instant.now());
                    apiKeyRepository.save(apiKey);

                    UserPrincipal principal = UserPrincipal.builder()
                            .userId(apiKey.getUser() != null ? apiKey.getUser().getId() : null)
                            .email(apiKey.getUser() != null ? apiKey.getUser().getEmail() : "api-key@" + apiKey.getTenant().getSlug())
                            .tenantId(apiKey.getTenant().getId())
                            .tenantName(apiKey.getTenant().getName())
                            .role(Role.ADMIN) // API keys have full programmatic tenant access
                            .isApiKey(true)
                            .apiKeyId(apiKey.getId())
                            .build();

                    UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                            principal,
                            null,
                            principal.getAuthorities()
                    );
                    authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authToken);

                    TenantContext.setTenantId(apiKey.getTenant().getId());
                    log.debug("Authenticated via API Key: {} for tenant: {}", apiKey.getKeyPrefix(), apiKey.getTenant().getName());
                } else {
                    log.warn("Expired or revoked API Key used: {}", apiKey.getKeyPrefix());
                }
            }
        } catch (Exception e) {
            log.error("API Key authentication error: {}", e.getMessage());
        }

        try {
            filterChain.doFilter(request, response);
        } finally {
            TenantContext.clear();
        }
    }
}
